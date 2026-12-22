import assert from 'node:assert/strict'
import {localDays,shift,sessionLabel} from '../src/lib/local-days.ts'
import {links,calendarResponse,due,nextTime} from '../src/lib/reminders.ts'
import {retention} from '../src/lib/month-two.ts'
const now=new Date('2026-12-31T20:00:00Z')
assert.equal(localDays('Asia/Kolkata')(now),'2027-01-01')
assert.equal(localDays('America/Los_Angeles')(now),'2026-12-31')
assert.equal(shift('2027-01-01',-1),'2026-12-31')
assert.equal(localDays('bad/zone')(now),'2026-12-31')
assert.equal(retention([],['2026-12-31T17:00Z','2026-12-31T19:00Z'].map(started_at=>({started_at,duration_seconds:60,roadmap_id:null})),now,localDays('Asia/Kolkata')).returns,1)
for(const zone of ['Asia/Kolkata','America/Los_Angeles','Australia/Sydney']){
 process.env.TZ=zone
 const origin="https://example.org"
 const clock=new Date(2026,11,31,21,0)
 const {google,file}=links("23:50",origin,clock)
 const params=new URL(google).searchParams
 assert.equal(params.get('dates'),'20261231T235000/20270101T001500')
 assert.equal(params.get('recur'),'RRULE:FREQ=DAILY')
 assert.equal(params.get('ctz'),Intl.DateTimeFormat().resolvedOptions().timeZone)
 const response=calendarResponse(new URL(file,origin))
 assert.match(response.headers.get("content-disposition"),/attachment; filename="studymap-daily.ics"/)
 assert.match(await response.text(),/DTSTART:20261231T235000\r\n/)
 assert.equal(calendarResponse(new URL('/api/study-calendar?time=25:90&start=bad',origin)).status,400)
 assert.equal(nextTime("19:00",clock).getFullYear(),2027)
 assert.equal(due("21:00","2026-12-31",clock),false)
}
assert.deepEqual(sessionLabel("Machine Learning · Basic vocabulary and tools · Set a target","Week 1 · Basic vocabulary and tools"),{name:"Basic vocabulary and tools",task:"Set a target"})
console.log('Three time zones, midnight rollover, export and dashboard labels passed')
