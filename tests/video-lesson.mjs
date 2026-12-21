import {lessonVideo,directVideo} from "../src/lib/video-lesson.ts"
import assert from "node:assert/strict"
const seen=new Set()
for(let w=0;w<8;w++)for(let d=0;d<7;d++){
const lesson=lessonVideo("Machine Learning","Machine Learning · Basic vocabulary and tools · Study",w,d)
assert.match(lesson.url,/^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/)
assert(lesson.title.length>1)
assert.match(lesson.article,/^https:\/\//)
seen.add(lesson.url)
}
assert.equal(seen.size,56)
assert.equal(directVideo("https://www.youtube.com/results?search_query=abc"),undefined)
assert.equal(directVideo("https://fake.youtube.com/watch?v=fNk_zzaMoSs"),undefined)
assert.match(lessonVideo("Python","Functions",0,0).title,/Functions/)
assert.match(lessonVideo("Physics","Friction",0,0).title,/Friction/)
assert.match(lessonVideo("Machine Learning","K-means clustering",0,0).title,/K-means/)
assert.equal(lessonVideo("Physics","Waves",0,0,{url:"https://youtu.be/fNk_zzaMoSs",title:"Cached"}).title,"Cached")
assert.equal(lessonVideo("Unknown","Unknown",0,0),undefined)
console.log("56 distinct lessons with paired readings, named topics and URL validation passed")
