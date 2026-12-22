import {useEffect,useState} from "react"
import {useRouteContext} from "@tanstack/react-router"
import {Bell,Download} from "lucide-react"
import {toast} from "sonner"
import {supabase} from "@/integrations/supabase/client"
import {calendar,nextTime,due} from "@/lib/reminders"
import {dayKey} from "@/lib/review"
import {Dialog,DialogContent,DialogTitle,DialogDescription,DialogTrigger} from "@/components/ui/dialog"

type InstallEvent=Event&{prompt:()=>Promise<void>;userChoice:Promise<{outcome:string}>}
let install:InstallEvent|undefined
const slot=(id:string)=>"study-reminder:"+id
function read(name:string){try{return localStorage.getItem(name)||""}catch{return ""}}
if(typeof window!=="undefined"){
 window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();install=e as InstallEvent;window.dispatchEvent(new Event("study-install"))})
 window.addEventListener("appinstalled",()=>{install=undefined;window.dispatchEvent(new Event("study-install"))})
}
async function notify(){
 const message="Your study session is ready. Open Today to pick up where you left off."
 const options={body:message,icon:"/study-192.png",tag:"study-daily"}
 if("Notification" in window&&Notification.permission==="granted"){
   try{
     const registration=await navigator.serviceWorker?.getRegistration()
     if(registration?.active&&registration.showNotification)await registration.showNotification("StudyMap AI",options)
     else new Notification("StudyMap AI",options)
     return
   }catch{}
 }
 toast.message(message,{duration:30000})
}
export function DeviceServices(){
 useEffect(()=>{
   if("serviceWorker" in navigator&&window.isSecureContext)
     void navigator.serviceWorker.register("/sw.js",{scope:"/"}).catch(()=>{})
   let uid:string|undefined
   function check(){
     if(!uid)return
     const key=slot(uid)
     if(!due(read(key),read(key+":last")))return
     try{localStorage.setItem(key+":last",dayKey())}catch{return}
     void notify()
   }
   const {data}=supabase.auth.onAuthStateChange((_,session)=>{uid=session?.user.id;check()})
   const timer=setInterval(check,30000)
   window.addEventListener("focus",check)
   return ()=>{data.subscription.unsubscribe();clearInterval(timer);window.removeEventListener("focus",check)}
 },[])
 return null
}
export function StudyTools(){
 const key=slot(useRouteContext({from:"/_authenticated"}).user.id)
 const [saved,setSaved]=useState("")
 const [time,setTime]=useState("18:00")
 const [ready,setReady]=useState(false)
 const [installed,setInstalled]=useState(false)
 const [message,setMessage]=useState("")
 useEffect(()=>{
   const update=()=>{setReady(!!install);setInstalled(window.matchMedia("(display-mode: standalone)").matches||!!(navigator as Navigator&{standalone?:boolean}).standalone)}
   update();setSaved(read(key));setTime(read(key)||"18:00")
   window.addEventListener("study-install",update)
   return ()=>window.removeEventListener("study-install",update)
 },[key])
 async function enable(){
   try{
     const next=nextTime(time)
     let permission="unavailable"
     if("Notification" in window)permission=Notification.permission==="default"?await Notification.requestPermission().catch(()=>"denied"):Notification.permission
     localStorage.setItem(key,time)
     if(dayKey(next)!==dayKey())localStorage.setItem(key+":last",dayKey())
     else localStorage.removeItem(key+":last")
     setSaved(time)
     setMessage((permission==="granted"?"Browser reminder":"In-app reminder")+" saved. Next session "+next.toLocaleString(undefined,{weekday:"short",hour:"numeric",minute:"2-digit"})+".")
   }catch{setMessage("Check the time and allow this browser to save site preferences.")}
 }
 function download(){
   const a=document.createElement("a")
   a.href=URL.createObjectURL(new Blob([calendar(time,location.origin)],{type:"text/calendar;charset=utf-8"}))
   a.download="studymap-daily.ics";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
   setMessage("Open the calendar file to import the daily reminder. Manage imported events in your calendar.")
 }
 return <Dialog><DialogTrigger type="button" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-teal-300/25 bg-teal-300/5 px-4 text-sm font-semibold text-teal-200 hover:bg-teal-300/10">
 <Bell size={16}/>{saved?"Daily at "+saved:"Study reminders"}<span className="text-teal-300/50">·</span>{installed?"App settings":"Install app"}</DialogTrigger>
 <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-2xl bg-[#101927] text-slate-100">
 <DialogTitle>Make time to study</DialogTitle>
 <DialogDescription>Choose a daily time on this device. Browser reminders work while StudyMap is open and signed in. A sleeping tab may delay them.</DialogDescription>
 <label className="flex items-center justify-between gap-4 text-sm font-medium">Local time<input className="rounded-lg border border-slate-600 bg-slate-900 p-3 [color-scheme:dark]" type="time" value={time} onChange={e=>setTime(e.target.value)}/></label>
 <div className="flex flex-wrap items-center gap-3">
 <button type="button" disabled={!time} onClick={enable} className="rounded-xl bg-teal-300 px-4 py-2.5 font-semibold text-slate-950 disabled:opacity-50">{saved?"Update reminder":"Enable reminder"}</button>
 {saved&&<button type="button" className="text-sm text-rose-300 underline" onClick={()=>{localStorage.removeItem(key);setSaved("");setMessage("Browser reminder off. Calendar events are managed separately.")}}>Turn off</button>}
 </div>
 <p className="text-sm text-slate-300">For alerts while the app is closed, import a recurring 25-minute session into your calendar.</p>
 <button disabled={!time} className="flex items-center gap-2 text-sm text-teal-200 underline" onClick={download}><Download size={16}/>Download daily calendar reminder</button>
 <p role="status" className="text-sm text-teal-200">{message}</p>
 <div className="space-y-2 border-t border-white/10 pt-4">
 <h3 className="font-semibold">{installed?"Running as an app":"Install StudyMap AI"}</h3>
 {!installed&&(ready?<button className="rounded-xl border border-teal-300/40 px-4 py-2 text-teal-200" onClick={async()=>{const prompt=install;if(!prompt)return;install=undefined;setReady(false);await prompt.prompt();if((await prompt.userChoice).outcome==="accepted")setInstalled(true)}}>Install on this device</button>:<p className="text-sm text-slate-300">In Edge or Chrome, open the browser menu and choose Install app if available. On iPhone or iPad, use Safari’s Share menu and Add to Home Screen.</p>)}
 <p className="text-sm text-slate-400">Roadmaps require internet access. Download lesson PDFs before going offline.</p>
 </div></DialogContent></Dialog>
}
