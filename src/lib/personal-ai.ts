import {selectAccount} from "./discovery.ts"
export const providers = {
 cerebras: {label:"Cerebras",url:"https://cloud.cerebras.ai/",model:"gpt-oss-120b"},
 nvidia: {recommended:true,label:"NVIDIA",url:"https://build.nvidia.com/meta/llama-3_3-70b-instruct",model:"meta/llama-3.3-70b-instruct"},
 groq: {label:"Groq", url:"https://console.groq.com/keys",model:"openai/gpt-oss-120b"},
 gemini: {label:"Google Gemini",url:"https://aistudio.google.com/apikey",model:"gemini-3.1-flash-lite"},
 openrouter: {label:"OpenRouter",url:"https://openrouter.ai/settings/keys",model:"openrouter/free"},
 mistral: {label:"Mistral",url:"https://console.mistral.ai/api-keys",model:"mistral-small-latest"}
} as const
export type Provider = keyof typeof providers
export function parsePersonal(provider:string|null,key:string|null){
 if(!provider&&!key)return null
 if(!provider||!Object.hasOwn(providers,provider)||!key||!/^[A-Za-z0-9._~-]{12,512}$/.test(key))throw Error("Invalid AI connection")
 return {provider:provider as Provider,key}
}
export function connectionHeaders(provider:Provider,key:string){
 return {"x-study-provider":provider,"x-study-key":key}
}
type Connection={provider:Provider,token:string}
let active:Connection|null=null
let owner:string|undefined
const listeners=new Set<()=>void>()
export function subscribe(fn:()=>void){listeners.add(fn);return ()=>{listeners.delete(fn)}}
const notify=()=>listeners.forEach(fn=>fn())
const storageName=()=>"studymap:ai:v1:"+owner
function load(){
 if(!owner)return null
 try{
   const value=JSON.parse(localStorage.getItem(storageName())||"null")
   if(value&&Object.hasOwn(providers,value.provider)&&typeof value.token==="string"&&/^[A-Za-z0-9+/=]{40,1024}$/.test(value.token))return value as Connection
 }catch{}
 return null
}
export function setOwner(id?:string){
 if(id===owner)return
 owner=id;selectAccount(id);active=load();notify()
}
export function connect(value:Connection|null,remember=false){
 if(!owner)throw Error("Sign in again")
 if(value&&remember)localStorage.setItem(storageName(),JSON.stringify(value))
 else if(!value||load())localStorage.removeItem(storageName())
 active=value;notify()
}
export function currentProvider(){return active?.provider}
export function isSaved(){return !!active&&load()?.token===active.token}
export function aiHeaders():Record<string,string>{return active?{"x-study-provider":active.provider,"x-study-sealed":active.token}:{}}
if(typeof window!=="undefined"&&window.addEventListener)window.addEventListener("storage",event=>{
 if(event.key===storageName()||event.key===null){active=load();notify()}
})
