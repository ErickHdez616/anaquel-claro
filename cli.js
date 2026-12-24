#!/usr/bin/env node
"use strict";
const fs=require("node:fs");
const engine=require("./docs/plan.js"), demo=require("./docs/example.js");
const args=process.argv.slice(2);
const usage="node cli.js [--stock catalog.csv --offers quotes.csv --cut YYYY-MM-DD --budget CENTS] [--review DAYS] [--out summary|json|csv|sample-stock|sample-offers]";
function main(){
  if (args.length===1 && args[0]==="--help") return usage+
    "\n--out csv writes the review to stdout. Redirect it to your chosen path. Budget is in MXN cents.";
  const params=new Map(), allowed=["stock","offers","cut","budget","review","out"];
  for (let i=0;i<args.length;i+=2) {
    const name=args[i].slice(2);
    if (!args[i].startsWith("--") || !allowed.includes(name) || params.has(name) || !args[i+1]) throw Error(usage);
    params.set(name,args[i+1]);
  }
  const kind=params.get("out") || "summary", sample=demo.make();
  if (kind==="sample-stock" && params.size===1) return engine.writeCsv(sample.stock,engine.STOCK);
  if (kind==="sample-offers" && params.size===1) return engine.writeCsv(sample.offers,engine.OFFERS);
  const cfg={...demo.options};
  for(const k of ["cut","budget","review"]) if(params.has(k)) cfg[k]=params.get(k);
  let result;
  if (params.has("stock") || params.has("offers")){
    for(const k of ["stock","offers","cut","budget"]) if(!params.has(k)) throw Error("Missing --"+k);
    const readFile=name=>{
      const file=params.get(name);
      if(!fs.statSync(file).isFile() || fs.statSync(file).size>6000000) throw Error("File size or type");
      return fs.readFileSync(file,"utf8");
    };
    result=engine.fromText(readFile("stock"),readFile("offers"),cfg);
  } else result=engine.plan(sample.stock,sample.offers,cfg);
  if(kind==="csv") return engine.exportReview(result);
  if(kind==="json") return JSON.stringify(result,null,2);
  if(kind!=="summary") throw Error(usage);
  const {rows,...summary}=result;
  return JSON.stringify({mode:params.has("stock")?"local":"synthetic",items:rows.length,...summary},null,2);
}
try{
  let output=main();
  process.stdout.write(output+(output.endsWith("\n")?"":"\n"));
}catch(error){
  process.stderr.write(error.message+"\n");
  process.exitCode=2;
}
