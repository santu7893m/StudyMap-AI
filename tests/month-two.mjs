import assert from "node:assert/strict"
import {starterPlan} from "../src/lib/starter-plan.ts"
import {retention,timeSplit,languages,drills} from "../src/lib/month-two.ts"
import {summarizeStudySessions} from "../src/lib/study-analytics.ts"
for(const daysLeft of [1,2,3]){
 const plan=starterPlan({mode:"exam",subject:"Physics",hoursPerDay:1,daysLeft,alreadyStudied:"Motion",marksDistribution:"2 essays",syllabus:"WEAK AREAS: Waves\nIMPORTANT TOPICS TO FOCUS:\nOptics\nLEARNING STYLE PREFERENCE: text\n--- SYLLABUS ---\nMotion,Force,Waves,Optics"})
 const days=plan.phases[0].days
 assert.equal(days.length,daysLeft)
 assert.equal(days[0].topics[0].title,"Optics")
 assert.doesNotMatch(JSON.stringify(days),/Motion/)
 assert.match(days[0].topics[0].chapters[0],/2 essays/)
}
for(let n=20;n<721;n++)assert.equal(Object.values(timeSplit(n)).reduce((a,b)=>a+b),n)
for(const l of languages)assert.ok(drills[l][2].length>50)
const day=d=>"2026-10-"+d+"T00:00:00Z"
const sessions=["01","02","02","09","10","31"].map(d=>({started_at:day(d),duration_seconds:d==="09"?0:120,roadmap_id:"a"}))
assert.deepEqual(retention([{id:"a",created_at:day("02")},{id:"b",created_at:day("03")}],sessions,new Date(day("31"))),{created:2,started:1,returns:2})
const localDay=(value)=>new Date(value).toISOString().slice(0,10)
const analytics=summarizeStudySessions([
 {startedAt:"2026-10-31T10:00:00Z",durationSeconds:120},
 {startedAt:"2026-10-31T11:00:00Z",durationSeconds:180},
 {startedAt:"2026-11-01T10:00:00Z",durationSeconds:60},
 {startedAt:"2026-12-01T10:00:00Z",durationSeconds:600},
 {startedAt:"2025-01-01T10:00:00Z",durationSeconds:9999},
 {startedAt:"not-a-date",durationSeconds:9999},
 {startedAt:"2026-10-31T10:00:00Z",durationSeconds:0},
],new Date("2026-10-31T12:00:00Z"),localDay)
assert.equal(analytics.days90.length,90)
assert.equal(analytics.weekTotal,5)
assert.equal(analytics.activeDays90,1)
assert.equal(analytics.consistency,3)
assert.equal(analytics.bestDay.minutes,5)
assert.equal(analytics.avgPerActiveDay,5)
console.log("Month 2 passed")
