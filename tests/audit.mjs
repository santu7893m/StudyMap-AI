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
const save=handler("const SaveRoadmapInput","export const listRoadmaps","saveRoadmapStaged",{requireRoadmapKey:()=>{},persistPlanResources:async()=>{}})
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
console.log("Audit regression checks passed")

