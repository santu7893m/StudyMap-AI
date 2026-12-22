import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {nextTime,due,calendar} from '../src/lib/reminders.ts'
const now=new Date(2026,11,31,23,57)
assert.equal(nextTime("00:02",now).getFullYear(),2027)
assert.throws(()=>nextTime("24:01",now))
assert.equal(due("23:56","",now),true)
assert.equal(due("23:56","2026-12-31",now),false)
assert.equal(due("23:39","",now),false)
assert.equal(due("23:58","",now),false)
const ics=calendar("00:02","https://example.org",now)
assert.match(ics,/DTSTART:20270101T000200\r\n/)
assert.match(ics,/RRULE:FREQ=DAILY/)
assert.match(ics,/BEGIN:VALARM/)
const manifest=JSON.parse(readFileSync('public/manifest.webmanifest','utf8'))
assert.equal(manifest.display,'standalone')
for(const icon of manifest.icons){
 const data=readFileSync("public"+icon.src)
 assert.equal(data.readUInt32BE(16)+"x"+data.readUInt32BE(20),icon.sizes)
}
assert.doesNotMatch(readFileSync("public/sw.js","utf8"),/caches\.|localStorage/)
assert.match(readFileSync("src/routes/api/public/frame-proxy.ts","utf8"),/sandbox allow-popups; default-src 'none'/)
console.log("Reminder boundaries, calendar export, app icons and isolation checks passed")
