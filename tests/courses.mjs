import assert from "node:assert/strict"
import {expandOutline,outlinePrompt,lessonSubject,matchesTopic} from "../src/lib/curriculum.ts"
import {starterPlan} from "../src/lib/starter-plan.ts"
import {sealSource,openSource} from "../src/lib/key-vault.server.ts"
import {randomBytes} from "node:crypto"
import {subjectSections} from "../src/lib/course-sections.server.ts"
for(const [skill,concepts] of [["Accounting",["Debits","Credits","Balance sheet","Income statement","Cash flow"]],["Spanish",["Greetings","Pronouns","Regular verbs","Adjectives","Numbers"]],["Astronomy",["Stars","Orbits","Galaxies","Nebulae","Planets"]]]){
 for(const weeks of [1,4,16,52,104]){
   const input={mode:"skill",skill,level:"beginner",weeks,hoursPerDay:1.5,goal:"Prepare for class"}
   assert.ok(outlinePrompt(input).includes(skill))
   const modules=Array.from({length:Math.min(weeks,52)},(_,i)=>({
     name:skill+" "+i,
     concepts:concepts.map(concept=>i?`${concept} in unit ${i+1}`:concept),
     exercise:`Apply ${skill} by explaining one example and checking the result.`
   }))
   const plan=expandOutline(input,{modules})
   assert.equal(plan.phases.length,weeks)
   if(weeks===52)assert.equal(new Set(plan.phases.map(p=>p.days[0].topics[0].title)).size,52)
   assert.equal(plan.phases.flatMap(p=>p.days).length,weeks*7)
   assert.equal(plan.phases.at(-1).days.at(-1).estimatedHours,1.5)
   assert.equal(plan.phases[0].days[0].topics[0].title,concepts[0])
   assert.ok(plan.phases.every(phase=>phase.days.every(day=>day.estimatedHours<=input.hoursPerDay)))
   assert.throws(()=>expandOutline(input,{modules:[]}))
   assert.throws(()=>expandOutline(input,{modules:modules.map(m=>({...m,concepts:["x","x","x"]}))}))
   const starter=starterPlan({...input,weeks:1,goal:input.goal+"--- ADDITIONAL CONTEXT ---\nSPECIFIC TOPICS / FOCUS AREAS:\n"+concepts.join("\n")})
   assert.equal(lessonSubject(skill,starter.phases[0].days[1].topics[0].title),concepts[1])
 }
}
const uniqueModules=[
 {name:"Unit one",concepts:["Plot","Conflict","Dialogue","Setting"],lookup:["Plot","Conflict","Dialogue","Setting"],exercise:"Write a scene with a clear conflict and revise its dialogue."},
 {name:"Unit two",concepts:[" plot ","Character arc","Pacing","Point of view"],lookup:["Duplicate","Character arc","Pacing","Point of view"],exercise:"Rewrite the scene from another character's point of view."}
]
const uniquePlan=expandOutline({skill:"Screenwriting",weeks:2,hoursPerDay:2},{modules:uniqueModules})
assert.equal(uniquePlan.phases[1].days[0].topics[0].title,"Character arc")
assert.equal(uniquePlan.phases[1].days[0].topics[0].lookup,"Character arc")
assert.throws(()=>expandOutline({skill:"Screenwriting",weeks:2,hoursPerDay:2},{modules:[
 ...uniqueModules.slice(0,1),
 {...uniqueModules[1],concepts:["Plot","Conflict","Dialogue"],exercise:"Write a scene with a clear conflict."}
]}),/Duplicate concepts/)
assert.throws(()=>expandOutline({skill:"Film",weeks:1,hoursPerDay:1},{modules:[
 {name:"Editing",concepts:["Cuts","Continuity","Sound"],exercise:"Make a table"}
]}),/Generic or oversized exercise/)
assert.throws(()=>expandOutline({skill:"Film",weeks:1,hoursPerDay:1},{modules:[
 {name:"Editing",concepts:["Cuts","Continuity","Sound"],exercise:"Compare the technique through a clear example and explain your choice, then revise your answer to address the tradeoffs and communicate each decision to a beginner."}
]}),/Generic or oversized exercise/)
for(const skill of [
 "Machine learning","Prompt engineering","Filmmaking","Character development",
 "Quantum mechanics","Organic chemistry","French language","Guitar","Psychology",
 "Graphic design","Entrepreneurship","Mechanical engineering","Screenwriting",
 "Ancient history","Public speaking"
]){
 const concepts=[`Foundations of ${skill}`,`Core methods in ${skill}`,`Evaluating ${skill}`]
 const plan=expandOutline(
  {skill,level:"beginner",weeks:1,hoursPerDay:1,goal:`Develop a ${skill} project`},
  {modules:[{name:`Introduction to ${skill}`,concepts,exercise:`Create a small ${skill} example and explain one result.`}]},
 )
 assert.equal(plan.phases.length,1)
 assert.equal(plan.phases[0].days.length,7)
 assert.equal(plan.phases[0].days[0].topics[0].title,concepts[0])
}
assert.ok(matchesTopic("Balance sheet","Understanding balance sheets"))
const custom={skill:"Film editing",level:"beginner",weeks:1,hoursPerDay:1,goal:"Edit a short film",preferredLanguage:"Telugu",resourceLanguage:"Hindi",syllabus:"Continuity",specialRequirements:"Phone only"}
for(const field of ["Telugu","Hindi","Continuity","Phone only"])assert.ok(outlinePrompt(custom).includes(field))
assert.throws(()=>expandOutline(custom,{modules:[{name:"Editing",concepts:["Learn the basics","Match cuts","Continuity"],exercise:"Edit a scene"}]}),/Generic outline topic/)
assert.ok(!matchesTopic("Balance sheet","Introduction to accounting"))
process.env.STUDY_CREDENTIAL_SECRET=randomBytes(32).toString("hex")
const token=await sealSource("learner","youtube","synthetic-only")
assert.equal(await openSource("learner","youtube",token),"synthetic-only")
await assert.rejects(openSource("learner","tavily",token))
await assert.rejects(openSource("someone","youtube",token))
globalThis.fetch=async()=>Response.json({parse:{sections:["Stars","Galaxies","Notes","See also","Orbits"].map(line=>({level:"2",line}))}})
assert.deepEqual(await subjectSections("Astronomy"),["Stars","Galaxies","Orbits"])
console.log("Course schedule, topic discovery, fallback and key isolation passed")

