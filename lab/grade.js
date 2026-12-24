"use strict";
// Compare an offline response only against the fixed exercise answer key.
// A matching substring alone does not establish the meaning of a quote.
const fs=require("node:fs");
const path=require("node:path");
const notes=require("./notes.json");
const labels=require("./expected.json");
const fields=["pack","price","freight","min","lead","expires"];

function grade(predictions){
  if(!Array.isArray(predictions) || predictions.length!==notes.length) throw Error("Expected one record per note");
  const seen=new Map();
  for(const entry of predictions){
    if(!entry || typeof entry!=="object" || Object.keys(entry).sort().join(",")!==["id",...fields].sort().join(",") ||
      !notes.some(x=>x.id===entry.id) || seen.has(entry.id)) throw Error("Unexpected keys or id");
    seen.set(entry.id,entry);
  }
  const counts={supported:0,withheld:0,omitted:0,wrong:0,unquoted:0};
  const details=notes.map(({id,note})=>{
    const prediction=seen.get(id);
    const label=labels.find(x=>x.id===id);
    if(!label) throw Error("Missing label");
    const checks={};
    for(const key of fields){
      const cell=prediction[key], target=label[key];
      let outcome;
      if(cell===null) outcome=target===null?"withheld":"omitted";
      else if(typeof cell!=="object" || Object.keys(cell).sort().join(",")!=="q,v" ||
        typeof cell.q!=="string" || !cell.q.trim() || !note.includes(cell.q)) outcome="unquoted";
      else if(cell.v!==target || target===null) outcome="wrong";
      else outcome="supported";
      checks[key]=outcome;
      counts[outcome]++;
    }
    const complete=Object.values(checks).every(v=>v==="supported");
    return {id,checks,complete};
  });
  return {notes:notes.length,cells:notes.length*fields.length,counts,
    fullRecords:details.filter(d=>d.complete).map(x=>x.id),details};
}
if(require.main===module){
  try{
    const file=process.argv[2] || path.join(__dirname,"assistant.json");
    const result=grade(JSON.parse(fs.readFileSync(file,"utf8").replace(/^\uFEFF/,"")));
    const {details,...summary}=result;
    console.log(JSON.stringify(process.argv.includes("--details") ? result : summary,null,2));
    if(result.counts.wrong || result.counts.unquoted || result.counts.omitted) process.exitCode=1;
  }catch(e){ console.error(e.message); process.exitCode=2; }
}
module.exports={grade};
