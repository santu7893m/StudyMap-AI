import {examSchedule,lessonCount} from "../src/lib/exam-schedule.ts"
import assert from "node:assert/strict"
import fs from "node:fs"
import ts from "typescript"
import {z} from "zod"
import {expandOutline,outlinePrompt} from "../src/lib/curriculum.ts"
const src=fs.readFileSync("src/lib/roadmaps.functions.ts","utf8")
const section=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)))
const fragment=section("const RoadmapTopicSchema","// RESOURCE_SAFETY_RULES")+section("async function buildStudyPlan","export const generateRoadmap =")
const js=ts.transpileModule(fragment,{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText
class PersonalProviderError extends Error{}
let enabled=false,calls=0,reply
const deps={z,examSchedule,PersonalProviderError,expandOutline,outlinePrompt,
 requireRoadmapKey(){if(!enabled)throw Error("Key required")},
 async generatePlanJson(prompt,options){calls++;if(typeof reply==="function")return reply(prompt,options);if(reply instanceof Error)throw reply;return reply},
 normalizePlan:x=>x,normalizeSurvivalPlan:x=>x,buildPrompt:()=>"",buildSurvivalPrompt:()=>"",asArray:x=>Array.isArray(x)?x:[]}
const build=new Function(...Object.keys(deps),js+"\nreturn buildStudyPlan")(...Object.values(deps))
const skill={mode:"skill",skill:"Writing",goal:"Write a scene",level:"beginner",weeks:1,hoursPerDay:1}
const exam={mode:"exam",subject:"English",daysLeft:10,hoursPerDay:2}
const survival={...exam,daysLeft:2}
for(const data of [skill,exam,survival])await assert.rejects(build(data),/Key required/)
assert.equal(calls,0)
enabled=true
for(const data of [skill,exam,survival]){
 reply=new PersonalProviderError("Quota reached")
 await assert.rejects(build(data),/Quota reached/)
 for(reply of [new Error("internal error"),{}, {highPriorityTopics:[{}]}, {phases:[]}]){
   await assert.rejects(build(data),/No plan was saved/)
 }
}
reply={modules:[{name:"Narrative",concepts:["Plot","Conflict","Dialogue"],exercise:"Write a scene."}]}
assert.equal((await build(skill)).plan.generation,"ai")
reply={lessons:Array.from({length:lessonCount(exam.daysLeft)},(_,i)=>({title:"Drama "+i,study:"Read scene",practice:"Analyse dialogue"}))}
assert.ok((await build(exam)).plan.phases.length)
reply={highPriorityTopics:[{topic:"Prose"}]}
assert.ok((await build(survival)).plan.highPriorityTopics.length)
console.log("Missing keys, failed providers, invalid responses and all three AI plan modes passed")

const validModule={name:"Narrative",concepts:["Plot","Conflict","Dialogue"],exercise:"Write a scene."}
let start=calls
reply=(prompt,options)=>{
 assert.equal(options.strictRoadmap,true)
 if(calls===start+1)return {modules:[]}
 assert.match(prompt,/exactly 1 modules/)
 return {modules:[validModule]}
}
assert.equal((await build(skill)).plan.phases.length,1)
assert.equal(calls-start,2)
start=calls
reply={modules:[]}
await assert.rejects(build(skill),/No plan was saved/)
assert.equal(calls-start,2)
start=calls
reply=new PersonalProviderError("Rate limited")
await assert.rejects(build(skill),/Rate limited/)
assert.equal(calls-start,1)
const parser=fs.readFileSync("src/lib/plan-json.server.ts","utf8").split("export function extractJson")[1].split("/** Generate")[0]
const extract=new Function(ts.transpileModule("function extractJson"+parser,{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText+";return extractJson")()
const complete=JSON.stringify({modules:[validModule]})
assert.throws(()=>extract(complete.slice(0,-1),false))
assert.deepEqual(extract("<think>[draft]</think>"+complete,false),JSON.parse(complete))
console.log("Strict parsing, correction and retry limits passed")
