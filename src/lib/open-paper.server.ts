import {matchesTopic} from "./curriculum"

// Search open-access works only. Only expose direct publisher or repository links.
export async function openPaper(course:string,focus:string){
  const params=new URLSearchParams({
    search:focus+" "+course.replace(/\s*\(.*\)$/,""),
    filter:"is_oa:true","per-page":"6",select:"title,best_oa_location"
  })
  const response=await fetch("https://api.openalex.org/works?"+params,{
    redirect:"error",signal:AbortSignal.timeout(4500)
  })
  if(!response.ok)return null
  const data=await response.json() as {results?:Array<{title:string;best_oa_location?:{landing_page_url?:string;pdf_url?:string}}>}
  for(const work of data.results??[]){
    if(!work.title||!matchesTopic(focus,work.title))continue
    const url=work.best_oa_location?.landing_page_url||work.best_oa_location?.pdf_url
    if(url?.startsWith("https://"))return {title:work.title,url}
  }
  return null
}
