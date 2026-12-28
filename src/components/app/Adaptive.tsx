import {useQuery} from "@tanstack/react-query"
import {useRouteContext} from "@tanstack/react-router"
import {useEffect,useState} from "react"
import {supabase} from "@/integrations/supabase/client"
import {dayKey} from "@/lib/review"
import {adapt,masteryEvidence,offset,report} from "@/lib/adaptive"
import {useReviews} from "./Reviews"
import type {Plan} from "./RoadmapTimeline"

export function Adaptive({plan,progress,id,created,input}:{plan:Plan;progress:Record<string,boolean>;id:string;created:string;input:unknown}){
 const uid=useRouteContext({from:"/_authenticated"}).user.id
 const reviews=useReviews()
 const [today,setDate]=useState(()=>dayKey())
 useEffect(()=>{const t=setInterval(()=>setDate(dayKey()),60000);return ()=>clearInterval(t)},[])
 const values=(input??{}) as {hoursPerDay?:number;examDate?:string}
 const exam=values.examDate||undefined
 const budget=Math.max(30,Math.round((Number(values.hoursPerDay)||plan.phases?.[0]?.days?.[0]?.estimatedHours||1)*60))
 const rows=(reviews.data??[]).filter(r=>r.roadmap_id===id)
 const schedule=adapt(plan.phases??[],progress,rows,dayKey(new Date(created)),today,budget,exam)
 const quizEvidence=useQuery({queryKey:["dashboard","mastery",uid,id,today],queryFn:async()=>{
   const {data,error}=await supabase.from("quiz_attempts").select("roadmap_id,score_percent,attempted_at").eq("user_id",uid).eq("roadmap_id",id).order("attempted_at",{ascending:false}).limit(20)
   if(error)throw error
   return data
 }})
 const mastery=masteryEvidence(quizEvidence.data??[],id)
 const logs=useQuery({queryKey:["dashboard","weekly",uid,id,today],queryFn:async()=>{
   const {data,error}=await supabase.from("study_sessions").select("started_at,duration_seconds").eq("user_id",uid).eq("roadmap_id",id).gte("started_at",new Date(offset(today,-13)+"T00:00:00").toISOString())
   if(error)throw error
   return report(data,today)
 }})
 const first=schedule.sessions[0]
 const label=(d:string)=>d===today?"Today":new Date(d+"T12:00:00").toLocaleDateString(undefined,{weekday:"short",month:"short",day:"numeric"})
 const jump=(key:string)=>document.getElementById("topic-"+key)?.scrollIntoView({block:"center",behavior:"smooth"})
 const list=(session:typeof first)=><div key={session.date} className="mt-3 border-t border-white/10 pt-3">
 <p className="text-sm font-semibold text-teal-200">{label(session.date)} · {session.tasks.reduce((n,t)=>n+t.minutes,0)} min</p>
 {session.tasks.map(t=><div className="mt-2" key={t.kind+t.key}>
 <button type="button" onClick={()=>jump(t.key)} className="text-left hover:underline">{t.kind==="Repair"?"Revisit":t.kind} · {t.title} · {t.minutes} min</button>
 {t.kind!=="Study"&&<p className="text-sm text-slate-300">{t.kind==="Repair"?"Review the worked example, explain the missed step and retry the quiz.":"Recall the key idea without notes. Check your answer in Spaced review."}</p>}
 {t.prerequisite&&<button className="text-sm text-teal-200 underline" onClick={()=>jump(t.prerequisite!.key)}>Suggested refresher · {t.prerequisite.title}</button>}
 </div>)}</div>
 return <section className="mb-6 rounded-2xl border border-white/10 bg-slate-900/60 p-5">
 <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-semibold">Your next sessions</h2><span className="text-sm text-slate-300">{budget} min daily budget</span></div>
 {reviews.isError&&<p>Review history unavailable. Showing study tasks only.</p>}
 {schedule.missed>0&&<p className="mt-1 text-sm text-slate-300">{schedule.missed} overdue topic{schedule.missed!==1?"s":""}. This schedule carries unfinished work forward and keeps the original lessons intact.</p>}
 {schedule.remaining>0&&<p className="mt-2 text-amber-200">{schedule.remaining} minutes of study and review won’t fit {exam?"before the exam on "+exam:"in this schedule"}{schedule.remainingReviews>0?` (${schedule.remainingReviews} min of review work included)`: ""}. Prioritize the most important lessons.</p>}
 {schedule.missed>0&&<p className="mt-2 text-sm text-teal-200">Missed-day recovery: unfinished scheduled lessons are carried forward before new backlog, and your completion progress is preserved.</p>}
 {first?list(first):!schedule.remaining&&<p>All scheduled lessons complete.</p>}
 {schedule.sessions.length>1&&<details className="mt-3"><summary className="cursor-pointer text-sm text-teal-200">Upcoming sessions</summary>{schedule.sessions.slice(1,7).map(list)}</details>}
 <details className="mt-3 border-t border-white/10 pt-3 text-sm"><summary className="cursor-pointer font-medium">Weekly progress report · last 7 days</summary>
 <p className="mt-2">{logs.isError?"Session history unavailable.":logs.data?logs.data.minutes+" minutes on "+logs.data.days+" study days · Previous 7 days: "+logs.data.previous+" minutes":"Loading study history…"}</p>
 <p>{rows.filter(r=>r.due_date<=today).length} reviews due now · {rows.filter(r=>r.lapses&&r.interval_days<=1).length} topics needing extra practice</p>
 {quizEvidence.isError?<p className="mt-1 text-amber-200">Quiz mastery evidence unavailable.</p>:<p className="mt-1 text-slate-300">{mastery.attempts?`Recorded quiz mastery: ${mastery.status} · latest ${mastery.latest}% · ${mastery.attempts} attempt${mastery.attempts===1?"":"s"} · average ${mastery.average}%${mastery.trend===null?"":` · ${mastery.trend>=0?"+":""}${mastery.trend} points from prior attempt`}.`:"No recorded quiz evidence yet."}</p>}
 <p className="mt-1 text-slate-300">{rows.some(r=>r.lapses&&r.interval_days<=1)?"Start with missed quiz questions before moving to new topics.":logs.data?.days?"Keep your next study block on the calendar.":"Log a focus session for this roadmap to start tracking time."}</p>
 </details></section>
}
