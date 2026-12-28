import assert from "node:assert/strict"
import {examSchedule,lessonCount} from "../src/lib/exam-schedule.ts"
for(const daysLeft of [4,5,9,10,30,90,365]){
 const input={subject:"Thermodynamics",hoursPerDay:1.5,daysLeft}
 const lessons=Array.from({length:lessonCount(daysLeft)},(_,i)=>({title:"Unit "+i,study:"Study energy balances",practice:"Compute net work"}))
 const days=examSchedule(input,{lessons}).phases.flatMap(p=>p.days)
 assert.equal(days.length,daysLeft)
 assert.ok(days.every((d,i)=>d.day===i+1&&d.estimatedHours===1.5&&d.topics.length))
 assert.ok(days.some(d=>d.label==="Timed mock exam"))
 assert.equal(new Set(days.flatMap(d=>d.topics.map(t=>t.title))).size,lessons.length)
 assert.throws(()=>examSchedule(input,{lessons:lessons.slice(0,1)}))
}
console.log("Exam coverage, mock exams, duration and daily budgets passed")