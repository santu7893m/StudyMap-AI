import {useState,useSyncExternalStore} from "react"
import {useServerFn} from "@tanstack/react-start"
import {engines,subscribeSources,getSources,saveSource,type Source} from "@/lib/discovery"
import {connectSource} from "@/lib/reading.functions"
import {Dialog,DialogContent,DialogTitle,DialogTrigger,DialogDescription} from "@/components/ui/dialog"
export function Sources(){
 const [source,select]=useState<Source>("youtube")
 const state=useSyncExternalStore(subscribeSources,getSources,()=>"")
 const [message,setMessage]=useState("")
 const [busy,setBusy]=useState(false)
 const test=useServerFn(connectSource)
 const provider=engines[source]
 return <Dialog><DialogTrigger className="rounded-lg border border-teal-300/30 px-3 py-2 text-sm text-teal-200" type="button">Resource settings</DialogTrigger>
 <DialogContent className="max-h-[90dvh] overflow-auto bg-slate-950">
 <DialogTitle>Find lessons across courses</DialogTitle>
 <DialogDescription>Use YouTube Data API for videos or Tavily for videos and articles. If both are connected, YouTube gets the first video search. Wikipedia and curated lessons work without a search key.</DialogDescription>
 <form className="space-y-4" onSubmit={async e=>{
   e.preventDefault()
   const field=e.currentTarget.elements.namedItem("sourceKey") as HTMLInputElement
   setBusy(true);setMessage("")
   try{
     const result=await test({data:{source},headers:{"x-study-key":field.value.trim()}})
     if(result.token){saveSource(source,result.token);field.value="";setMessage("Connected. Lessons will update automatically.")}
     else setMessage(result.error||"Check your key.")
   }catch{setMessage("Could not save. Check your sign-in and browser storage.")}
   finally{setBusy(false)}
 }}>
 <select aria-label="Search service" disabled={busy} className="w-full rounded-xl bg-slate-800 p-3" value={source} onChange={e=>{select(e.target.value as Source);setMessage("")}}>
 {Object.entries(engines).map(([id,p])=><option key={id} value={id}>{p.name}{state.includes(id)?" · Connected":""}</option>)}</select>
 <a className="block text-teal-300 underline" href={provider.url} target="_blank" rel="noreferrer">Get a {provider.name} key</a>
 {source==="youtube"&&<p className="text-sm">Enable YouTube Data API v3 for your Google project first.</p>}
 <label className="block text-sm">Search API key<input name="sourceKey" key={source} type="password" required autoComplete="off" className="mt-2 w-full rounded-xl border border-slate-600 bg-slate-900 p-3"/></label>
 <p className="text-sm text-slate-300">Testing and finding resources use your provider quota. Course and topic names are sent for search as you scroll. Your encrypted key is saved for this account on this browser.</p>
 <button disabled={busy} className="w-full rounded-xl bg-teal-300 p-3 font-semibold text-slate-950">{busy?"Checking…":"Test and save"}</button>
 {state.includes(source)&&<button type="button" disabled={busy} className="text-rose-300 underline" onClick={()=>{saveSource(source);setMessage("Removed")}}>Remove {provider.name} key</button>}
 <p role="status">{message}</p>
 </form></DialogContent></Dialog>
}
