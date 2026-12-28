import assert from "node:assert/strict"
import fs from "node:fs"
import ts from "typescript"
import * as personal from "../src/lib/personal-ai.ts"
import * as vault from "../src/lib/key-vault.server.ts"
import {randomBytes} from "node:crypto"
process.env.STUDY_CREDENTIAL_SECRET=randomBytes(32).toString("hex")
const saved=new Map()
globalThis.localStorage={getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k)}
let req=new Request("https://example.org")
const {connect,currentProvider,aiHeaders,parsePersonal,providers}=personal
globalThis.window={}
const sample="synthetic-fixture-only"
assert.throws(()=>parsePersonal("constructor",sample))
assert.throws(()=>parsePersonal("gemini",sample+"\nabc"))
assert.equal(parsePersonal(null,null),null)
const source=fs.readFileSync("src/lib/ai-gateway.server.ts","utf8")
const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText
const gateway={}
let status=200,host,model,usageReported=false
const imports={"./key-vault.server":vault,"./personal-ai":personal,"@tanstack/react-start/server":{getRequest:()=>req},"@ai-sdk/openai-compatible":{createOpenAICompatible:opts=>name=>({name,opts})},ai:{generateText:async({model})=>{
 if(status!==200)throw Object.assign(new Error(sample),{statusCode:status})
 return {text:model.name,...(usageReported?{usage:{inputTokens:10,outputTokens:20}}:{})}
}}}
new Function("exports","require","fetch","process",compiled)(gateway,id=>imports[id],async(url,opts)=>{
 assert.equal(opts.redirect,"manual")
 assert.equal(opts.headers.Authorization,"Bearer "+sample)
 host=new URL(url).host
 model=opts.method==="GET"?providers.groq.model:JSON.parse(opts.body).model
 if(host==="integrate.api.nvidia.com"){
   assert.equal(model,"nvidia/nemotron-3.5-lightning-30b-a3b")
   assert.equal(JSON.parse(opts.body).chat_template_kwargs.enable_thinking,false)
 }
 return Response.json(status===200?{data:[{id:model}],choices:[{message:{content:"OK"}}]}:{error:sample},{status})
},{env:{}})
assert.equal(gateway.atlasConfigured(),false)
assert.throws(()=>gateway.requireRoadmapKey(),/personal AI key/)
for(const provider of Object.keys(providers)){
 personal.setOwner("alice")
 const probe=new Request("https://example.org",{headers:personal.connectionHeaders(provider,sample)})
 req=probe
 status=200
 const result=await gateway.probePersonal("alice")
 assert.equal(result.ok,true)
 connect({provider,token:result.token},true)
 assert.ok(!JSON.stringify([...saved]).includes(sample))
 personal.setOwner(undefined)
 assert.deepEqual(aiHeaders(),{})
 personal.setOwner("bob")
 assert.deepEqual(aiHeaders(),{})
 personal.setOwner("alice")
 assert.equal(currentProvider(),provider)
 req=new Request("https://example.org",{headers:aiHeaders()})
 await assert.rejects(vault.restore(req,"bob"))
 await assert.rejects(vault.restore(new Request("https://example.org",{headers:{...aiHeaders(),"x-study-provider":provider==="groq"?"gemini":"groq"}}),"alice"))
 await vault.restore(req,"alice")
 gateway.requireRoadmapKey()
 for(const code of [401,403,429,500]){
   status=code
   await assert.rejects(gateway.generateTextWithFallback({prompt:"plan"}),e=>e instanceof gateway.PersonalProviderError&&!e.message.includes(sample)&&e.message.includes(code===429?"quota":code===500?"complete":"rejected"))
 }
 status=200
 assert.equal(gateway.atlasConfigured(),true)
 const generated=await gateway.generateTextWithFallback({prompt:"document"})
 assert.equal(generated.used.provider,provider)
 assert.deepEqual(generated.usage,{inputTokens:undefined,outputTokens:undefined})
 usageReported=true
 assert.deepEqual(
   (await gateway.generateTextWithFallback({prompt:"document"})).usage,
   {inputTokens:10,outputTokens:20},
 )
 usageReported=false
 assert.equal(model,providers[provider].model)
 assert.equal(host,({cerebras:"api.cerebras.ai",nvidia:'integrate.api.nvidia.com',gemini:"generativelanguage.googleapis.com",groq:"api.groq.com",mistral:"api.mistral.ai",openrouter:"openrouter.ai"})[provider])
 assert.equal((await gateway.generateAtlasReply({prompt:"hello"})).text,model)
 req=probe
 for(status of [302,401,403,410,429,500]){
   const response=await gateway.probePersonal("alice")
   assert.equal(response.ok,false)
   assert.ok(!response.message.includes(sample))
   assert.equal(response.token,undefined)
   if(status===410)assert.match(response.message,/retired.*does not mean your key is invalid/)
   if(provider==="nvidia"&&[401,403].includes(status))assert.match(response.message,/Public API Endpoints/)
 }
 connect(null)
 assert.equal(saved.size,0)
 assert.deepEqual(aiHeaders(),{})
 assert.equal(gateway.atlasConfigured(),false)
}
status=200
const primary=await vault.seal("alice",{provider:"nvidia",key:sample})
const partner=await vault.seal("alice",{provider:"gemini",key:sample})
connect({provider:"nvidia",token:primary},true)
personal.setPartner({provider:"gemini",token:partner})
assert.ok(!personal.tutorHeaders("why?","quiz")["x-study-partner"])
req=new Request("https://example.org",{headers:personal.tutorHeaders("Why?","default")})
await vault.restore(req,"alice")
const paired={}
const hosts=[]
new Function("exports","require","fetch","process",compiled)(paired,id=>imports[id],async(url,opts)=>{
 const body=JSON.parse(opts.body)
 assert.equal(body.messages.length,2)
 assert.equal(body.messages[1].content,"Why?")
 assert.ok(!opts.body.includes("private history"))
 hosts.push(new URL(url).host)
 return Response.json({choices:[{message:{content:body.model}}]})
},{env:{}})
const response=await paired.generateAtlasReply({question:"Why?",account:"alice",messages:[{role:"user",content:"private history"}]})
assert.deepEqual(hosts.sort(),["generativelanguage.googleapis.com","integrate.api.nvidia.com"])
assert.ok(response.text.includes(providers.gemini.model)&&response.text.includes(providers.nvidia.model))
assert.match(response.text,/Worked example/)
assert.doesNotMatch(response.text,/Answer by|Example ·/)
personal.setPartner()
assert.equal(personal.partnerProvider(),undefined)
console.log("Provider isolation, errors and disconnection passed")
