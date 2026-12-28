import assert from "node:assert/strict"
import {fillResources,ensureReady,readingUrl,ready} from "../src/lib/resource-ready.ts"
import {isValidDocsUrl} from "../src/lib/url-validation.ts"
const youtube={url:"https://www.youtube.com/watch?v=qQNiqzuXjoM"}
const docs={url:"https://en.wikipedia.org/wiki/Rule_of_thirds"}
const plan={phases:[{days:[{topics:[{title:"A"},{title:"B"},{title:"A"}]}]}]}
const counts=[]
await assert.rejects(fillResources(plan,async batch=>{
  assert.equal(batch.length,2)
  return [{cachedResources:{youtube,docs}},{cachedResources:{docs}}]
},n=>counts.push(n)),/Missing video/)
assert.deepEqual(counts,[0,2])
assert.throws(()=>ensureReady(plan))
await fillResources(plan,async batch=>{
  assert.equal(batch.length,1)
  assert.equal(batch[0].cachedResources.docs,docs)
  return [{cachedResources:{docs,youtube}}]
},()=>{})
await fillResources(plan,async()=>assert.fail("repeat search"),()=>{})
ensureReady(plan)
assert.throws(()=>ensureReady({highPriorityTopics:[{topic:"A",cachedResources:{docs}}]}))
assert.equal(readingUrl("https://www.google.com/search?q=topic"),undefined)
assert.equal(readingUrl("https://en.wikipedia.org/wiki/Special:Search?search=test"),undefined)
assert.equal(readingUrl("https://en.wikibooks.org/w/index.php?search=topic"),undefined)
assert.equal(isValidDocsUrl("https://example.org/search?q=topic"),false)
assert.equal(isValidDocsUrl("https://example.org/research/guide?topic=topic"),true)
assert.equal(isValidDocsUrl("http://example.org/guide"),false)
assert.throws(()=>ensureReady({}))
const mixed={highPriorityTopics:[{topic:"B"}]}
const coverage=[]
const broadResult=await fillResources(mixed,async ([t])=>[
  {cachedResources:t.overview?{youtube,docs}:{}}
],(done,total)=>coverage.push([done,total]),"Example")
assert.deepEqual(coverage,[[0,1],[0,1],[0,1]])
assert.deepEqual(broadResult,{covered:0,total:1})
assert.equal(ready(mixed.highPriorityTopics[0]),false)
assert.doesNotThrow(()=>ensureReady(mixed))
assert.match(mixed.highPriorityTopics[0].cachedResources.youtube.title,/Course overview/)
assert.equal(mixed.highPriorityTopics[0].cachedResources.youtube.coverage,"overview")
assert.equal(mixed.highPriorityTopics[0].cachedResources.docs.coverage,"overview")
const reviewPlan={phases:[{days:[
  {label:"Lesson",topics:[{title:"A",cachedResources:{youtube,docs}}]},
  {label:"Applied practice",topics:[{title:"Practice A"}]}
]}]}
const reviewCoverage=[]
await fillResources(reviewPlan,async()=>[{}],(done,total)=>reviewCoverage.push([done,total]))
assert.deepEqual(reviewCoverage,[[1,1],[1,1]])
assert.equal(reviewPlan.phases[0].days[1].topics[0].cachedResources.reviewOf,"A")
console.log("Partial results, exact coverage, overview fallbacks, retries and search URL checks passed")
