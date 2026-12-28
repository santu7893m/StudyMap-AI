import {useState,useSyncExternalStore} from "react"
import {ApiKey} from "@/components/app/ApiKey"
import {Sources} from "@/components/app/Sources"
import {subscribe,currentProvider} from "@/lib/personal-ai"
import {getSources,subscribeSources,enabled,webSource} from "@/lib/discovery"
import {Dialog,DialogContent,DialogTitle,DialogDescription} from "@/components/ui/dialog"
import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

const setupKey="studymap:setup-session"
if(typeof window!=="undefined")supabase.auth.onAuthStateChange(event=>{
 if(event==="SIGNED_OUT")try{sessionStorage.removeItem(setupKey)}catch{}
})
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    // Read the persisted session from localStorage (instant) instead of
    // getUser() which does a network round-trip on every page load. This is
    // only a client-side redirect guard — every server function independently
    // validates the token via the requireSupabaseAuth middleware.
    const { data, error } = await supabase.auth.getSession();
    if (error || !data.session?.user) throw redirect({ to: "/auth" });
    return { user: data.session.user };
  },
  component: Account,
});
function Account(){
 const {user}=Route.useRouteContext()
 return <><Setup key={user.id}/><Outlet/></>
}
function Setup(){
 const provider=useSyncExternalStore(subscribe,currentProvider,()=>undefined)
 const sources=useSyncExternalStore(subscribeSources,getSources,()=>"")
 const id=Route.useRouteContext().user.id
 const [open,setOpen]=useState(()=>{
   try{if(sessionStorage.getItem(setupKey)===id)return false}catch{}
   return !currentProvider()||!webSource(getSources())||!enabled(getSources(),"youtube")
 })
 function toggle(value:boolean){
   if(!value)try{sessionStorage.setItem(setupKey,id)}catch{}
   setOpen(value)
 }
 return <Dialog open={open} onOpenChange={toggle}><DialogContent className="max-h-[90dvh] overflow-auto bg-slate-950">
 <DialogTitle>Set up your study tools</DialogTitle>
 <DialogDescription>Connect one AI provider to create plans. Search keys are optional. You can open saved plans without adding a key.</DialogDescription>
 <section className="space-y-2 rounded-xl border p-4"><h3 className="font-semibold">1 · AI for planning and tutoring</h3><ApiKey/></section>
 <section className="space-y-2 rounded-xl border p-4"><h3 className="font-semibold">2 · Lesson resources</h3>
 <p className="text-sm text-slate-300">Web search {webSource(sources)?"✓ connected":"· optional"} · YouTube {enabled(sources,"youtube")?"✓ connected":"· optional"}</p>
 <p className="text-sm text-slate-300">Google Custom Search needs both an API key and a Search Engine ID (cx).</p><Sources/></section>
 <button className="rounded-xl bg-teal-300 p-3 font-semibold text-slate-950" onClick={()=>toggle(false)}>{provider?"Continue":"Set up later"}</button></DialogContent></Dialog>
}
