import assert from "node:assert/strict"
import {reading} from "../src/lib/readings.ts"
import {makePdf} from "../src/lib/reading-pdf.ts"
import {getDocument} from "pdfjs-dist/legacy/build/pdf.mjs"
const pages=new Set()
const sites=new Set()
for(let week=0;week<8;week++){
const topics=Array.from({length:7},(_,i)=>reading("Machine Learning",{title:"Machine Learning · Basic vocabulary and tools · Day "+i},week,i))
for(const topic of topics){
assert.match(topic.pdf,/\.pdf#page=\d+$/)
assert.match(topic.site,/^https:\/\//)
assert(!topic.site.includes("search"))
assert(topic.body.length>100)
sites.add(topic.site);pages.add(topic.pdf)
}
const pdf=makePdf("Week "+week,topics)
const doc=await getDocument({data:new Uint8Array(pdf.output("arraybuffer")),verbosity:0}).promise
let text=""
for(let i=1;i<=doc.numPages;i++)text+=(await (await doc.getPage(i)).getTextContent()).items.map(t=>t.str).join(" ")
for(let i=0;i<7;i++)assert(text.includes("Day "+i))
await doc.cleanup()
}
assert.equal(sites.size,8)
assert(pages.size>=3)
assert.match(reading("Python",{title:"Functions"}).site,/controlflow/)
assert.equal(reading("Unlisted",{title:"New topic"}).pdf,"")
console.log("56 topics, 8 sites and all chapter PDFs passed")

