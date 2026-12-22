import {safeFetch} from "./ssrf-guard"
import {directVideo} from "./video-lesson"
import {availability} from "./quality"
export async function verify(url:string){
 const clip=directVideo(url)
 try{
   const target=clip?"https://www.youtube.com/oembed?format=json&url="+encodeURIComponent(clip.url):url
   const {response}=await safeFetch(target,{method:clip?"GET":"HEAD",signal:AbortSignal.timeout(6000)})
   if(clip&&response.ok){
     const meta=await response.json() as {title?:string}
     if(!meta.title)return "unknown"
   }
   return availability(response.status)
 }catch{return "unknown"}
}
