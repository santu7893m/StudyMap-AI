import {StudyMath} from "./StudyMath"
import {useSaveReview} from "./Reviews"
import {useState} from "react"
import {useServerFn} from "@tanstack/react-start"
import {useQuery} from "@tanstack/react-query"
import {aiHeaders,currentProvider} from "@/lib/personal-ai"
import {topicQuiz} from "@/lib/reading.functions"
export function TopicQuiz({course,topic,roadmapId,topicId}:{course:string;topic:string;roadmapId?:string|null;topicId:string}){
 const save=useSaveReview()
 const [open,toggle]=useState(false)
 const [answer,choose]=useState<number>()
 const run=useServerFn(topicQuiz)
 const quiz=useQuery({queryKey:["topic-test",roadmapId,topicId,course,topic,currentProvider()],enabled:open,staleTime:Infinity,retry:false,queryFn:()=>run({headers:aiHeaders(),data:{course:course.slice(0,150),topic:topic.slice(0,250)}})})
 const q=quiz.data
 return <div className="mt-2">
 <button type="button" aria-expanded={open} onClick={()=>toggle(!open)} className="text-sm font-medium text-teal-200 underline underline-offset-4">{open?"Close quiz":"Quick quiz"}</button>
 {open&&<div className="mt-2 space-y-2 rounded-xl border border-white/10 p-4">
 {quiz.isFetching?<p role="status">Preparing question…</p>:q?<><p><StudyMath text={q.question}/></p>
 {q.choices.map((choice,i)=><button key={i} disabled={answer!==undefined} onClick={()=>{if(answer!==undefined)return;choose(i);if(roadmapId)save.mutate({topic:{roadmap_id:roadmapId,topic_id:topicId,topic_title:topic},rating:i===q.correct?"good":"miss"})}} type="button" className={"block w-full rounded-lg border p-2 text-left "+(answer===undefined?"hover:border-teal-300":i===q.correct?"border-teal-300":i===answer?"border-rose-300":"")}><StudyMath text={choice}/></button>)}
 {answer!==undefined&&<p role="status">{answer===q.correct?"Correct. ":<StudyMath text={"Answer: "+q.choices[q.correct]}/>}<StudyMath text={q.explanation}/></p>}</>:<p>Self-check · Explain {topic} in your own words. Give an example and a counterexample, then check both against your reading. Connect AI for a graded question.</p>}
 <button type="button" disabled={quiz.isFetching||save.isPending} onClick={()=>{choose(undefined);void quiz.refetch()}} className="text-teal-200 underline">{q?"New question":"Retry"}</button>
 </div>}
 </div>
}
