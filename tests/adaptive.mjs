import assert from "node:assert/strict"
import {adapt,masteryEvidence,report} from "../src/lib/adaptive.ts"
import {accept,availability,rank} from "../src/lib/quality.ts"
const units=[{days:["Variables","Loops","Functions","Classes"].map(title=>({estimatedHours:1,topics:[{title}]}))}]
const reviews=[{topic_id:"0-1-0",interval_days:0,lapses:1,due_date:"2026-12-02"}]
const setup=[units,{"0-0-0":true},reviews,"2026-12-01","2026-12-04",60]
const a=adapt(...setup)
assert.equal(a.missed,2)
assert.equal(a.sessions[0].tasks[0].kind,"Repair")
assert.equal(a.sessions[0].tasks[0].prerequisite.title,"Variables")
assert.ok(a.sessions.every(d=>d.tasks.reduce((n,t)=>n+t.minutes,0)<=60))
assert.equal(a.sessions.flatMap(d=>d.tasks).reduce((s,t)=>s+t.minutes,0),200)
const exam=adapt(...setup,"2026-12-06")
assert.equal(exam.remaining,80)
assert.ok(exam.sessions.every(s=>s.date<"2026-12-06"))
const reviewBlockedByExam=adapt(
 [{days:[{topics:[{title:"Completed topic"}]}]}],
 {"0-0-0":true},
 [{topic_id:"0-0-0",interval_days:0,lapses:1,due_date:"2026-12-04"}],
 "2026-12-01",
 "2026-12-04",
 60,
 "2026-12-04",
)
assert.equal(reviewBlockedByExam.sessions.length,0)
assert.equal(reviewBlockedByExam.remainingLessons,0)
assert.equal(reviewBlockedByExam.remainingReviews,20)
assert.equal(reviewBlockedByExam.remaining,20)
assert.deepEqual(report([{started_at:"2026-12-02T12:00:00",duration_seconds:900},{started_at:"2026-11-24T12:00:00",duration_seconds:600}],"2026-12-04"),{days:1,minutes:15,previous:10})
assert.equal(availability(404),"broken")
assert.equal(availability(403),"unknown")
assert.equal(availability(200),"available")
assert.equal(accept({url:"https://example.org/book?utm_source=x#top"},["https://example.org/book"]),false)
assert.equal(rank(["Advanced Java","Java basics"],x=>x,"beginner")[0],"Java basics")
assert.deepEqual(masteryEvidence([{roadmap_id:"r1",score_percent:60,attempted_at:"2026-12-01T10:00:00Z"},{roadmap_id:"r1",score_percent:90,attempted_at:"2026-12-03T10:00:00Z"},{roadmap_id:"r2",score_percent:100,attempted_at:"2026-12-04T10:00:00Z"}],"r1"),{status:"Mastered",attempts:2,latest:90,average:75,trend:30})
assert.equal(masteryEvidence([],"r1").status,"No recorded evidence")
console.log("Adaptive schedule, exam cutoff, missed-day recovery, mastery evidence, summaries, duplicate URLs and ranking passed")
