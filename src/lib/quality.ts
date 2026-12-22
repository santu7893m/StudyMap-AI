export type Level="beginner"|"intermediate"|"advanced"|"any"
export type Resource={title:string;url:string}
export function difficulty(title:string){
 if(/advanced|graduate seminar|expert|masterclass|in.depth/i.test(title))return "advanced"
 if(/beginners?|introduct|fundamentals|basics|101\b|getting started/i.test(title))return "beginner"
 if(/intermediate|applied|practical/i.test(title))return "intermediate"
 return "any"
}
export function rank<T>(items:T[],title:(item:T)=>string,level:Level){
 const score=(v:T)=>{const d=difficulty(title(v));return level==="any"?0:d===level?2:d==="any"?1:0}
 return [...items].sort((a,b)=>score(b)-score(a))
}
export function canonical(url:string){
 try{
 const u=new URL(url)
 if(u.protocol!=="https:"||u.username||u.password||u.port)return ""
 u.hash=""
 for(const k of [...u.searchParams.keys()])if(/^utm_|^fbclid$|^gclid$/i.test(k))u.searchParams.delete(k)
 return u.href.replace(/\/$/,"")
 }catch{return ""}
}
export function accept(item:Resource,avoid:string[]){
 const key=canonical(item.url)
 return !!key&&!avoid.some(url=>canonical(url)===key)
}
export function availability(status:number){
 return status===404||status===410?"broken":status>=200&&status<300?"available":"unknown"
}
