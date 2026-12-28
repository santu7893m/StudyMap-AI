type Exam={daysLeft:number;hoursPerDay:number;subject:string}
export function lessonCount(days:number){return Math.min(32,days-(days>=10?3:2))}
export function examSchedule(input:Exam,raw:Record<string,unknown>){
 const revision=input.daysLeft>=10?3:2
 const span=input.daysLeft-revision
 const lessons=raw.lessons
 if(!Array.isArray(lessons)||lessons.length<Math.ceil(lessonCount(input.daysLeft)*0.85)||lessons.length>span||lessons.length>40)throw Error("Missing topics")
 const seen=new Set<string>()
 const units=lessons.map(row=>{
   if(!row||![row.title,row.study,row.practice].every(x=>typeof x==="string"&&x.trim()&&x.length<=350))throw Error("Missing topics")
   const key=row.title.trim().toLowerCase()
   if(seen.has(key))throw Error("Duplicate concepts")
   seen.add(key)
   return {title:row.title.trim(),lookup:typeof row.lookup==="string"?row.lookup:row.title,study:row.study,practice:row.practice}
 })
 const days=Array.from({length:input.daysLeft},(_,i)=>{
   const review=i>=span
   const index=review?Math.floor((i-span)*units.length/revision):Math.floor(i*units.length/span)
   const offset=i-Math.ceil(index*span/units.length)
   const end=review?Math.floor((i-span+1)*units.length/revision):index+1
   const group=units.slice(index,end)
   const minutes=Math.floor(input.hoursPerDay*60/group.length)
   const label=review?(i===span?"Revision":i===span+1?"Timed mock exam":"Review mistakes"):offset===0?"Study":offset%2?"Practice":"Recall"
   const topics=group.map(u=>({title:u.title,lookup:u.lookup,chapters:review?[u.practice,label==="Timed mock exam"?"Work closed-book for "+minutes+" minutes. Score your answer.":label==="Revision"?"Recall key steps from memory for "+minutes+" minutes.":"Rework errors and record the correction in "+minutes+" minutes."]:offset===0?[u.study,u.practice]:offset%2?[u.practice,"Attempt "+(1+Math.floor(offset/2))+": solve a new variation, time yourself and compare errors."]:[u.study,"Recall the method without notes and correct any gaps."]}))
   return {day:i+1,label,estimatedHours:input.hoursPerDay,topics}
 })
 const phases=[]
 for(let i=0;i<span;i+=7)phases.push({name:"Week "+(1+i/7)+" · "+days[i].topics[0].title,days:days.slice(i,Math.min(i+7,span))})
 phases.push({name:"Final revision and mock exams",days:days.slice(span)})
 return {title:input.subject+" · "+input.daysLeft+" day plan",generation:"ai",phases,formulae:Array.isArray(raw.formulae)?raw.formulae:[],primaryTextbook:raw.primaryTextbook,summary:raw.summary}
}
