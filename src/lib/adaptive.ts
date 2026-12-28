import {dayKey} from "./review.ts"

type Lesson={title:string}
type Unit={name?:string;days?:{topics?:Lesson[];estimatedHours?:number}[]}
type Review={topic_id:string;due_date:string;lapses:number;interval_days:number}
type Task={key:string;title:string;minutes:number;scheduled:string;kind:"Study"|"Review"|"Repair";prerequisite?:{key:string;title:string}}
export function offset(day:string,n:number){
 const date=new Date(day+"T12:00:00")
 date.setDate(date.getDate()+n)
 return dayKey(date)
}
export function adapt(phases:Unit[],progress:Record<string,boolean>,reviews:Review[],start:string,today:string,budget:number,exam?:string){
 const lookup=new Map(reviews.map(r=>[r.topic_id,r]))
 const lessons:Task[]=[]
 const revision:Task[]=[]
 let missed=0,day=0
 let previous:Task|undefined
 phases.forEach((p,i)=>p.days?.forEach((d,j)=>{
   const scheduled=offset(start,day++)
   const count=d.topics?.length||1
   const minutes=Math.max(1,Math.round((d.estimatedHours||budget/60)*60))
   d.topics?.forEach((t,k)=>{
     const key=[i,j,k].join("-")
     const task:Task={key,title:t.title,kind:"Study",scheduled,minutes:Math.min(budget,Math.max(1,Math.floor(minutes/count)+Number(k<minutes%count)))}
     const row=lookup.get(key)
     if(!progress[key]&&scheduled<today)missed++
     if(row&&(row.due_date<=today||progress[key])){
       const weak=row.lapses>0&&row.interval_days<=1
       revision.push({...task,kind:weak?"Repair":"Review",scheduled:row.due_date,minutes:Math.min(weak?20:10,Math.floor(budget/2)),prerequisite:weak&&previous&&previous.title!==t.title?{key:previous.key,title:previous.title}:undefined})
     }
     if(!progress[key])lessons.push(task)
     previous=task
   })
 }))
 revision.sort((a,b)=>a.scheduled.localeCompare(b.scheduled)||Number(b.kind==="Repair")-Number(a.kind==="Repair"))
 const sessions:{date:string;tasks:Task[]}[]=[]
 let date=today,remaining=0
 for(let i=0;(lessons.length||revision.length)&&i<1500;i++){
   if(exam&&date>=exam)break
   const tasks:Task[]=[]
   let left=budget
   while(revision.length&&revision[0].scheduled<=date&&revision[0].minutes<=left){
     const review=revision.shift()!
     tasks.push(review);left-=review.minutes
   }
   while(left&&lessons.length){
     const t=lessons[0]
     if(t.scheduled>date&&!missed)break
     const minutes=Math.min(t.minutes,left)
     tasks.push({...t,minutes});left-=minutes;t.minutes-=minutes
     if(!t.minutes)lessons.shift()
   }
   if(tasks.length)sessions.push({date,tasks})
   date=offset(date,1)
 }
 const remainingLessons=lessons.reduce((n,t)=>n+t.minutes,0)
 const remainingReviews=revision.reduce((n,t)=>n+t.minutes,0)
 remaining=remainingLessons+remainingReviews
 return {missed,sessions,remaining,remainingLessons,remainingReviews}
}

export function report(rows:{started_at:string;duration_seconds:number;kind?:string}[],today:string){
 const week=offset(today,-6),prior=offset(today,-13)
 let seconds=0,previous=0
 const days=new Set<string>()
 for(const row of rows){
  if(!(row.duration_seconds>0))continue
  const day=dayKey(new Date(row.started_at))
  if(day<prior||day>today)continue
  if(day<week)previous+=row.duration_seconds
  else{seconds+=row.duration_seconds;days.add(day)}
 }
 return {days:days.size,minutes:Math.round(seconds/60),previous:Math.round(previous/60)}
}

export type MasteryAttempt = {
  roadmap_id: string
  score_percent: number
  attempted_at: string
}

export function masteryEvidence(
  attempts: MasteryAttempt[],
  roadmapId: string,
) {
  const rows = attempts
    .filter((row) => row.roadmap_id === roadmapId)
    .sort((a, b) => b.attempted_at.localeCompare(a.attempted_at))
  if (!rows.length) {
    return {status:"No recorded evidence" as const,attempts:0,latest:null,average:null,trend:null}
  }
  const latest = rows[0].score_percent
  const average = Math.round(
    rows.reduce((total, row) => total + row.score_percent, 0) / rows.length,
  )
  const previous = rows[1]?.score_percent ?? null
  const trend = previous === null ? null : latest - previous
  return {
    status:
      latest >= 90
        ? ("Mastered" as const)
        : latest >= 70
          ? ("Developing" as const)
          : ("Needs practice" as const),
    attempts: rows.length,
    latest,
    average,
    trend,
  }
}
