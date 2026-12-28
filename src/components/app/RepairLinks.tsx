import {useRef,useState} from "react"
import {useServerFn} from "@tanstack/react-start"
import {useQueryClient} from "@tanstack/react-query"
import {prefetchRoadmapResourcesStaged,saveRepairedLinks} from "@/lib/roadmaps.functions"
import {fillResources,topics,ready,readingUrl,isTopicSpecificResource} from "@/lib/resource-ready"
import {directVideo} from "@/lib/video-lesson"
import {sourceHeaders} from "@/lib/discovery"
import {Sources} from "./Sources"

export function RepairLinks({id,course,plan,language}:{id:string;course:string;plan:Record<string,unknown>;language:string}){
  const search=useServerFn(prefetchRoadmapResourcesStaged)
  const save=useServerFn(saveRepairedLinks)
  const qc=useQueryClient()
  const lock=useRef(false)
  const [busy,setBusy]=useState(false)
  const [status,setStatus]=useState("")
  const missing=topics(plan).filter(t=>!ready(t)).length
  if(!missing&&!busy)return null
  async function repair(){
    if(lock.current)return
    lock.current=true
    setBusy(true)
    const copy=structuredClone(plan)
    try{
      const before=topics(copy).map(t=>t.cachedResources)
      let message=""
      try{
        const coverage=await fillResources(copy,async batch=>{
          const result=await search({headers:sourceHeaders(),data:{
            plan:{phases:[{days:[{topics:batch.map(t=>({...t,title:t.title||t.topic}))}]}]},
            title:course,mode:"repair",courseContext:course,language
          }})
          return topics(result.plan)
        },(n,total)=>setStatus(n+" of "+total+" topics have topic-specific links"),course)
        if(coverage.covered<coverage.total)
          message=`${coverage.covered} of ${coverage.total} learning topics now have topic-specific links. Broader links remain labeled as overviews.`
      }catch{
        message="Some links are still missing. Check your search service and retry."
      }
      topics(copy).forEach((t,i)=>{
        const c=t.cachedResources
        const prior=before[i]
        t.cachedResources={
          youtube:directVideo(prior?.youtube?.url)&&isTopicSpecificResource(prior.youtube)
            ?null:directVideo(c?.youtube?.url,c?.youtube?.title)??null,
          docs:readingUrl(prior?.docs?.url)&&isTopicSpecificResource(prior.docs)
            ?null:readingUrl(c?.docs?.url)?c.docs:null
        }
      })
      delete copy.primaryTextbook
      await save({data:{id,plan:copy}})
      await qc.invalidateQueries({queryKey:["roadmap",id]})
      setStatus(message)
    }catch{
      setStatus("Could not confirm the new links were saved. Please retry.")
    }finally{lock.current=false;setBusy(false)}
  }
  return <section className="mb-5 rounded-2xl border border-teal-300/20 bg-teal-300/5 p-5">
    <h2 className="font-semibold">{missing} topics need topic-specific links</h2>
    <p className="my-2 text-sm text-muted-foreground">Find missing videos and readings or replace a broader course overview. This uses search quota and keeps your study plan and progress.</p>
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" disabled={busy} onClick={repair} className="rounded-xl bg-teal-300 px-4 py-2 font-semibold text-slate-950 disabled:opacity-60">{busy?"Finding links…":"Find missing links"}</button>
      <Sources/>
    </div>
    <p role="status" className="mt-2 text-sm">{status}</p>
  </section>
}
