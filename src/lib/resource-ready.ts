import {directVideo} from "./video-lesson.ts"
import {isPaidOrUpsellHost,isSearchResultUrl} from "./url-validation.ts"

type Row=Record<string,any>
export function topics(plan:Row):Row[]{
  return [...(plan.phases??[]).flatMap((p:Row)=>(p.days??[]).flatMap((d:Row)=>d.topics??[])),...(plan.highPriorityTopics??[])]
}
function coverageTopics(plan:Row){
  const lessons=(plan.phases??[]).flatMap((phase:Row)=>(phase.days??[])
   .filter((day:Row)=>!["Applied practice","Weekly assessment"].includes(day.label))
   .flatMap((day:Row)=>day.topics??[]))
  return [...lessons,...(plan.highPriorityTopics??[])]
}
function isOverview(resource?:Row){
  return resource?.coverage==="overview"||/^course overview\s*·/i.test(String(resource?.title??""))
}
export function isTopicSpecificResource(resource?:Row){
  return !isOverview(resource)
}
export function readingUrl(raw?:string){
  if(!raw)return
  try{
    const u=new URL(raw)
     if(u.protocol==="https:"&&!u.username&&!u.password&&u.pathname.length>1&&!isPaidOrUpsellHost(raw)&&
        !/youtube|youtu\.be/i.test(u.hostname)&&!isSearchResultUrl(u.href))return u.href
  }catch{}
}
export function ready(row:Row){
  const c=row.cachedResources
   return !!(directVideo(c?.youtube?.url)&&isTopicSpecificResource(c?.youtube)&&readingUrl(c?.docs?.url)&&isTopicSpecificResource(c?.docs))
}
function hasLinks(row:Row){
  const c=row.cachedResources
  return !!(directVideo(c?.youtube?.url)&&readingUrl(c?.docs?.url))
}
export function ensureReady(plan:Row){
  const all=topics(plan)
  if(!all.length||!all.every(hasLinks))throw Error("Every topic needs a direct YouTube video and reading before saving.")
}
export async function fillResources(plan:Row, fetchBatch:(batch:Row[])=>Promise<Row[]>, progress:(n:number,total:number)=>void, course="",checkpoint?:()=>Promise<void>){
  const all=topics(plan)
  const coverage=coverageTopics(plan)
  const coverageSet=new Set(coverage)
  const groups=new Map<string,Row[]>()
  for(const t of all.filter(t=>!ready(t))){
    const key=JSON.stringify([t.title||t.topic,t.lookup,t.cachedResources])
    if(!groups.has(key))groups.set(key,[])
    groups.get(key)!.push(t)
  }
  const clusters=[...groups.values()]
  const missing=clusters.map(group=>group[0])
  let done=coverage.filter(ready).length
  progress(done,coverage.length)
  for(let i=0;i<missing.length;i+=4){
    const batch=missing.slice(i,i+4)
    const result=await fetchBatch(batch)
    batch.forEach((t,j)=>{
      for(const target of clusters[i+j]){
        if(result[j]?.cachedResources)target.cachedResources=result[j].cachedResources
        if(coverageSet.has(target)&&ready(target))done++
      }
    })
    progress(done,coverage.length)
    await checkpoint?.()
  }
  // Practice and assessment days revisit the unit's concepts.
  for(const phase of plan.phases??[]){
    const unit=topics({phases:[phase]})
    const lesson=unit.find(ready)
    if(!lesson)continue
    for(const day of phase.days??[]){
      if(!["Applied practice","Weekly assessment"].includes(day.label))continue
      for(const t of day.topics??[]){
        if(ready(t))continue
        t.cachedResources={
          youtube:t.cachedResources?.youtube??lesson.cachedResources.youtube,
          docs:t.cachedResources?.docs??lesson.cachedResources.docs,
          prefetched:true,reviewOf:lesson.title
        }
      }
    }
  }
  // One shared overview search per course. Never present an overview as an exact match.
  if(course && all.some(t=>!ready(t))){
    const title=course.replace(/\s*\((beginner|intermediate|advanced)\)$/i,"").trim()
    const overview=(await fetchBatch([{title,overview:true}]))[0]?.cachedResources
    for(const t of all.filter(t=>!ready(t))){
      const c=t.cachedResources??={}
      for(const kind of ["youtube","docs"]){
        if((kind==="youtube"?directVideo(c[kind]?.url):readingUrl(c[kind]?.url))||!overview?.[kind])continue
        c[kind]={...overview[kind],title:"Course overview · "+overview[kind].title,coverage:"overview"}
      }
      if(coverageSet.has(t)&&ready(t)){c.prefetched=true;done++}
    }
    progress(done,coverage.length)
  }
  const pending=all.filter(t=>!ready(t))
  const withoutLinks=pending.filter(t=>!hasLinks(t))
  if(withoutLinks.length){
    const item=withoutLinks[0]
    const need=[!directVideo(item.cachedResources?.youtube?.url)&&"video",!readingUrl(item.cachedResources?.docs?.url)&&"reading"].filter(Boolean).join(" and ")
    throw Error(`${done} of ${coverage.length} learning topics have topic-specific links. Missing ${need} for “${item.title||item.topic}”. Connect YouTube or a web search service below and retry. Your plan and found links are kept in this tab.`)
  }
  ensureReady(plan)
  return {covered:done,total:coverage.length}
}
