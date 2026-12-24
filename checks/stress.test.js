"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {plan}=require("../docs/plan.js");
const {make,options}=require("../docs/example.js");

// Independent search: try actual pack counts against a daily stock ledger.
// The expected result does not reuse the planner's shortfall formula.
function verify(row,H){
  const base=row.on_hand-row.reserved;
  if (base<0 || (row.inbound && row.arrival===null) || row.days_in_stock<21){
    assert.equal(row.status,"hold");return;
  }
  const safe=(units,lead,finalOnly=false)=>{
    let stock=base,prev=0;
    for(let day=0;day<H;day++){
      if(day===row.arrival) stock+=row.inbound;
      if(day===lead) stock+=units;
      const cumulative=Math.ceil((day+1)*row.sold_28/row.days_in_stock);
      stock-=cumulative-prev;
      prev=cumulative;
      if(!finalOnly && stock<0) return false;
    }
    return stock>=0;
  };
  if(safe(0,0)){assert.equal(row.status,"covered");return;}
  if(safe(0,0,true)){assert.equal(row.reason,"bridge");return;}
  const possible=[];
  for (const q of row.alternatives){
    if(q.valid_from>options.cut || q.valid_to<options.cut || q.lead>4)continue;
    for(let p=q.min_packs;p<180;p++){
      if(safe(p*q.pack,q.lead)){
        possible.push({vendor:q.vendor,cost:p*q.pack_cents+q.freight_cents});
        break;
      }
    }
  }
  if(!possible.length){assert.equal(row.status,"hold");return;}
  assert.ok(["defer","propose"].includes(row.status));
  assert.ok(safe(row.choice.units,row.choice.lead));
  assert.equal(row.choice.total,Math.min(...possible.map(x=>x.cost)));
}
test("11,232 daily-ledger cross-checks under nine policy combinations",()=>{
  const {stock,offers}=make();
  let checked=0;
  for(const review of [1,7,28]) for(const budget of [0,1800000,20000000]){
    const result=plan(stock,offers,{...options,review,budget});
    for(const row of result.rows){ verify(row,result.horizon); checked++; }
    const total=result.rows.filter(r=>r.status==="propose").reduce((n,r)=>n+r.choice.total,0);
    assert.equal(total,result.spend);
    assert.ok(total<=budget);
    assert.ok(result.benchmark.allLines<=result.benchmark.sticker);
  }
  assert.equal(checked,11232);
});
