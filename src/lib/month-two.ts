export const languages = ["English","Hindi","Hinglish","Telugu","Tamil"] as const
export type Language = typeof languages[number]
export const drills: Record<Language, [string,string,string]> = {
 English:["Try a self-check","Close self-check","Explain your next topic from memory. Give one example and one common mistake. Check your notes and schedule a review for anything you missed."],
 Hindi:["खुद को परखें","अभ्यास बंद करें","बिना देखे अगला विषय समझाएँ। एक उदाहरण और एक आम गलती बताएँ। अपने नोट्स से मिलाएँ और जो छूट गया उसे दोहराएँ।"],
 Hinglish:["Khud ko test karo","Practice band karo","Bina notes dekhe agla topic samjhao. Ek example aur ek common mistake batao. Notes se check karo aur jo chhoot gaya use revise karo."],
 Telugu:["మీరే పరీక్షించుకోండి","అభ్యాసం ముగించండి","నోట్స్ చూడకుండా తర్వాతి అంశాన్ని వివరించండి. ఒక ఉదాహరణ, తరచూ చేసే ఒక తప్పు చెప్పండి. నోట్స్‌తో పోల్చి మరిచిన వాటిని మళ్లీ చదవండి."],
 Tamil:["சுய மதிப்பீடு","பயிற்சியை முடி","குறிப்புகளைப் பார்க்காமல் அடுத்த தலைப்பை விளக்குங்கள். ஓர் உதாரணமும் ஒரு பொதுவான தவறும் சொல்லுங்கள். குறிப்புகளுடன் ஒப்பிட்டு விடுபட்டவற்றை மீண்டும் படியுங்கள்."]
}

export function retention(plans:{id:string,created_at:string}[],sessions:{started_at:string,duration_seconds:number,roadmap_id:string|null}[],now:Date,day=(value:string|Date)=>new Date(value).toISOString().slice(0,10)){
 const today=day(now)
 const start=new Date(Date.parse(today)-29*86400000).toISOString().slice(0,10)
 const recent=plans.filter(p=>day(p.created_at)>=start && Date.parse(p.created_at)<=+now)
 const days=new Set<string>(),started=new Set<string>()
 const ids=new Set(recent.map(p=>p.id))
 for(const s of sessions){
   const date=day(s.started_at)
   if(date<start||date>today||Date.parse(s.started_at)>+now||!(s.duration_seconds>0))continue
   days.add(date)
   if(s.roadmap_id&&ids.has(s.roadmap_id))started.add(s.roadmap_id)
 }
 return {created:recent.length,started:started.size,returns:Math.max(0,days.size-1)}
}

export function timeSplit(minutes:number){
 const recall=Math.floor(minutes*.2),practice=Math.floor(minutes*.5)
 return {recall,practice,correct:minutes-recall-practice}
}
