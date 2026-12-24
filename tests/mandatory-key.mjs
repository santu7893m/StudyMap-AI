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
const deps={z,PersonalProviderError,expandOutline,outlinePrompt,
 requireRoadmapKey(){if(!enabled)throw Error("Key required")},
 async generatePlanJson(){calls++;if(reply instanceof Error)throw reply;return reply},
 normalizePlan:x=>x,normalizeSurvivalPlan:x=>x,buildPrompt:()=>"",buildSurvivalPrompt:()=>"",asArray:x=>Array.isArray(x)?x:[]}
const build=new Function(...Object.keys(deps),js+"\nreturn buildStudyPlan")(...Object.values(deps))
const skill={mode:"skill",skill:"Writing",goal:"Write a scene",level:"beginner",weeks:1,hoursPerDay:1}
const exam={mode:"exam",subject:"English",daysLeft:10}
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
reply={phases:[{name:"Study",days:[{day:1,label:"Day one",topics:[{title:"Drama"}]}]}]}
assert.ok((await build(exam)).plan.phases.length)
reply={highPriorityTopics:[{topic:"Prose"}]}
assert.ok((await build(survival)).plan.highPriorityTopics.length)
console.log("Missing keys, failed providers, invalid responses and all three AI plan modes passed")
