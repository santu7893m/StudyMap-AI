import {dayKey} from "./review.ts"
export function nextTime(time:string,now=new Date()){
 if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))throw Error("Select a valid time")
 const next=new Date(now)
 const [h,m]=time.split(":").map(Number)
 next.setHours(h,m,0,0)
 if(+next<=+now)next.setDate(next.getDate()+1)
 return next
}
export function due(time:string,last:string,now=new Date()){
 if(!time||last===dayKey(now))return false
 const delta=now.getHours()*60+now.getMinutes()-Number(time.slice(0,2))*60-Number(time.slice(3))
 return delta>=0&&delta<15
}
export function calendar(time:string,origin:string,now=new Date(),startDay?:string){
 const next=nextTime(time,now)
 const stamp=now.toISOString().replace(/[-:]/g,"").replace(/\.\d+Z$/,"Z")
 const start=(startDay||dayKey(next)).replaceAll("-","")+"T"+time.replace(":","")+"00"
 return ["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//StudyMap AI//Daily study//EN","BEGIN:VEVENT",
 "UID:daily-study-"+time.replace(":","")+"@"+new URL(origin).hostname,"DTSTAMP:"+stamp,"DTSTART:"+start,
 "DURATION:PT25M","RRULE:FREQ=DAILY","SUMMARY:StudyMap daily study","URL:"+origin+"/dashboard",
 "BEGIN:VALARM","TRIGGER:PT0M","ACTION:DISPLAY","DESCRIPTION:Time to study","END:VALARM","END:VEVENT","END:VCALENDAR",""].join("\r\n")
}

export function links(time:string,origin:string,now=new Date()){
 const start=nextTime(time,now)
 const end=new Date(+start+25*60000)
 const stamp=(d:Date)=>dayKey(d).replaceAll("-","")+"T"+String(d.getHours()).padStart(2,"0")+String(d.getMinutes()).padStart(2,"0")+"00"
 const params=new URLSearchParams({action:"TEMPLATE",text:"StudyMap daily study",dates:stamp(start)+"/"+stamp(end),ctz:Intl.DateTimeFormat().resolvedOptions().timeZone,recur:"RRULE:FREQ=DAILY",details:origin+"/dashboard"})
 return {google:"https://calendar.google.com/calendar/render?"+params,file:"/api/study-calendar?"+new URLSearchParams({time,start:dayKey(start)})}
}
export function calendarResponse(url:URL){
 const start=url.searchParams.get("start")||"",time=url.searchParams.get("time")||""
 if(!/^\d{4}-\d{2}-\d{2}$/.test(start)||!Number.isFinite(Date.parse(start))||new Date(start).toISOString().slice(0,10)!==start||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))return new Response("Invalid calendar time",{status:400})
 return new Response(calendar(time,url.origin,new Date(),start),{headers:{"Content-Type":"text/calendar; charset=utf-8","Content-Disposition":'attachment; filename="studymap-daily.ics"',"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex"}})
}
