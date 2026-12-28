import {useState} from "react"
import {useQueryClient} from "@tanstack/react-query"
import {useRouteContext} from "@tanstack/react-router"
import {Dialog,DialogContent,DialogDescription,DialogTitle,DialogTrigger} from "@/components/ui/dialog"
import {supabase} from "@/integrations/supabase/client"
import type {Database} from "@/integrations/supabase/types"
import {refreshAfterRoadmapChange} from "@/lib/study-queries"

type Row=Database["public"]["Tables"]["roadmaps"]["Row"]
const field="mt-1 block w-full rounded-xl border border-white/15 bg-slate-900 p-3 text-sm text-white focus:border-teal-300"
export function PlanEditor({roadmap}:{roadmap:Row}){
 const user=useRouteContext({from:"/_authenticated"}).user
 const qc=useQueryClient()
 const [open,toggle]=useState(false)
 const [base,setBase]=useState(roadmap)
 const [busy,lock]=useState(false)
 const [error,fail]=useState("")
 const plan=base.plan as any
 return <Dialog open={open} onOpenChange={on=>{if(busy)return;if(on){setBase(roadmap);fail("")}toggle(on)}}>
 <DialogTrigger className="rounded-full border border-teal-300/30 px-3 py-1.5 text-sm text-teal-200">Edit Plan</DialogTrigger>
 <DialogContent className="max-h-[88dvh] overflow-auto bg-slate-950 sm:max-w-xl">
 <DialogTitle>Edit your roadmap</DialogTitle><DialogDescription>Change sessions in place. Your progress, study materials and reviews stay linked.</DialogDescription>
 <form className="space-y-4" onSubmit={async e=>{
 e.preventDefault()
 if(busy)return
 const form=new FormData(e.currentTarget)
 const next=structuredClone(plan)
 const read=(key:string)=>String(form.get(key)??"").trim()
 const title=read("title")
 if(!title)return fail("Enter a title.")
 next.title=title
 for(const [i,p] of (next.phases??[]).entries()){
 p.name=read("phase"+i)||p.name
 for(const [j,d] of p.days.entries()){
 const k=i+"-"+j
 d.label=read(k)||d.label
 if(read(k+"hours"))d.estimatedHours=Number(read(k+"hours"))
 d.topics.forEach((t:any,n:number)=>{
 const value=read(k+"-"+n)
 if(value!==(t.chapters??[]).join("\n").trim())t.chapters=value.split("\n").filter(Boolean)
 })
 }}
 next.highPriorityTopics?.forEach((t:any,i:number)=>{t.focus=read("focus"+i);if(read("min"+i))t.studyTimeMin=Number(read("min"+i))})
 lock(true);fail("")
 try{
 const {data,error}=await supabase.from("roadmaps").update({title,plan:next,updated_at:new Date().toISOString()}).eq("id",base.id).eq("user_id",user.id).eq("updated_at",base.updated_at).select("id").maybeSingle()
 if(error)throw error
 if(!data){fail("This plan changed elsewhere. Close and reopen the editor to use the latest version.");await refreshAfterRoadmapChange(qc,base.id);return}
 await refreshAfterRoadmapChange(qc,base.id)
 toggle(false)
 }catch{fail("Could not confirm the save. Check your connection and retry.")}
 finally{lock(false)}
 }}>
 <label className="block text-sm">Plan title<input name="title" className={field} maxLength={250} required defaultValue={base.title}/></label>
 {plan.phases?.map((p:any,i:number)=><details key={i} className="rounded-xl border p-3">
 <summary className="cursor-pointer text-teal-200">{p.name}</summary>
 <label className="mt-3 block text-sm">Section name<input className={field} name={"phase"+i} defaultValue={p.name} maxLength={350}/></label>
 {p.days.map((d:any,j:number)=>{const k=i+"-"+j;return <div key={k} className="mt-4 space-y-2 border-t pt-3 text-sm">
 <div className="grid grid-cols-[1fr_6rem] gap-2"><label>Day {d.day} · Session<input className={field} name={k} defaultValue={d.label} maxLength={350}/></label>
 <label>Hours<input className={field} name={k+"hours"} defaultValue={d.estimatedHours} type="number" min="0.1" step="any" max="16"/></label></div>
 {d.topics.map((t:any,n:number)=><label className="block" key={n}>{t.title} · Study tasks<textarea name={k+"-"+n} className={field} rows={3} defaultValue={(t.chapters??[]).join("\n")}/></label>)}
 </div>})}</details>)}
 {plan.highPriorityTopics?.map((t:any,i:number)=><details key={i} className="rounded-xl border p-3"><summary>{t.topic}</summary><label>Focus<textarea className={field} name={"focus"+i} defaultValue={t.focus}/></label><label>Minutes<input type="number" min={1} max={1440} name={"min"+i} className={field} defaultValue={t.studyTimeMin}/></label></details>)}
 <div className="sticky bottom-0 bg-slate-950 py-2">{error&&<p role="alert">{error}</p>}<button disabled={busy} className="w-full rounded-xl bg-teal-300 py-3 font-semibold text-slate-950">{busy?"Saving…":"Save changes"}</button></div>
 </form></DialogContent></Dialog>
}