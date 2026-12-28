import katex from "katex"
import "katex/dist/katex.min.css"
import {mathText} from "@/lib/paper-blocks"

export function StudyMath({text}:{text:string}){
 const normalized=mathText(text).replace(/\\\(([\s\S]*?)\\\)|\\\[([\s\S]*?)\\\]/g,(_,a,b)=>"$"+(a??b)+"$")
 return <span className="inline-block align-middle min-w-0 max-w-full overflow-x-auto">{normalized.split(/(\$\$[\s\S]*?\$\$|\$[^$\n]+\$)/).map((s,i)=>{
   if(!(i%2))return s
   const displayMode=s.startsWith("$$"), n=displayMode?2:1
   try{return <span key={i} dangerouslySetInnerHTML={{__html:katex.renderToString(s.slice(n,-n),{displayMode,trust:false,maxExpand:300,maxSize:10,throwOnError:true})}}/>}
   catch{return s.slice(n,-n)}
 })}</span>
}
