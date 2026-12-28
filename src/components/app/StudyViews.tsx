import {BookOpen,Flame,Clock3,CalendarDays,CheckCircle2,Layers3,Sparkles} from "lucide-react"
import {useState} from "react"
const panel="rounded-3xl border border-slate-700/60 bg-[#101a29] p-5 sm:p-6"
const duration=(n:number)=>n<60?n+" min":Math.floor(n/60)+"h"+(n%60?" "+n%60+"m":"")
export function Summit(){
 return <svg aria-hidden="true" viewBox="0 0 420 310" preserveAspectRatio="xMaxYMax slice" className="pointer-events-none absolute bottom-0 right-0 h-full w-[48%] opacity-25 sm:opacity-100" style={{maskImage:"linear-gradient(to right,transparent,#000 42%)"}}>
  <defs>
   <linearGradient id="peak" x2="0.25" y2="1"><stop stopColor="#65e1d5"/><stop offset="1" stopColor="#144469"/></linearGradient>
   <radialGradient id="light"><stop stopColor="#59e3d8" stopOpacity=".36"/><stop offset="1" stopColor="#2eafcb" stopOpacity="0"/></radialGradient>
  </defs>
  <circle cx="290" cy="116" r="207" fill="url(#light)"/>
  {[74,94,114,134].map(r=><circle key={r} cx="290" cy="138" r={r} fill="none" stroke="#73dedd" strokeOpacity=".15"/>)}
  <circle cx="290" cy="138" r="59" fill="#b8f5e5"/>
  <path d="M0 250 122 128 170 155 204 121 260 180 377 116 420 142V310H0" fill="#2b657e"/>
  <path d="M48 310 176 175 208 182 291 103 420 238V310" fill="url(#peak)"/>
  <path d="M291 103 278 151 316 207 310 238 420 290V219" fill="#153a58"/>
  <path d="M245 147 291 103 336 147 302 132 295 145 281 129 272 143 270 135" fill="#e1fffa"/>
  <path d="M0 181 158 205 263 249 420 166V310H0" fill="#123451"/>
  <path d="M0 268Q130 216 237 269T420 244V310H0" fill="#10273f"/>
  <path d="M134 315 Q350 252 236 236 T257 183 Q298 179 291 111" stroke="#82ffe3" strokeWidth="2.5" strokeDasharray="4 6" fill="none"/>
  {[[224,236],[272,179],[291,105]].map(([cx,cy])=><circle key={cy} cx={cx} cy={cy} r="5" stroke="#c6fff5" strokeWidth="2" fill="#0e716f"/>)}
  <path d="M291 103V59" stroke="#e6fffc" strokeWidth="3"/><path d="M293 60 333 70 293 83Z" fill="#ffba70"/>
 </svg>
}
export function DailyStats({minutes,streak,done,total,pct}:{minutes:number;streak:number;done:number;total:number;pct?:number}){
 const rows=[[Clock3,"Focus today",duration(minutes),"#68e5db"],[Flame,"Study streak",streak+" day"+(streak===1?"":"s"),"#ffb374"],[CheckCircle2,"Tasks today",total?done+" of "+total:"None set","#bba6ff"],[Layers3,"Plan progress",pct==null?"No plan":pct+"%","#79bdff"]] as const
 return <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{rows.map(([Icon,title,value,c])=><div key={title} className="flex min-w-0 items-center gap-3 rounded-2xl border border-slate-700/60 bg-[#101a29] px-4 py-4">
  <span className="hidden rounded-xl p-2 md:block" style={{background:c+"16",color:c}}><Icon size={20}/></span>
  <div><p className="text-sm text-slate-400">{title}</p><div className="mt-1 font-display text-xl font-bold">{value}</div></div>
 </div>)}</div>
}
type Day={date:string;minutes:number}
export function Trends({days,xp,level,streak,activity,analyticsAvailable=true}:{days:Day[];xp:number;level:number;streak:number;activity?:{created:number;started:number;returns:number}|null;analyticsAvailable?:boolean}){
 const [range,setRange]=useState(7)
 const sample=days.slice(-range)
 const total=sample.reduce((s,d)=>s+d.minutes,0)
 const count=sample.filter(d=>d.minutes>0).length
 const prev=(level-1)**2*50,goal=level**2*50
 const percent=Math.max(0,Math.min(100,Math.round((xp-prev)*100/(goal-prev))))
 const best=sample.reduce((top,d)=>Math.max(top,d.minutes),0)
 const step=range===90?7:1
 const bars=Array.from({length:Math.ceil(sample.length/step)},(_,i)=>{
  const slice=sample.slice(i*step,i*step+step)
  const d=new Date(slice[0].date+"T12:00:00")
  const label=d.toLocaleDateString(undefined,range===7?{weekday:"short"}:{day:"numeric",month:range===90?"short":undefined})
  return {label,date:slice[0].date,value:slice.reduce((s,v)=>s+v.minutes,0)}
 })
 const max=Math.max(...bars.map(b=>b.value),1)
 return <>
 <section className={panel}>
  <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="flex items-center gap-2 font-display text-xl font-bold"><Clock3 className="text-teal-300" size={21}/>Study time</h2>
  <div className="flex gap-1 rounded-xl bg-slate-950/60 p-1">{[7,30,90].map(n=><button key={n} aria-pressed={range===n} onClick={()=>setRange(n)} className="rounded-lg px-3 py-2 text-sm text-slate-400 aria-pressed:bg-slate-700 aria-pressed:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-300">{n} days</button>)}</div></div>
  <div className="my-6 grid grid-cols-3 gap-2">{[["Total time",duration(total)],["Active days",count+" / "+range],["Best day",best?duration(best):"—"]].map(([k,v])=><div key={k}><p className="text-sm text-slate-400">{k}</p><p className="mt-1 text-lg font-bold sm:text-2xl">{v}</p></div>)}</div>
  {!analyticsAvailable?<div role="alert" className="rounded-2xl border border-amber-300/30 bg-amber-300/5 p-6 text-center"><strong>Study history unavailable</strong><p className="mt-2 text-sm text-slate-400">Recorded session totals could not be loaded. This view is not showing zero activity.</p></div>:total?<><div className="flex h-44 items-end gap-1 border-b border-slate-600" style={{background:"repeating-linear-gradient(0deg,transparent,transparent 43px,#273346 43px,#273346 44px)"}}>
  {bars.map(b=><div key={b.date} role="img" title={b.date+" · "+duration(b.value)} aria-label={b.date+" · "+duration(b.value)} className="mx-auto max-w-10 flex-1 rounded-t-md bg-gradient-to-t from-cyan-600 to-teal-300" style={{height:Math.max(2,b.value/max*100)+"%",opacity:b.value?1:.15}}/>)}</div>
  <div className="mt-2 flex justify-between text-xs text-slate-400">{bars.filter((_,i)=>range===7||i% (range===30?5:3)===0).map(b=><span key={b.date}>{b.label}</span>)}</div>{range===90&&<p className="mt-2 text-xs text-slate-400">Grouped by week starting on the dates shown.</p>}</>:<div className="rounded-2xl border border-dashed border-slate-600 bg-slate-950/30 p-6 text-center">
  <BookOpen className="mx-auto mb-3 text-teal-300"/><strong>No sessions logged in the last {range} days</strong><p className="mt-2 text-sm text-slate-400">Use the focus timer on Today to record your first session.</p></div>}
 </section>
 <section className={panel+" mt-4"}>
  <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="flex items-center gap-2 font-display text-xl font-bold"><Sparkles size={21} className="text-teal-300"/>Level {level}</h2><span className="text-sm text-slate-300">{xp} XP earned</span></div>
  <div className="my-4 h-2 rounded-full bg-slate-700" role="progressbar" aria-label="Current level" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-valuetext={`${percent}% progress to level ${level + 1}; ${Math.max(0, goal - xp)} XP remaining`}><div className="h-full rounded-full bg-gradient-to-r from-teal-300 to-cyan-500" style={{width:percent+"%"}}/></div>
  <div className="flex flex-wrap justify-between gap-2 text-sm text-slate-300"><span>{Math.max(0,goal-xp)} XP to level {level+1}</span><span>Streak · {streak} {streak===1?"day":"days"}</span></div>
 </section>
 {activity&&<section className={panel+" mt-4"}><h2 className="flex items-center gap-2 font-display text-lg font-bold"><CalendarDays size={20} className="text-teal-300"/>Learning habits · 30 days</h2><dl className="mt-4 grid grid-cols-3 gap-2 text-sm">{[["New plans",activity.created],["Plans started",activity.started],["Return days",activity.returns]].map(([k,v])=><div key={k}><dt className="text-slate-400">{k}</dt><dd className="mt-1 text-xl font-bold text-teal-200">{v}</dd></div>)}</dl><details className="mt-4 text-sm text-slate-400"><summary className="cursor-pointer">How these are counted</summary>Plans start with a logged session. Return days count study days after the first in this period. Deleted plans are excluded.</details></section>}
 </>
}
