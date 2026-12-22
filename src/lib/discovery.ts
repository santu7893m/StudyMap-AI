export type Source="youtube"|"tavily"
export const engines={youtube:{name:"YouTube Data API",url:"https://console.cloud.google.com/apis/credentials"},tavily:{name:"Tavily",url:"https://app.tavily.com/"}}
let owner:string|undefined
let snapshot=""
const listeners=new Set<()=>void>()
export function subscribeSources(listener:()=>void){listeners.add(listener);return ()=>{listeners.delete(listener)}}
const slot=(source:Source)=>"studymap:discovery:"+owner+":"+source
function read(source:Source){try{return owner?localStorage.getItem(slot(source)):null}catch{return null}}
export function getSources(){return snapshot}
function refresh(){
 snapshot=(read("youtube")?"youtube":"")+(read("tavily")?"tavily":"")
 listeners.forEach(f=>f())
}
export function selectAccount(id?:string){if(owner!==id){owner=id;refresh()}}
export function saveSource(source:Source,token?:string){
 if(!owner)throw Error()
 if(token)localStorage.setItem(slot(source),token)
 else localStorage.removeItem(slot(source))
 refresh()
}
export function sourceHeaders(){
 const headers:Record<string,string>={}
 for(const engine of ["youtube","tavily"] as const){
   const token=read(engine)
   if(token)headers["x-study-"+engine]=token
 }
 return headers
}
if(typeof window!=="undefined")window.addEventListener("storage",refresh)

