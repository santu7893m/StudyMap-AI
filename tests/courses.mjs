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
   const modules=Array.from({length:Math.min(weeks,16)},(_,i)=>({name:skill+" "+i,concepts,exercise:"Make a table"}))
   const plan=expandOutline(input,{modules})
   assert.equal(plan.phases.length,weeks)
   assert.equal(plan.phases.flatMap(p=>p.days).length,weeks*7)
   assert.equal(plan.phases.at(-1).days.at(-1).estimatedHours,1.5)
   assert.equal(plan.phases[0].days[0].topics[0].title,concepts[0])
   assert.throws(()=>expandOutline(input,{modules:[]}))
   assert.throws(()=>expandOutline(input,{modules:modules.map(m=>({...m,concepts:["x","x","x"]}))}))
   const starter=starterPlan({...input,weeks:1,goal:input.goal+"--- ADDITIONAL CONTEXT ---\nSPECIFIC TOPICS / FOCUS AREAS:\n"+concepts.join("\n")})
   assert.equal(lessonSubject(skill,starter.phases[0].days[1].topics[0].title),concepts[1])
 }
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

