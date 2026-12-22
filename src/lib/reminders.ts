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
export function calendar(time:string,origin:string,now=new Date()){
 const next=nextTime(time,now)
 const stamp=now.toISOString().replace(/[-:]/g,"").replace(/\.\d+Z$/,"Z")
 const start=dayKey(next).replaceAll("-","")+"T"+time.replace(":","")+"00"
 return ["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//StudyMap AI//Daily study//EN","BEGIN:VEVENT",
 "UID:daily-study-"+time.replace(":","")+"@"+new URL(origin).hostname,"DTSTAMP:"+stamp,"DTSTART:"+start,
 "DURATION:PT25M","RRULE:FREQ=DAILY","SUMMARY:StudyMap daily study","URL:"+origin+"/dashboard",
 "BEGIN:VALARM","TRIGGER:PT0M","ACTION:DISPLAY","DESCRIPTION:Time to study","END:VALARM","END:VEVENT","END:VCALENDAR",""].join("\r\n")
}
