"use strict";
const fs=require("node:fs");
const path=require("node:path");
const prompt=fs.readFileSync(path.join(__dirname,"prompt.txt"),"utf8").trim();
const answers=require("./assistant.json");
const bundle={prompt,notes:require("./notes.json"),answers,summary:require("./grade.js").grade(answers)};
const output="/* Static exercise. Generated locally by lab/freeze.js. */\nwindow.OfferExercise = "+JSON.stringify(bundle,null,2)+";\n";
const target=path.join(__dirname,"..","docs","trial.js");
if(process.argv.includes("--check")){
  if(output!==fs.readFileSync(target,"utf8")) throw Error("Regenerate the exercise");
}else fs.writeFileSync(target,output);
