"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const e = require("../docs/plan");
const demo = require("../docs/example");
const {execFileSync}=require("node:child_process");
const path=require("node:path");
const {stock,offers}=demo.make(8);
const standard=stock[0];
const both=offers.slice(0,2);
const opts=demo.options;
function calc(changes={},prices=both,config={}){
  return e.plan([{...standard,...changes}],prices,{...opts,...config}).rows[0];
}
const throwsCode=(f,code)=>assert.throws(f,err=>err.code===code);

test("two eligible vendors, cash vs sticker",()=>{
  const r=calc();
  assert.deepEqual([r.free,r.target,r.need,r.shortDay],[8,13,5,8]);
  assert.deepEqual([r.status,r.choice.vendor,r.choice.total,r.unitFirst.vendor,r.unitFirst.total],
    ["propose","S",5500,"N",9600]);
});
test("minimum packs and per-line freight",()=>{
  const r=calc({},[{...both[1],min_packs:3}]);
  assert.deepEqual([r.choice.packs,r.choice.units,r.choice.total],[3,15,15500]);
});
test("exact remaining cash passes, one cent short defers",()=>{
  assert.equal(calc({},both,{budget:5500}).status,"propose");
  assert.equal(calc({},both,{budget:5499}).status,"defer");
});
test("a line over budget does not block later smaller amounts",()=>{
  const a={...standard,sku:"B001",on_hand:8};
  const p={...both[0],sku:a.sku};
  const report=e.plan([standard,a],[...both,p],{...opts,budget:5500});
  assert.deepEqual(report.rows.map(r=>r.status),["defer","propose"]);
  assert.equal(report.remaining,0);
});
test("two late quotes cannot prevent the first shortage",()=>{
  const r=calc({on_hand:2});
  assert.equal(r.reason,"noFit");
  assert.ok(r.alternatives.every(o=>o.reason==="late"));
});
test("arrival on the first otherwise short day is early enough",()=>{
  const r=calc({on_hand:3});
  assert.equal(r.shortDay,2);
  assert.equal(r.choice.vendor,"N");
});
test("today can be bridged with immediate delivery",()=>{
  const r=calc({on_hand:1},[{...both[0],lead:0}]);
  assert.equal(r.shortDay,0);assert.equal(r.status,"propose");
});
test("only scheduled arrivals strictly inside horizon count",()=>{
  assert.equal(calc({inbound:4,arrival:2}).need,1);
  assert.equal(calc({inbound:4,arrival:13}).need,5);
  assert.equal(calc({inbound:4,arrival:0}).need,1);
});
test("peak shortfall before a receipt is included",()=>{
  const r=calc({on_hand:4,inbound:9,arrival:11});
  assert.deepEqual([r.finalGap,r.beforeReceipt,r.need],[1,8,8]);
  assert.ok(r.choice.units>=8);
});
test("shortage before an otherwise sufficient receipt is a manual decision",()=>{
  const r=calc({inbound:20,arrival:10});
  assert.deepEqual([r.status,r.reason,r.finalGap,r.beforeReceipt],["hold","bridge",0,2]);
});
test("receipt date missing requires review",()=>{
  assert.equal(calc({inbound:2,arrival:null}).reason,"unknownArrival");
});
test("do not guess demand with too few days of exposure",()=>{
  for(const days_in_stock of [0,19,20]) assert.equal(calc({days_in_stock}).reason,"sparse");
  assert.equal(calc({days_in_stock:21}).target,18);
});
test("reservation in excess of physical stock",()=>{
  assert.equal(calc({reserved:10}).reason,"reserved");
});
test("no sales with sufficient history",()=>{
  const r=calc({sold_28:0},[]);
  assert.equal(r.status,"covered");assert.equal(r.target,0);
});
test("no vendors vs. stale, future and slow quotes",()=>{
  assert.equal(calc({},[]).reason,"noQuote");
  for(const other of [{valid_to:"2026-11-30"},{valid_from:"2026-12-02"},{lead:5}]){
    assert.equal(calc({},[{...both[0],...other}]).reason,"noFit");
  }
  assert.equal(calc({},[{...both[0],valid_from:opts.cut,valid_to:opts.cut}]).status,"propose");
});
test("dates are calendar days with no local timezone drift",()=>{
  for (const cut of ["2026-2-01","2026-02-29","2026-02-00","2026-09-31"]) throwsCode(()=>calc({},both,{cut}),"date");
  assert.equal(calc({},both,{cut:"2028-02-29"}).reason,"noFit");
  throwsCode(()=>calc({},[{...both[0],valid_to:"2024-03-01"}]),"date");
});
test("reject unknown references and duplicate keys",()=>{
  throwsCode(()=>calc({},[{...both[0],sku:"X"}]),"unknown");
  throwsCode(()=>calc({},[both[0],both[0]]),"duplicate");
  throwsCode(()=>e.plan([standard,standard],both,opts),"duplicate");
});
test("reject decimals, negatives and sentinel text",()=>{
  for(const pack_cents of [0,"4.50"," 0","=3","2e4",Number.NaN,true,Number.MAX_SAFE_INTEGER]){
    throwsCode(()=>calc({},[{...both[0],pack_cents}]),"number");
  }
  throwsCode(()=>calc({on_hand:-1}),"number");
  throwsCode(()=>calc({arrival:0,inbound:0}),"arrival");
  throwsCode(()=>calc({},both,{review:0}),"number");
});
test("one invalid name blocks the import before a spreadsheet sees it",()=>{
  for(const item of [" =2","-4","@a","+x","x\u0001","x\u202e","a\tb","a\nb"]) throwsCode(()=>calc({item}),"item");
  throwsCode(()=>calc({sku:"=Cmd"}),"code");
});
test("CSV sample and quoted commas round trip through the same engine",()=>{
  const entries=stock.map(r=>({...r,item:'Hoja, 10"'}));
  const csv="\uFEFF"+e.writeCsv(entries,e.STOCK);
  const parsed=e.fromText(csv,e.writeCsv(offers,e.OFFERS),opts);
  assert.deepEqual(parsed,e.plan(entries,offers,opts));
});
test("detect ambiguous or invalid CSV syntax",()=>{
  const read=s=>e.readCsv("a,b\n"+s,["a","b"]);
  for(const text of ['"a,b','a,b"','a,b"c','"a"a,b','a,bc\r','a,\uFFFD','a,"b\nb"']) throwsCode(()=>read(text),"csv");
  throwsCode(()=>read("a,b,c"),"columns");
  throwsCode(()=>e.fromText("a,b\n1,2","",opts),"header");
});
test("review CSV never marks a line as a placed order",()=>{
  const result=e.plan(stock,offers,{...opts,budget:0});
  const csv=e.exportReview(result);
  assert.equal(csv.trim().split(/\r?\n/).length,9);
  assert.ok(csv.trim().split(/\r?\n/).slice(1).every(s=>s.endsWith(",0,YES")));
});
test("row and offer order do not break priority or tie resolution",()=>{
  const {stock,offers}=demo.make();
  const result=e.plan(stock,offers,opts);
  assert.deepEqual(e.plan([...stock].reverse(),[...offers].reverse(),opts),result);
  const r=calc({},[both[0],{...both[0],vendor:"A"}]);
  assert.equal(r.choice.vendor,"A");
});
test("reproducible catalog and cash reconciliation",()=>{
  const {stock,offers}=demo.make();
  const r=e.plan(stock,offers,opts);
  assert.deepEqual(r.counts,{propose:88,defer:419,hold:125,covered:616});
  assert.equal(r.spend,1799780);
  assert.equal(r.benchmark.difference,2674623);
  assert.equal(r.benchmark.different,225);
  assert.equal(r.spend+r.remaining,r.budget);
  assert.equal(r.rows.length,1248);
  assert.equal(offers.length,2496);
});
test("terminal and browser use identical summaries",()=>{
  const cmd=path.join(__dirname,"..","cli.js");
  const out=JSON.parse(execFileSync(process.execPath,[cmd,"--budget","0"]));
  assert.equal(out.items,1248);assert.equal(out.counts.defer,507);assert.equal(out.spend,0);
});
