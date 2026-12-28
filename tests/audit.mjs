import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import ts from "typescript"
import {QueryClient} from "@tanstack/react-query"
import {z} from "zod"
import {starterPlan} from "../src/lib/starter-plan.ts"
import {refreshAfterRoadmapChange} from "../src/lib/study-queries.ts"
import {readiness,examDay,searchTerms} from "../src/lib/study-audit.ts"
assert.equal(readiness(0,7,0,0),null)
assert.equal(readiness(2,7,0,0),null)
assert(readiness(2,7,20,1)>0)
assert.equal(examDay(17,new Date(2026,11,20)), "2027-01-06")
assert.equal(searchTerms("Python for Robotics","Python for Robotics · Sensors"),"Python for Robotics Sensors")
const skill=starterPlan({mode:"skill",skill:"Python for Robotics",goal:"Simulate a rover",hoursPerDay:1,weeks:2,level:"beginner"})
assert.match(JSON.stringify(skill),/20 cm/)
const exam=starterPlan({mode:"exam",subject:"Physics",syllabus:"Force,Work,Power,Energy",hoursPerDay:2,daysLeft:17})
const all=exam.phases.flatMap(p=>p.days)
assert.equal(all.length,17)
assert(all.every(d=>d.estimatedHours===2))
const qc=new QueryClient({defaultOptions:{queries:{staleTime:60000}}})
let rev=0
const keys=[["roadmaps"],["dashboard"],["mission"],["reviews","me"]]
for(const queryKey of keys)await qc.fetchQuery({queryKey,queryFn:async()=>rev})
for(const del of [false,true]){
rev++
await refreshAfterRoadmapChange(qc,"id",del)
for(const key of keys)assert.equal(qc.getQueryData(key),rev)
}
qc.clear()
// Run the actual server handlers with a fake, owner-scoped store.
const src=readFileSync("src/lib/roadmaps.functions.ts","utf8")
const builder=()=>({middleware(){return this},validator(fn){this.validate=fn;return this},handler(fn){return (data,context)=>fn({data:this.validate(data),context})}})
function handler(start,end,name,params={}){
const code=src.slice(src.indexOf(start),src.indexOf(end,src.indexOf(start))).replaceAll("export const","const")
const js=ts.transpileModule(code,{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText
return new Function("z","createServerFn","requireSupabaseAuth",...Object.keys(params),js+"\nreturn "+name)(z,builder,{},...Object.values(params))
}
import {ensureReady,topics} from "../src/lib/resource-ready.ts"
const save=handler("const SaveRoadmapInput","export const listRoadmaps","saveRoadmapStaged",{ensureReady,requireRoadmapKey:()=>{},persistPlanResources:async()=>{}})
const db={roadmaps:[],exam_targets:[]}
const ctx={userId:"owner",supabase:{from(name){
const table=db[name],filters={}
let item
return {insert(x){item=x;return this},eq(k,v){filters[k]=v;return this},select(){return this},
then(resolve){resolve(item?this.single():{data:table.filter(row=>Object.entries(filters).every(([k,v])=>row[k]===v))})},
maybeSingle(){return {data:table.find(row=>row.id===filters.id&&row.user_id===filters.user_id)}},
single(){if(table.some(row=>row.id===item.id))return {error:{code:"23505"}};table.push(item);return {data:item}}}
}}}
const data={requestId:crypto.randomUUID(),title:"Physics",mode:"exam",input:{subject:"Physics"},plan:{...exam,generation:"ai"},trackDate:"2027-01-06"}
await assert.rejects(save({...data,plan:exam},ctx),/Starter plans/)
await assert.rejects(save(data,ctx),/direct YouTube/)
for(const topic of topics(data.plan))topic.cachedResources={youtube:{url:"https://www.youtube.com/watch?v=qQNiqzuXjoM"},docs:{url:"https://en.wikipedia.org/wiki/Physics"}}
assert.equal(db.roadmaps.length,0)
await Promise.all([save(data,ctx),save(data,ctx)])
assert.equal(db.roadmaps.length,1)
assert.equal(db.exam_targets.length,1)
await save({...data,requestId:crypto.randomUUID()},ctx)
assert.equal(db.roadmaps.length,2)
assert.equal(db.exam_targets.length,1)
await save({...data,trackDate:undefined,requestId:crypto.randomUUID(),input:{subject:"Other"}},ctx)
assert.equal(db.exam_targets.length,1)
const chat=handler("export const sendChatMessage","export const deleteChatMessages","sendChatMessage",{atlasConfigured:()=>false,ChatInput:z.any()})
for(const mode of ["quiz","default"])await assert.rejects(chat({mode},{}),e=>e.message.includes("unavailable")&&!e.message.includes("KEY"))
const account=readFileSync("src/lib/account.functions.ts","utf8")
for(const table of ["atlas_memories","quiz_attempts","roadmap_documents","roadmap_resources","generation_jobs"]){
 assert.match(account,new RegExp(`"${table}"`))
}
assert.match(account,/roadmap-pdfs/)
assert.match(account,/bucket\.remove\(paths\)/)
const atlasMemoryMigration=readFileSync("supabase/migrations/20261226190000_atlas_memories.sql","utf8")
assert.match(atlasMemoryMigration,/auth\.uid\(\) = user_id/)
assert.match(atlasMemoryMigration,/ON DELETE CASCADE/)
const quizMigration=readFileSync("supabase/migrations/20261226192000_quiz_attempts.sql","utf8")
assert.match(quizMigration,/Owners read quiz attempts/)
assert.match(quizMigration,/Owners add quiz attempts/)
const pdfMigration=readFileSync("supabase/migrations/20261225050000_permanent_roadmap_content.sql","utf8")
assert.match(pdfMigration,/allowed_mime_types = ARRAY\['application\/pdf'\]/)
assert.match(pdfMigration,/bucket_id = 'roadmap-pdfs'/)
const root=readFileSync("src/routes/__root.tsx","utf8")
assert.match(root,/Skip to main content/)
assert.match(root,/MotionConfig reducedMotion="user"/)
const styles=readFileSync("src/styles.css","utf8")
assert.match(styles,/prefers-reduced-motion: reduce/)
assert.match(styles,/\.skip-link/)
assert.match(styles,/scroll-behavior: auto/)
const dashboard=readFileSync("src/routes/_authenticated/dashboard.tsx","utf8")
assert.match(dashboard,/id="main-content"/)
assert.match(dashboard,/tabIndex=\{-1\}/)
const roadmap=readFileSync("src/routes/_authenticated/roadmap.$id.tsx","utf8")
assert.match(roadmap,/main id="main-content"/)
console.log("Audit regression checks passed")

