import {useState} from "react"
import {format,parseISO,addDays} from "date-fns"
import {CalendarDays,ChevronDown} from "lucide-react"
import {Calendar} from "@/components/ui/calendar"
import {Popover,PopoverContent,PopoverTrigger} from "@/components/ui/popover"
const choice="rounded-full border px-3 py-1.5 text-sm hover:border-teal-300 aria-pressed:border-teal-300 aria-pressed:bg-teal-300/15 aria-pressed:text-teal-200"
export function WeekOptions({weeks,change}:{weeks:number;change:(n:number)=>void}){
 return <div className="mt-2 flex flex-wrap gap-2">{[4,12,26,52].map(n=><button key={n} type="button" className={choice} aria-pressed={weeks===n} onClick={()=>change(n)}>{n===52?"1 year · 52 weeks":n+" wk"}</button>)}</div>
}
export function ExamPicker({value,change}:{value:string;change:(v:string)=>void}){
 const [open,setOpen]=useState(false)
 const today=new Date(),first=addDays(today,1),last=addDays(today,365)
 const selected=value?parseISO(value):undefined
 const choose=(day:Date)=>{change(format(day,"yyyy-MM-dd"));setOpen(false)}
 return <div className="space-y-2">
 <Popover open={open} onOpenChange={setOpen}><PopoverTrigger asChild>
 <button type="button" aria-label={"Exam date, "+(selected?format(selected,"PPP"):"choose date")} className="flex w-full items-center gap-3 rounded-xl border border-teal-300/25 bg-teal-400/5 px-4 py-3 text-left hover:border-teal-300"><CalendarDays className="size-5 text-teal-300"/><span className="flex-1">{selected?format(selected,"EEE, d MMM yyyy"):"Choose exam date"}</span><ChevronDown className="size-4"/></button>
 </PopoverTrigger><PopoverContent align="start" className="w-auto max-w-[95vw] max-h-[80dvh] overflow-auto rounded-2xl p-2">
 <Calendar mode="single" autoFocus selected={selected} defaultMonth={selected??first} startMonth={first} endMonth={last} disabled={[{before:first},{after:last}]} onSelect={date=>date&&choose(date)} className="rounded-xl [--cell-size:2.25rem]"/>
 </PopoverContent></Popover>
 <div className="flex flex-wrap gap-1.5">{[7,30,90,365].map(n=><button className={choice} type="button" key={n} aria-pressed={format(addDays(today,n),"yyyy-MM-dd")===value} onClick={()=>choose(addDays(today,n))}>+{n}d</button>)}</div></div>
}