// Only the subject goes to Wikipedia. Never include a learner's goal or syllabus.
export async function subjectSections(subject:string){
 const params=new URLSearchParams({action:"parse",page:subject,redirects:"1",prop:"sections",format:"json",formatversion:"2"})
 const res=await fetch("https://en.wikipedia.org/w/api.php?"+params,{
   headers:{"User-Agent":"StudyMapAI/1.0 (https://github.com/santu7893m/StudyMap-AI)"},
   signal:AbortSignal.timeout(4500),redirect:"manual"
 })
 if(!res.ok)return []
 const data=await res.json() as {parse?:{sections?:{line:string;level:string}[]}}
 const sections=data.parse?.sections??[]
 const headings=sections.filter((s,i)=>Number(s.level)===3||(Number(s.level)===2&&Number(sections[i+1]?.level)!==3)).map(s=>s.line.replace(/<[^>]*>/g,"").replaceAll("&amp;","and").trim())
 return [...new Set(headings.filter(s=>s.length>3&&s.length<90&&!/see also|references|notes|citations|further reading|external links|bibliography|sources|disambiguation|may refer to|^other|^history$|^etymology$/i.test(s)))].slice(0,24)
}
