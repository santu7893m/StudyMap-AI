import {useState,useEffect} from "react"
import {useRouteContext} from "@tanstack/react-router"
import {useServerFn} from "@tanstack/react-start"
import {useQuery} from "@tanstack/react-query"
import {checkResource,findVideo} from "@/lib/reading.functions"
import {sourceHeaders,getSources} from "@/lib/discovery"
import {accept,canonical,difficulty,type Level,type Resource} from "@/lib/quality"
import {directVideo} from "@/lib/video-lesson"

const claimed=new Map<string,Map<string,string>>()
const read=(key:string)=>{try{return localStorage.getItem(key)}catch{return null}}
const save=(key:string,value:string)=>{try{localStorage.setItem(key,value)}catch{}}
function stored(key:string,video:boolean):Resource|undefined{
 try{
   const data=JSON.parse(read(key)||"null")
   if(data&&typeof data.title==="string"&&typeof data.url==="string"&&canonical(data.url)&&(!video||directVideo(data.url)))return data
 }catch{}
}
export function useQuality(roadmap:string,topicId:string,course:string,topic:string,level:Level,visible:boolean,kind:"video"|"article",original?:Resource){
 const uid=useRouteContext({from:"/_authenticated"}).user.id
 const video=kind==="video"
 const id=uid+":"+roadmap+":"+kind
 const slot="pick:"+id+":"+topicId+":"+topic
 const library="library:"+uid+":"+kind+":"+level+":"+course.toLowerCase()+":"+topic.trim().toLowerCase()
 const [choice,pick]=useState<Resource>()
 const [busy,loading]=useState(false)
 const [message,tell]=useState("")
 const [rating,rate]=useState(0)
 const [duplicate,flag]=useState(false)
 const [past,setPast]=useState<string[]>([])
 const check=useServerFn(checkResource)
 const search=useServerFn(findVideo)
 useEffect(()=>{if(visible)pick(stored(slot,video)||(!original?stored(library,video):undefined))},[slot,visible,library])
 const item=choice||original
 const url=item?.url||""
 const vote="rating:"+uid+":"+canonical(url)
 const status=useQuery({queryKey:["availability",url],queryFn:()=>check({data:{url}}),enabled:!!url&&visible,staleTime:3600000,retry:false})
 useEffect(()=>{
   if(!url||!visible)return
   const registry=claimed.get(id)??new Map<string,string>()
   claimed.set(id,registry)
   const key=canonical(url)
   const taken=registry.has(key)&&registry.get(key)!==topicId
   if(!taken)registry.set(key,topicId)
   flag(taken)
   rate(Number(read(vote))||0)
   return ()=>{if(registry.get(key)===topicId)registry.delete(key);if(!registry.size)claimed.delete(id)}
 },[url,id,topicId,visible])
 useEffect(()=>{
   if(item&&status.data==="available"&&rating>=0&&!duplicate&&visible&&(!original||choice||video)&&!item.url.includes("?token=")){
     save(library,JSON.stringify({url:item.url,title:item.title}))
   }
 },[url,status.data,library,rating,visible,duplicate])
 async function replace(){
   if(busy)return
   const avoid=Array.from(new Set([url,...past,...Array.from(claimed.get(id)?.keys()??[])])).filter(Boolean).slice(0,80)
   loading(true);tell("")
   try{
     const result=await search({headers:sourceHeaders(),data:{course:course.slice(0,150),topic:topic.slice(0,250),video,site:!video,level,avoid}})
     const next=video?result.clip:result.article
     if(!next||!accept(next,avoid)){tell(getSources()?"No other match. Check search settings or retry later.":"Connect a search service in Resource settings for alternatives.");return}
     const verified=await check({data:{url:next.url}})
     if(verified==="broken"){tell("Alternative was unavailable. Kept the original.");return}
     setPast([url,...past].slice(0,15));save(slot,JSON.stringify(next));pick(next)
   }catch{tell("Search failed. Check your search connection.")}
   finally{loading(false)}
 }
 const broken=status.data==="broken"
 const label=video?"video":"reading"
 const d=difficulty(item?.title||"")
 const tools=item&&visible?<div className="mt-2 text-xs text-slate-400">
   <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
    <span className={broken?"text-rose-300":duplicate?"text-amber-200":""}>{broken?"Link unavailable":duplicate?"Used in another lesson":status.data==="available"?"Link checked":status.isFetching?"Checking link…":"Unverified"}{d!=="any"?" · "+d:""}</span>
    <button type="button" disabled={busy} className="text-sm text-teal-200 underline" onClick={replace}>{busy?"Finding…":"Replace "+label}</button>
    {([1,-1] as const).map(n=><button type="button" key={n} aria-label={(n>0?"Helpful ":"Unhelpful ")+label+" for "+topic} aria-pressed={rating===n} className="rounded-md border px-2 py-1 aria-pressed:border-teal-300 aria-pressed:text-teal-200" onClick={()=>{
      const next=rating===n?0:n
      rate(next);save(vote,String(next))
      if(next<0)save(library,"")
    }}>{n>0?"Helpful":"Poor fit"}</button>)}
   </div>
   {message&&<p role="status" className="mt-1">{message}</p>}
 </div>:null
 return {item,broken,tools}
}
