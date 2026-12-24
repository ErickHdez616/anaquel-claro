"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const {execFileSync} = require("node:child_process");
const path = require("node:path");
const fs = require("node:fs");
const engine = require("../docs/plan");
const demo = require("../docs/example");

const fields = [
  "cut","horizon","review_days","budget_cents","sku","item","status","reason","free","target","need",
  "short_day_zero_based","vendor","packs","units","line_cents","proposed_cents","requires_human_review"
];
function inspect(csv, expected) {
  const rows = engine.readCsv(csv,fields);
  assert.equal(rows.length,expected.size);
  for (const row of rows) {
    assert.equal(row.cut,expected.cut,row.sku);
    assert.equal(row.review_days,String(expected.review),row.sku);
    assert.equal(row.horizon,String(expected.review+6),row.sku);
    assert.equal(row.budget_cents,String(expected.budget),row.sku);
    assert.equal(row.requires_human_review,"YES",row.sku);
  }
  assert.equal(rows.reduce((sum,r)=>sum+Number(r.proposed_cents),0),expected.spend);
  return rows;
}
function terminal(...args) {
  return execFileSync(process.execPath,[path.resolve(__dirname,"../cli.js"),...args,"--out","csv"],
    {cwd:__dirname,encoding:"utf8"});
}

test("each budget travels with all 1,248 rows, including a deferred proposal for A001",()=>{
  const {stock,offers} = demo.make();
  for (const [budget,spend,status,reason,amount,name] of [
    [1800000,1799780,"defer","budget","0","review-2026-12-01-every7d-MXN18000.00.csv"],
    [5500000,5498961,"propose","fits","5500","review-2026-12-01-every7d-MXN55000.00.csv"]
  ]) {
    const options = {cut:"2026-12-01",review:7,budget};
    const report = engine.plan(stock,offers,options);
    const csv = terminal("--budget",String(budget));
    assert.equal(csv,engine.exportReview(report));
    assert.equal(engine.reviewFilename(report),name);
    const rows = inspect(csv,{...options,size:1248,spend});
    const row = rows.find(r=>r.sku==="A001");
    assert.deepEqual([row.status,row.reason,row.line_cents,row.proposed_cents],[status,reason,"5500",amount]);
  }
});

test("the CLI accepts caller-selected relative input paths and emits just the review on stdout",()=>{
  const dir = path.join("..","samples");
  const stock = path.join(dir,"stock.csv"), quotes = path.join(dir,"offers.csv");
  const options = {cut:"2026-12-01",review:7,budget:12500};
  const input = file=>fs.readFileSync(path.join(__dirname,file),"utf8");
  const report = engine.fromText(input(stock),input(quotes),options);
  const csv = terminal("--stock",stock,"--offers",quotes,"--cut",options.cut,"--budget","12500");
  assert.equal(csv,engine.exportReview(report));
  const rows = inspect(csv,{...options,size:8,spend:12100});
  assert.equal(rows.filter(r=>r.status==="propose").length,2);
});

test("a saved plan retains its precise inputs and quoted item even after options change",()=>{
  const {stock,offers} = demo.make(8);
  stock[0].item = 'Tarjetas, 10"';
  const options = {cut:"2028-02-29",review:14,budget:105};
  const report = engine.plan(stock,offers,options);
  options.review = 1;
  options.budget = 0;
  const rows = inspect(engine.exportReview(report),{cut:"2028-02-29",review:14,budget:105,size:8,spend:0});
  assert.equal(rows.find(r=>r.sku==="A001").item,stock[0].item);
  assert.equal(engine.reviewFilename(report),"review-2028-02-29-every14d-MXN1.05.csv");
  const next = engine.plan(stock,offers,options);
  inspect(engine.exportReview(next),{...options,size:8,spend:0});
  assert.equal(engine.reviewFilename(next),"review-2028-02-29-every1d-MXN0.00.csv");
});

test("CLI flags and UI engine retain cut, cadence and a one-cent budget",()=>{
  const {stock,offers} = demo.make();
  const options = {cut:"2026-12-02",review:28,budget:1};
  const report = engine.plan(stock,offers,options);
  const csv = terminal("--cut",options.cut,"--review","28","--budget","1");
  assert.equal(csv,engine.exportReview(report));
  inspect(csv,{...options,spend:0,size:1248});
  assert.equal(engine.reviewFilename(report),"review-2026-12-02-every28d-MXN0.01.csv");
});

test("different limits remain distinguishable even when every decision is identical",()=>{
  const {stock,offers} = demo.make();
  const first = engine.plan(stock,offers,{...demo.options,budget:1800000});
  const second = engine.plan(stock,offers,{...demo.options,budget:1800001});
  assert.equal(first.spend,second.spend);
  assert.deepEqual(first.rows,second.rows);
  assert.notEqual(engine.reviewFilename(first),engine.reviewFilename(second));
  assert.equal(engine.reviewFilename(second),"review-2026-12-01-every7d-MXN18000.01.csv");
  inspect(engine.exportReview(second),{...demo.options,budget:1800001,size:1248,spend:1799780});
});
