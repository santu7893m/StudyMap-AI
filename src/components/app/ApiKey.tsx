import {ModelPicker} from "./ModelPicker"
import {Sources} from "./Sources"
import {useEffect,useState,useRef,useSyncExternalStore} from "react"
import {KeyRound} from "lucide-react"
import {useQueryClient} from "@tanstack/react-query"
import {useServerFn} from "@tanstack/react-start"
import {Dialog,DialogContent,DialogDescription,DialogTitle,DialogTrigger} from "@/components/ui/dialog"
import {testConnection} from "@/lib/roadmaps.functions"
import {supabase} from "@/integrations/supabase/client"
import {partnerProvider,setPartner,subscribe,isSaved,connect,connectionHeaders,currentProvider,parsePersonal,providers,type Provider} from "@/lib/personal-ai"

export function ApiKey({onChange,compact=false}:{onChange?:()=>void;compact?:boolean}){
 const active=useSyncExternalStore(subscribe,currentProvider,()=>undefined)
 const partner=useSyncExternalStore(subscribe,partnerProvider,()=>undefined)
 const [pair,setPair]=useState(false)
 const [remember,setRemember]=useState(true)
 const [provider,setProvider]=useState<Provider>(active??"nvidia")
 const [open,setOpen]=useState(false)
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState("")
 const attempt=useRef(0)
 const verify=useServerFn(testConnection)
 const qc=useQueryClient()
 useEffect(()=>{void qc.invalidateQueries({queryKey:["atlas-status"]})},[active,qc])
 useEffect(()=>{
   const {data}=supabase.auth.onAuthStateChange(event=>{
     if(event==="SIGNED_OUT"){attempt.current++;setOpen(false)}
   })
   return ()=>{attempt.current++;data.subscription.unsubscribe()}
 },[])
 function update(value:Parameters<typeof connect>[0]){
   try{connect(value,remember)}catch{setError("Browser storage unavailable. Turn off Remember or enable site storage.");return}setOpen(false);onChange?.()
   qc.invalidateQueries({queryKey:["atlas-status"]})
 }
 const info=providers[provider]
 return <><Dialog open={open} onOpenChange={next=>{if(busy)return;setPair(false);setProvider(active??"nvidia");setOpen(next);attempt.current++;setBusy(false);setError("")}}>
 <DialogTrigger type="button" className="inline-flex items-center gap-2 rounded-xl border border-teal-300/25 bg-teal-300/5 px-3 py-2 text-sm font-medium text-teal-200 hover:bg-teal-300/10">
 <KeyRound size={16}/>{active?providers[active].label+" connected":"Connect AI"}</DialogTrigger>
 <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-2xl bg-[#101927] text-slate-100">
 <DialogTitle>Connect your API key</DialogTitle>
 <DialogDescription>Use your own provider for Atlas, quizzes, topic notes and new roadmaps. Your current plan stays intact.</DialogDescription>
 {partner&&<button disabled={busy} className="text-left text-teal-200" onClick={()=>setPartner()}>Remove optional connection · {providers[partner].label}</button>}
 {active&&<ModelPicker provider={active}/>}
 {active&&<button type="button" disabled={busy} className="text-left text-rose-300 underline" onClick={()=>update(null)}>Disconnect {providers[active].label}{isSaved()?" and remove saved key":""}</button>}
 <form className="space-y-4" onSubmit={async e=>{
   e.preventDefault()
   const field=e.currentTarget.elements.namedItem("credential") as HTMLInputElement
   const key=field.value.trim()
   
   const id=++attempt.current
   setBusy(true);setError("")
   try{
     parsePersonal(provider,key)
     const result=await verify({headers:connectionHeaders(provider,key)})
     if(id!==attempt.current)return
     if(result.ok&&result.token){
       if(pair){setPartner({provider,token:result.token});setOpen(false)}
       else update({provider,token:result.token})
     }
     else setError(result.message)
   }catch{if(id===attempt.current)setError("Check the key format and make sure you are signed in.")}
   finally{if(id===attempt.current)setBusy(false)}
 }}>
 <label className="block text-sm">Provider<select value={provider} disabled={busy} onChange={e=>{setPair(false);setProvider(e.target.value as Provider);setError("")}} className="mt-2 w-full rounded-xl border border-slate-600 bg-slate-900 p-3">{Object.entries(providers).map(([id,p])=><option key={id} value={id}>{p.label}{('recommended' in p && p.recommended)?' (Recommended)':''}</option>)}</select></label>
 <a className="inline-block text-sm text-teal-200 underline" target="_blank" rel="noreferrer" href={info.url}>Get a {info.label} API key</a>
 <label className="block text-sm">API key<input key={provider} name="credential" type="password" autoComplete="off" spellCheck={false} required minLength={12} maxLength={512} disabled={busy} placeholder="Paste your key here" className="mt-2 w-full rounded-xl border border-slate-600 bg-slate-900 p-3"/></label>
 {active&&[active,provider].sort().join(",")==="gemini,nvidia"&&<label className="block text-sm"><input type="checkbox" disabled={busy} checked={pair} onChange={e=>setPair(e.target.checked)}/> Keep {providers[active].label} and add {info.label} for short questions. Both receive the current question and use their own quotas. {isSaved()?"Both keys are saved encrypted on this browser.":"Both connections last for this tab."}</label>}
 {!pair&&<label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={remember} disabled={busy} onChange={e=>setRemember(e.target.checked)}/>Remember on this browser</label>}
 <p className="text-sm leading-relaxed text-slate-300">{pair?"":remember?"An encrypted copy stays in this browser for your account across sign-ins. Disconnect to remove it. Use only on a trusted device.":"This tab only. Reloading or signing out removes access."} StudyMap sends your key and relevant study content through its server to {info.label}. {provider==="groq"?"The test checks model access without generating text.":"The test uses one short prompt."} Provider quotas and charges may apply.</p>
 {error&&<p role="alert" className="text-sm text-rose-300">{error}</p>}
 <button className="w-full rounded-xl bg-teal-300 p-3 font-semibold text-slate-950 disabled:opacity-60" disabled={busy}>{busy?"Testing…":pair?"Test and pair":"Test and connect"}</button>
 </form>
 </DialogContent></Dialog>{!compact&&<Sources/>}</>
}

export function RoadmapConnection(){
 const active=useSyncExternalStore(subscribe,currentProvider,()=>undefined)
 return <section className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-teal-300/30 bg-teal-300/5 p-5">
 <div className="min-w-0 flex-1 basis-56"><h3 className="font-semibold">Personal AI key required</h3>
 <p className="mt-1 text-sm leading-6 text-slate-300">{active?"Your roadmap will use "+providers[active].label+". If generation fails, you can retry or switch providers.":"Connect and test your key to enable generation. Search keys are optional."}</p></div>
 <ApiKey compact/>
 </section>
}
