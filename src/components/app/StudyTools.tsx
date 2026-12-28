import {useEffect,useState} from "react"
import {useRouteContext} from "@tanstack/react-router"
import {Bell,Download,Globe2,CalendarPlus,AlarmClock} from "lucide-react"
import {toast} from "sonner"
import {supabase} from "@/integrations/supabase/client"
import {links,nextTime,due} from "@/lib/reminders"
import {dayKey} from "@/lib/review"
import {Dialog,DialogContent,DialogTitle,DialogDescription,DialogTrigger} from "@/components/ui/dialog"
import {notificationStateMessage,notificationSupport} from "@/lib/notification-support"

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
 const [clock,setClock]=useState(()=>new Date())
 const [pending,setPending]=useState(false)
 const [saved,setSaved]=useState("")
 const [time,setTime]=useState("18:00")
 const [ready,setReady]=useState(false)
 const [installed,setInstalled]=useState(false)
 const [message,setMessage]=useState("")
 const [notificationState,setNotificationState]=useState<ReturnType<typeof notificationSupport>>("unsupported")
 useEffect(()=>{
   const sync=()=>{
     setClock(new Date())
     setSaved(read(key))
     setNotificationState(notificationSupport("Notification" in window?Notification:undefined))
   }
   const timer=setInterval(sync,15000)
   window.addEventListener("focus",sync)
   window.addEventListener("storage",sync)
   const update=()=>{setReady(!!install);setInstalled(window.matchMedia("(display-mode: standalone)").matches||!!(navigator as Navigator&{standalone?:boolean}).standalone)}
    setNotificationState(notificationSupport("Notification" in window?Notification:undefined))
   update();setSaved(read(key));setTime(read(key)||"18:00")
   window.addEventListener("study-install",update)
   return ()=>{clearInterval(timer);window.removeEventListener("focus",sync);window.removeEventListener("storage",sync);window.removeEventListener("study-install",update)}
 },[key])
 async function enable(){
   if(!time||pending)return
   setPending(true)
   try{
     const next=nextTime(time)
     let permission="unavailable"
     if("Notification" in window)permission=Notification.permission==="default"?await Notification.requestPermission().catch(()=>"denied"):Notification.permission
     localStorage.setItem(key,time)
     setNotificationState(notificationSupport("Notification" in window?Notification:undefined))
     if(dayKey(next)!==dayKey())localStorage.setItem(key+":last",dayKey())
     else localStorage.removeItem(key+":last")
     setSaved(time)
     setMessage((permission==="granted"?"Browser reminder":"In-app reminder")+" saved. Next session "+next.toLocaleString(undefined,{weekday:"short",hour:"numeric",minute:"2-digit"})+".")
   }catch{setMessage("Check the time and allow this browser to save site preferences.")}finally{setPending(false)}
 }
 const zone=Intl.DateTimeFormat().resolvedOptions().timeZone
 const format=(d:Date)=>d.toLocaleTimeString(undefined,{hour:"numeric",minute:"2-digit"})
 const valid=/^([01]\d|2[0-3]):[0-5]\d$/.test(time)
 const next=valid?nextTime(time,clock):null
 const urls=valid&&typeof window!=="undefined"?links(time,window.location.origin,clock):null
 return <Dialog onOpenChange={open=>{if(open){setClock(new Date());setTime(read(key)||"18:00");setMessage("")}}}><DialogTrigger type="button" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-teal-300/25 bg-teal-300/5 px-4 text-sm font-semibold text-teal-200 hover:bg-teal-300/10">
 <Bell size={16}/>{saved?"Daily at "+format(nextTime(saved)):"Study reminders"}</DialogTrigger>
 <DialogContent className="max-h-[92dvh] w-[calc(100%-1.5rem)] overflow-y-auto rounded-3xl border-slate-700 bg-[#101927] p-5 text-slate-100 sm:rounded-3xl sm:p-7">
 <DialogTitle className="flex items-center gap-3 text-xl"><AlarmClock className="text-teal-300"/>Study reminders</DialogTitle>
 <DialogDescription>Choose a daily reminder for this device. Your time follows the device’s time zone.</DialogDescription>
 <div className="rounded-2xl border border-teal-300/15 bg-teal-300/5 p-4">
 <div className="flex flex-wrap items-center justify-between gap-1 text-sm text-teal-200"><span className="flex items-center gap-2"><Globe2 size={16}/>{zone.replaceAll("_"," ")}</span><span>Now {format(clock)}</span></div>
 <label className="my-4 flex flex-wrap items-center justify-between gap-2 font-medium">Local time<input className="min-w-0 rounded-xl border border-slate-600 bg-slate-900 p-2 text-lg [color-scheme:dark]" type="time" value={time} disabled={pending} onChange={e=>{setTime(e.target.value);setMessage("")}}/></label>
 <p className="text-sm text-slate-300">{next?"Next session · "+(dayKey(next)===dayKey(clock)?"Today":"Tomorrow")+" at "+format(next):"Select a time to continue."}</p>
 </div>
 <div className="flex flex-wrap items-center gap-3">
 <button type="button" disabled={!valid||pending} onClick={enable} className="flex-1 rounded-xl bg-teal-300 px-3 py-3 font-semibold text-slate-950 disabled:opacity-50">{pending?"Saving…":saved?"Update reminder":"Enable reminder"}</button>
 {saved&&<><button type="button" className="text-sm text-teal-200 underline" onClick={()=>void notify()}>Test alert</button>
 <button type="button" disabled={pending} className="text-sm text-rose-300 underline" onClick={()=>{try{localStorage.removeItem(key);localStorage.removeItem(key+":last");setSaved("");setMessage("Reminder off. Manage imported events in your calendar.")}catch{setMessage("Could not remove the reminder. Check browser storage.")}}}>Turn off</button></>}
 </div>
 <p className="text-sm text-slate-400">Keep StudyMap open and signed in for browser alerts. Sleeping tabs may delay delivery.</p>
 <p className="text-sm text-slate-300">{notificationStateMessage(notificationState)}</p>
 {message&&<p role="status" className="text-sm text-teal-200">{message}</p>}
 <div className="space-y-3 border-t border-white/10 pt-4">
 <h3 className="font-semibold">While StudyMap is closed</h3>
 <p className="text-sm text-slate-300">Save a daily 25-minute session in your calendar. Check the alert time before saving.</p>
 {urls&&<><a href={urls.google} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-2 rounded-xl border border-slate-600 px-3 py-3 text-sm font-semibold hover:bg-slate-800"><CalendarPlus size={17}/>Add to Google Calendar</a>
 <a href={urls.file} download="studymap-daily.ics" className="flex items-center gap-2 text-sm text-teal-200 underline"><Download size={16}/>Download calendar file (.ics)</a>
 <p className="text-xs leading-relaxed text-slate-400">For Outlook or Apple Calendar, import the .ics file using your calendar’s Import option. Update or delete imported events separately.</p></>}
 </div>
 <div className="space-y-2 border-t border-white/10 pt-4">
 <h3 className="font-semibold">{installed?"Running as an app":"Install StudyMap AI"}</h3>
 {!installed&&(ready?<button className="rounded-xl border border-teal-300/40 px-4 py-2 text-teal-200" onClick={async()=>{const prompt=install;if(!prompt)return;install=undefined;setReady(false);await prompt.prompt();if((await prompt.userChoice).outcome==="accepted")setInstalled(true)}}>Install on this device</button>:<p className="text-sm text-slate-300">In Edge or Chrome, open the browser menu and choose Install app if available. On iPhone or iPad, use Safari’s Share menu and Add to Home Screen.</p>)}
 <p className="text-sm text-slate-400">Roadmaps require internet access. Download lesson PDFs before going offline.</p>
 </div></DialogContent></Dialog>
}
