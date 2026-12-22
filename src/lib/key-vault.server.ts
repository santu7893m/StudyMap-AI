import {parsePersonal,type Provider} from "./personal-ai.ts"

const encoder=new TextEncoder()
type Personal=NonNullable<ReturnType<typeof parsePersonal>>
const connections=new WeakMap<Request,Personal>()
export const requestKey=(request:Request)=>connections.get(request)
async function vault(){
 const secret=(globalThis as {__env__?:Record<string,string>}).__env__?.STUDY_CREDENTIAL_SECRET || process.env.STUDY_CREDENTIAL_SECRET
 if(!secret||!/^[a-f0-9]{64}$/.test(secret))throw Error("Missing storage configuration")
 const bytes=Uint8Array.from(secret.match(/../g)!,x=>parseInt(x,16))
 return crypto.subtle.importKey("raw",bytes,"AES-GCM",false,["encrypt","decrypt"])
}
function scope(user:string,provider:Provider){
 return encoder.encode(JSON.stringify(["studymap-v1",user,provider]))
}
export async function seal(user:string,personal:Personal){
 const iv=crypto.getRandomValues(new Uint8Array(12))
 const ciphertext=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:scope(user,personal.provider)},await vault(),encoder.encode(personal.key))
 return btoa(String.fromCharCode(...iv,...new Uint8Array(ciphertext)))
}
export async function restore(request:Request,user:string){
 const token=request.headers.get("x-study-sealed")
 if(!token)return
 try{
   const provider=request.headers.get("x-study-provider") as Provider
   if(!provider||token.length>1024)throw Error()
   const bytes=Uint8Array.from(atob(token),c=>c.charCodeAt(0))
   const raw=await crypto.subtle.decrypt({name:"AES-GCM",iv:bytes.slice(0,12),additionalData:scope(user,provider)},await vault(),bytes.slice(12))
   const p=parsePersonal(provider,new TextDecoder().decode(raw))
   if(!p)throw Error()
   connections.set(request,p)
 }catch{throw Error("Saved connection unavailable. Remove it and reconnect.")}
}

type SearchService=import("./discovery").Source
function sourceScope(user:string,source:SearchService){return encoder.encode(JSON.stringify(["search-v1",user,source]))}
export async function sealSource(user:string,source:SearchService,key:string){
 const iv=crypto.getRandomValues(new Uint8Array(12))
 const encrypted=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:sourceScope(user,source)},await vault(),encoder.encode(key))
 return btoa(String.fromCharCode(...iv,...new Uint8Array(encrypted)))
}
export async function openSource(user:string,source:SearchService,token:string){
 if(token.length>1024)throw Error("Invalid resource connection")
 const bytes=Uint8Array.from(atob(token),c=>c.charCodeAt(0))
 const raw=await crypto.subtle.decrypt({name:"AES-GCM",iv:bytes.slice(0,12),additionalData:sourceScope(user,source)},await vault(),bytes.slice(12))
 return new TextDecoder().decode(raw)
}
