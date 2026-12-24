"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {grade}=require("../lab/grade");
const initial=require("../lab/assistant.json");
const notes=require("../lab/notes.json");
test("fixed assistant response and explicit unknowns",()=>{
  const g=grade(initial);
  assert.deepEqual(g.counts,{supported:83,withheld:25,wrong:0,omitted:0,unquoted:0});
  assert.equal(g.fullRecords.length,6);
});
test("every injected value change is detected on the exercise key",()=>{
  let n=0;
  for(const [index,row] of initial.entries()) for(const key of Object.keys(row).filter(k=>k!=="id")){
    const batch=structuredClone(initial);
    batch[index][key]={v:key==="expires"?"2028-01-01":505050,q:notes[index].note.slice(0,10)};
    assert.equal(grade(batch).counts.wrong,1);
    n++;
  }
  assert.equal(n,108);
});
test("omitted and unsupported text get different flags",()=>{
  const batch=structuredClone(initial);
  batch[0].pack=null;batch[0].min.q="unknown invented phrase";
  const g=grade(batch);
  assert.equal(g.counts.omitted,1);assert.equal(g.counts.unquoted,1);
  assert.ok(!g.fullRecords.includes("Q01"));
});
test("a correct number can have irrelevant but verbatim evidence",()=>{
  const batch=structuredClone(initial);
  batch[0].pack.q="3 días naturales";
  assert.equal(grade(batch).counts.supported,83);
  // Known limit. This is precisely why the review worksheet shows text.
});
test("never accept a missing row, a repeated id or a hidden extra property",()=>{
  assert.throws(()=>grade(initial.slice(1)));
  assert.throws(()=>grade([initial[1],...initial.slice(1)]));
  assert.throws(()=>grade([{...initial[0],auto:true},...initial.slice(1)]));
});
