import {CalendarDays,Clock3,ChartNoAxesColumn,Target} from "lucide-react"

export function PlanOverview({title,input,summary,starter,stats}:{
 title:string;input:unknown;summary?:string;starter:boolean;stats:{done:number,total:number,pct:number}
}){
 const values=(input??{}) as Record<string,unknown>
 const duration=Number(values.weeks)||Number(values.daysLeft)
 const unit=values.weeks?"week":"day"
 const minutes=Math.round(Number(values.hoursPerDay)*60)
 const level=typeof values.level==="string"?values.level:""
 const goal=typeof values.goal==="string"?values.goal.split("--- ADDITIONAL CONTEXT ---")[0].trim():""
 const heading=duration?title.replace(/\s*·\s*\d+-(week|day) (plan|study plan|rapid revision)$/i,""):title
 const rules=starter||/^(Rule-based|Starter) plan/i.test(summary??"")
 const note=rules?summary?.replace(/^(Rule-based|Starter) plan · AI was unavailable\.\s*/i,""):summary
 return <section aria-label="Plan overview" className="relative isolate mb-7 overflow-hidden rounded-3xl border border-slate-700/70 bg-[#101b2b] p-5 sm:p-7" style={{backgroundImage:"radial-gradient(ellipse at 94% 0%, #11434c 0%, transparent 62%)"}}>
  <div className="pointer-events-none absolute inset-y-0 right-0 -z-10 w-1/3 opacity-20" style={{backgroundImage:"radial-gradient(#83f1e3 1px,transparent 1px)",backgroundSize:"16px 16px",maskImage:"linear-gradient(to left, black, transparent)"}}/>
  <div className="flex flex-wrap items-center justify-between gap-5">
    <div className="min-w-0 flex-[1_1_16rem]">
     <div className="flex flex-wrap items-center gap-2 text-sm font-medium text-teal-200"><span className="h-2 w-2 rounded-full bg-teal-300"/>{rules?"Starter plan":"AI plan"}</div>
     <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-white [overflow-wrap:anywhere] sm:text-4xl">{heading}</h1>
     {goal&&<p className="mt-2 flex items-start gap-2 text-base text-slate-300 [overflow-wrap:anywhere]"><Target aria-hidden className="mt-1 size-4 shrink-0 text-teal-300"/>{goal}</p>}
     <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-200">
      {duration>0&&<span className="flex items-center gap-2"><CalendarDays size={16} className="text-teal-300"/>{duration} {unit}{duration===1?"":"s"}</span>}
      {minutes>0&&<span className="flex items-center gap-2"><Clock3 size={16} className="text-teal-300"/>{minutes%60?minutes+" min":minutes/60+" hr"} / day</span>}
      {level&&<span className="flex items-center gap-2 capitalize"><ChartNoAxesColumn size={16} className="text-teal-300"/>{level}</span>}
     </div>
    </div>
    <div className="flex flex-wrap items-center gap-3 sm:flex-col sm:gap-2 sm:px-3">
      <div role="progressbar" aria-label="Topics completed" aria-valuenow={stats.pct} className="relative grid size-16 place-items-center sm:size-24">
        <svg className="absolute inset-0 -rotate-90" viewBox="0 0 100 100" fill="none" strokeWidth="7"><circle cx="50" cy="50" r="44" stroke="#294553"/><circle cx="50" cy="50" r="44" pathLength="100" stroke="#5eead4" strokeDasharray={stats.pct+" 100"} strokeLinecap={stats.pct?"round":"butt"}/></svg>
        <strong className="text-lg tabular-nums text-white sm:text-2xl">{stats.pct}%</strong>
      </div>
      <p className="text-sm text-slate-300">{stats.done} of {stats.total} topics</p>
    </div>
  </div>
  {note&&(!rules||!goal)&&<details className="mt-4 border-t border-white/10 pt-3 text-sm text-slate-300"><summary className="cursor-pointer text-teal-200">Plan details</summary><p className="mt-2 leading-relaxed [overflow-wrap:anywhere]">{note}</p></details>}
 </section>
}
