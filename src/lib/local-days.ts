export function localDays(zone?:string|null){
 let fmt: Intl.DateTimeFormat
 try{fmt=new Intl.DateTimeFormat("en-CA",{timeZone:zone||"UTC",year:"numeric",month:"2-digit",day:"2-digit"})}
 catch{fmt=new Intl.DateTimeFormat("en-CA",{timeZone:"UTC",year:"numeric",month:"2-digit",day:"2-digit"})}
 return (value:Date|string)=>{
  const parts=fmt.formatToParts(new Date(value))
  return ["year","month","day"].map(k=>parts.find(p=>p.type===k)?.value).join("-")
 }
}
export function shift(day:string,n:number){return new Date(Date.parse(day+"T12:00:00Z")+n*86400000).toISOString().slice(0,10)}
export function sessionLabel(title:string,phase:string){
 const parts=title.split(" · ")
 if(parts.length>=3&&phase.toLowerCase().includes(parts[1].toLowerCase()))return {name:parts[1],task:parts.slice(2).join(" · ")}
 return {name:title,task:""}
}
