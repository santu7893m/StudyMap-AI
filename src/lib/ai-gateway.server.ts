import {seal,requestKey,restore} from "./key-vault.server"
import {getRequest} from "@tanstack/react-start/server"
import {parsePersonal,providers} from "./personal-ai"
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { generateText } from "ai";

/**
 * Multi-provider, multi-key AI rotation.
 *
 * - Each provider is OpenAI-compatible.
 * - Each provider env var can hold MULTIPLE keys, comma-separated:
 *     GEMINI_API_KEY="key1,key2,key3"
 * - On 429 / quota / 5xx errors, we automatically fall through to the
 *   next key, then the next provider. Only fails if EVERYTHING is exhausted.
 *
 * To add a free Google account, just append its key to GEMINI_API_KEY:
 *     existing_key,new_key
 * To add a new provider entirely, set its env var (OPENAI_API_KEY,
 * GROQ_API_KEY, OPENROUTER_API_KEY, MISTRAL_API_KEY, CEREBRAS_API_KEY).
 */

type ProviderConfig = {
  name: string;
  envVars: string[];
  baseURL: string;
  model: string;
  /** Some providers want "Authorization: Bearer", default is that. */
};

// Order = preference. Gemini first because the user has Gemini keys.
// Default order. Override at runtime with env vars:
//   AI_PROVIDER_ORDER="groq,gemini,mistral"   (which providers + order)
//   AI_MODEL_OVERRIDES="gemini=gemini-2.0-flash-exp;groq=llama-3.1-8b-instant"
const DEFAULT_PROVIDERS: ProviderConfig[] = [
  {
    name: "openai",
    envVars: ["OPENAI_API_KEY", "OPEN_AI_API_KEY"],
    baseURL: "https://api.openai.com/v1",
    model: "gpt-4o-mini",
  },
  {
    name: "gemini",
    envVars: ["GEMINI_API_KEY"],
    baseURL: "https://generativelanguage.googleapis.com/v1beta/openai",
    model: "gemini-2.5-flash",
  },
  {
    name: "groq",
    envVars: ["GROQ_API_KEY"],
    baseURL: "https://api.groq.com/openai/v1",
    model: "llama-3.3-70b-versatile",
  },
  {
    name: "openrouter",
    envVars: ["OPENROUTER_API_KEY"],
    baseURL: "https://openrouter.ai/api/v1",
    model: "meta-llama/llama-3.3-70b-instruct:free",
  },
  {
    name: "mistral",
    envVars: ["MISTRAL_API_KEY"],
    baseURL: "https://api.mistral.ai/v1",
    model: "mistral-small-latest",
  },
  {
    name: "nvidia",
    envVars: ["NVIDIA_API_KEY","NVIDIA_NIM_API_KEY"],
    baseURL: "https://integrate.api.nvidia.com/v1",
    model: providers.nvidia.model,
  },
  {
    name: "cerebras",
    envVars: ["CEREBRAS_API_KEY"],
    baseURL: "https://api.cerebras.ai/v1",
    model: providers.cerebras.model,
  },
];

function getOrderedProviders(): ProviderConfig[] {
  const orderRaw = process.env.AI_PROVIDER_ORDER?.trim();
  const overridesRaw = process.env.AI_MODEL_OVERRIDES?.trim();

  const overrides: Record<string, string> = {};
  if (overridesRaw) {
    for (const pair of overridesRaw.split(";")) {
      const [k, v] = pair.split("=").map((s) => s?.trim());
      if (k && v) overrides[k.toLowerCase()] = v;
    }
  }

  const byName = new Map(DEFAULT_PROVIDERS.map((p) => [p.name, p]));
  let ordered: ProviderConfig[];
  if (orderRaw) {
    const names = orderRaw
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    ordered = names.map((n) => byName.get(n)).filter((p): p is ProviderConfig => !!p);
  } else {
    ordered = [...DEFAULT_PROVIDERS];
  }

  const orderedNames = new Set(ordered.map((p) => p.name));
  for (const provider of DEFAULT_PROVIDERS) {
    const hasConfiguredKey = provider.envVars.some((envVar) => process.env[envVar]?.trim());
    if (hasConfiguredKey && !orderedNames.has(provider.name)) {
      ordered.push(provider);
      orderedNames.add(provider.name);
    }
  }

  return ordered.map((p) => ({ ...p, model: overrides[p.name] ?? p.model }));
}

type Attempt = { provider: string; baseURL: string; model: string; apiKey: string };

export function requireRoadmapKey(){
 if(!requestKey(getRequest()))throw new Error("Connect and test your personal AI key before generating a roadmap.")
}
export class PersonalProviderError extends Error {}
function personalAttempt(test=false):Attempt|null{
 const headers=getRequest().headers
 const personal=test?parsePersonal(headers.get("x-study-provider"),headers.get("x-study-key")):requestKey(getRequest())
 if(!personal)return null
 const {provider,key}=personal
 const endpoint=DEFAULT_PROVIDERS.find(p=>p.name===provider)!
 const selected=!test&&headers.get("x-study-model")
 if(selected&&!/^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,159}$/.test(selected))throw new PersonalProviderError("Invalid model selection.")
 return {provider,apiKey:key,baseURL:endpoint.baseURL,model:selected||providers[provider].model}
}
export async function probePersonal(user:string):Promise<{ok:boolean,message:string,token?:string}>{
 const p=personalAttempt(true)
 if(!p)return {ok:false,message:"Enter a key."}
 const groq=p.provider==="groq"
 const controller=new AbortController()
 const timer=setTimeout(()=>controller.abort(),20000)
 try{
   const result=await fetch(p.baseURL+(groq?"/models":"/chat/completions"),{
     method:groq?"GET":"POST",redirect:"manual",signal:controller.signal,
     headers:{"Content-Type":"application/json",Authorization:"Bearer "+p.apiKey},
     ...(groq?{}:{body:JSON.stringify({model:p.model,messages:[{role:"user",content:"Reply with OK"}],max_tokens:512,stream:false,...(p.provider==="nvidia"?{chat_template_kwargs:{enable_thinking:false}}:{})})})
   })
   if(!result.ok){
     console.warn("[AI connection]",p.provider,result.status)
     if(result.status===410)return {ok:false,message:"The provider has retired this model endpoint. This does not mean your key is invalid. Update StudyMap and reconnect, or choose another provider."}
     if(p.provider==="nvidia"&&[401,403].includes(result.status))return {ok:false,message:"NVIDIA denied inference access. Check that your key is active and has Public API Endpoints permission in NVIDIA. If it does, contact NVIDIA support to check your account access."}
     return {ok:false,message:result.status===429?"Rate limit reached. Try later or choose another provider.":[401,403].includes(result.status)?"Key rejected. Check the provider and key permissions.":result.status===402?"No quota available. Try another provider.":"Provider returned HTTP "+result.status+". Retry or choose another provider."}
   }
   const data=await result.json().catch(()=>null) as {data?:{id:string}[],choices?:{message?:{content?:string}}[]}|null
   if(!data)return {ok:false,message:"The provider returned an unreadable response. Retry or switch provider."}
   if(groq?!data.data?.some(m=>m.id===p.model):!data.choices?.[0]?.message?.content?.trim())return {ok:false,message:"The selected model is unavailable for this account. Try another provider."}
   try{
     const token=await seal(user,{provider:p.provider as keyof typeof providers,key:p.apiKey})
     return {ok:true,message:"",token}
   }catch{return {ok:false,message:"Secure storage is unavailable. Your key was not saved."}}
 }catch{
   console.warn("[AI connection]",p.provider,controller.signal.aborted?"timeout":"network")
   return {ok:false,message:controller.signal.aborted?"The provider timed out. Please retry.":"The site could not connect to "+p.provider+". Retry or select another provider."}
 }finally{clearTimeout(timer)}
}
function getAttempts(): Attempt[] {
  const personal=personalAttempt()
  if(personal)return [personal]
  const attempts: Attempt[] = [];
  for (const p of getOrderedProviders()) {
    for (const envVar of p.envVars) {
      const raw = process.env[envVar];
      if (!raw) continue;
      const keys = raw
        .split(",")
        .map((k) => k.trim())
        .filter(Boolean);
      for (const apiKey of keys) {
        attempts.push({ provider: p.name, baseURL: p.baseURL, model: p.model, apiKey });
      }
    }
  }

  return attempts;
}

export function atlasConfigured(){return Boolean(process.env.LOVABLE_API_KEY?.trim() || getAttempts().length)}
function isRetriableError(err: unknown): boolean {
  const msg = String((err as Error)?.message ?? err ?? "").toLowerCase();
  // Try the next key/provider on rate limits, quota issues, auth issues
  // (revoked/expired key), and transient server errors.
  if (msg.includes("429")) return true;
  if (msg.includes("rate limit")) return true;
  if (msg.includes("quota")) return true;
  if (msg.includes("exceeded")) return true;
  if (msg.includes("resource_exhausted")) return true;
  if (msg.includes("too many requests")) return true;
  if (msg.includes("503") || msg.includes("502") || msg.includes("500")) return true;
  if (msg.includes("overloaded")) return true;
  if (msg.includes("unavailable")) return true;
  // Bad/expired key — skip to next key
  if (msg.includes("401") || msg.includes("403")) return true;
  if (msg.includes("invalid api key") || msg.includes("api key not valid")) return true;
  return false;
}

export type GenerateArgs = {
  roadmap?: boolean;
  deadline?: AbortSignal;
  question?: string;
  account?: string;
  language?: string;
  prompt?: string;
  system?: string;
  messages?: Array<{ role: "user" | "assistant" | "system"; content: string }>;
};

/**
 * Run generateText across all configured providers/keys with automatic
 * fallback on rate limits and transient failures.
 */
export async function generateTextWithFallback(args: GenerateArgs): Promise<{
  text: string;
  used: { provider: string; model: string };
  usage: { inputTokens?: number; outputTokens?: number };
}> {
  const attempts = getAttempts();
  if (attempts.length === 0) {
    throw new Error(
      "Atlas is currently unavailable.",
    );
  }

  const errors: string[] = [];

  for (let i = 0; i < attempts.length; i++) {
    const attempt = attempts[i];
    try {
      const provider = createOpenAICompatible({
        name: attempt.provider, fetch:(input,init)=>{
          // Keep short study responses out of the model's reasoning token budget.
          if(attempt.provider==="nvidia"&&attempt.model===providers.nvidia.model&&typeof init?.body==="string"){
            const body=JSON.parse(init.body)
            init={...init,body:JSON.stringify({...(args.roadmap?{max_tokens:8192}:{}),...body,chat_template_kwargs:{enable_thinking:false}})}
          }
          return fetch(input,{...init,redirect:"manual"})
        },
        baseURL: attempt.baseURL,
        headers: { Authorization: `Bearer ${attempt.apiKey}` },
      });

      const model = provider(attempt.model);
      const { text, usage } = args.messages
        ? await generateText({
            model,
            ...(args.system ? { system: args.system } : {}),
            messages: args.messages,
          })
        : await generateText({
            model,
            ...(args.system ? { system: args.system } : {}),
            ...(args.deadline?{abortSignal:args.deadline,maxRetries:0}:{}),
            prompt: args.prompt ?? "",
          });

      console.log(
        `[ai] ✓ ${attempt.provider} (${attempt.model}) [attempt ${i + 1}/${attempts.length}]`,
      );

      return {
        text,
        used: { provider: attempt.provider, model: attempt.model },
        usage: {
          inputTokens: usage?.inputTokens,
          outputTokens: usage?.outputTokens,
        },
      };
    } catch (err) {
      const retriable = isRetriableError(err);
      console.warn(
        `[ai] ✗ ${attempt.provider} (${attempt.model}) [attempt ${i + 1}/${attempts.length}] — ${retriable ? "rotating" : "non-retriable"}`,
      );
      if(personalAttempt()){
        const status=(err as {statusCode?:number})?.statusCode
        if(status===410)throw new PersonalProviderError("Your selected model has been retired. Open model settings and choose Provider default or another available model; your saved study content is unchanged.")
        throw new PersonalProviderError(status===429||status===402
          ?"Your provider quota or rate limit was reached. Wait and retry or go back to change providers."
          :status===401||status===403
          ?"Your provider rejected the key. Go back and reconnect your AI provider."
          :"Your AI provider could not complete the request. Retry or go back to change providers.")
      }
      errors.push(attempt.provider);
      if (retriable && i < attempts.length - 1) {
        const delay=Math.min(4000,250 * 2 ** i + Math.random() * 250)
        await new Promise(resolve=>setTimeout(resolve,delay))
      }
      continue;
    }
  }

  throw new Error(
    `All ${attempts.length} AI provider attempts failed. Last errors: ${errors.slice(-3).join(" | ")}`,
  );
}

/**
 * Atlas chat — optimized for SPEED.
 *
 * Order:
 *   1. Lovable AI Gateway → google/gemini-3-flash-preview (fastest, no key needed)
 *   2. Groq llama-3.3-70b-versatile (if GROQ_API_KEY set, ultra-low latency)
 *   3. generateTextWithFallback (full provider rotation safety net)
 *
 * Each attempt is wrapped in a 12s AbortController timeout so the worker
 * never hangs — if a provider doesn't reply in time we rotate to the next.
 */
async function callOpenAICompatibleChat(opts: {
  baseURL: string;
  apiKey: string;
  authHeaderName?: "Authorization" | "Lovable-API-Key";
  model: string;
  system?: string;
  messages?: Array<{ role: string; content: string }>;
  prompt?: string;
  timeoutMs: number;
}): Promise<string> {
  const messages: Array<{ role: string; content: string }> = [];
  if (opts.system) messages.push({ role: "system", content: opts.system });
  if (opts.messages) messages.push(...opts.messages);
  else if (opts.prompt) messages.push({ role: "user", content: opts.prompt });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs);
  try {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (opts.authHeaderName === "Lovable-API-Key") {
      headers["Lovable-API-Key"] = opts.apiKey;
    } else {
      headers["Authorization"] = `Bearer ${opts.apiKey}`;
    }
    const res = await fetch(`${opts.baseURL}/chat/completions`, {
      method: "POST",
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        model: opts.model,
        messages,
        temperature: 0.7,
        max_tokens: 1024,
        stream: false,
      }),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`${res.status}: ${errText.slice(0, 300)}`);
    }
    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string | null } }>;
    };
    const text = json.choices?.[0]?.message?.content?.trim() ?? "";
    if (!text) throw new Error("empty content");
    return text;
  } finally {
    clearTimeout(timer);
  }
}

export async function generateAtlasReply(args: GenerateArgs): Promise<{
  text: string;
  used: { provider: string; model: string };
}> {
  const primary=personalAttempt()
  const question=args.question
  if(primary&&question&&question.length<=180&&(primary.provider==="nvidia"||primary.provider==="gemini")){
    const other=primary.provider==="gemini"?"nvidia":"gemini"
    const token=getRequest().headers.get("x-study-partner")
    const controller=new AbortController()
    const timer=setTimeout(()=>controller.abort(),20000)
    const answer=async(p:Attempt)=>{
      const response=await fetch(p.baseURL+"/chat/completions",{
        method:"POST",redirect:"manual",signal:controller.signal,
        headers:{"Content-Type":"application/json",Authorization:"Bearer "+p.apiKey},
        body:JSON.stringify({model:p.model,max_tokens:900,stream:false,
          ...(p.provider==="nvidia"&&p.model===providers.nvidia.model?{chat_template_kwargs:{enable_thinking:false}}:{}),
          messages:[{role:"system",content:"You are Atlas. Answer in under 140 words in "+(args.language||"English")+". Use $...$ KaTeX for math. No HTML. "+(p.provider===other?"Answer with a short worked example and a check for common mistakes.":"Lead with the direct answer and reasoning.")},
          {role:"user",content:question}]})
      })
      if(!response.ok)throw Error("Provider unavailable")
      const data=await response.json() as {choices?:{message?:{content?:string},finish_reason?:string}[]}
      const choice=data.choices?.[0],text=choice?.message?.content?.trim()
      if(!text||choice?.finish_reason==="length"||text.includes("<<<UPDATED_PLAN>>>"))throw Error("Incomplete answer")
      return {text,used:{provider:p.provider,model:p.model}}
    }
    try{
      const first=answer(primary)
      if(!token||!args.account)return await first
      const account=args.account
      const second=(async()=>{
        const request=new Request("https://localhost/",{headers:{"x-study-provider":other,"x-study-sealed":token}})
        await restore(request,account)
        const key=requestKey(request)
        if(!key)throw Error("Missing partner")
        return answer({provider:other,apiKey:key.key,model:providers[other].model,baseURL:DEFAULT_PROVIDERS.find(p=>p.name===other)!.baseURL})
      })()
      const winner=await Promise.any([first,second])
      const companion=await Promise.race([(winner.used.provider===other?first:second).catch(()=>null),new Promise<null>(resolve=>setTimeout(()=>resolve(null),1200))])
      if(!companion||companion.text===winner.text)return winner
      const [main,example]=winner.used.provider===other?[companion,winner]:[winner,companion]
      return {...main,text:main.text+"\n\n**Worked example**\n\n"+example.text}
    }finally{clearTimeout(timer);controller.abort()}
  }
  if(primary)return generateTextWithFallback(args);
  const TIMEOUT_MS = 12000;

  // 1. Lovable AI Gateway (Gemini 3 Flash) — fastest path, no user key needed
  const lovableKey = process.env.LOVABLE_API_KEY?.trim();
  if (lovableKey) {
    const model = "google/gemini-3-flash-preview";
    try {
      const text = await callOpenAICompatibleChat({
        baseURL: "https://ai.gateway.lovable.dev/v1",
        apiKey: lovableKey,
        authHeaderName: "Lovable-API-Key",
        model,
        system: args.system,
        messages: args.messages,
        prompt: args.prompt,
        timeoutMs: TIMEOUT_MS,
      });
      console.log(`[ai] ✓ lovable-ai (${model})`);
      return { text, used: { provider: "lovable-ai", model } };
    } catch (err) {
      console.warn(
        `[ai] ✗ lovable-ai (${model}) failed, falling back`,
      );
    }
  }

  // 2. Groq (if configured) — extremely low latency
  const groqRaw = process.env.GROQ_API_KEY?.trim();
  if (groqRaw) {
    const model = "llama-3.3-70b-versatile";
    const keys = groqRaw
      .split(",")
      .map((k) => k.trim())
      .filter(Boolean);
    for (const apiKey of keys) {
      try {
        const text = await callOpenAICompatibleChat({
          baseURL: "https://api.groq.com/openai/v1",
          apiKey,
          model,
          system: args.system,
          messages: args.messages,
          prompt: args.prompt,
          timeoutMs: TIMEOUT_MS,
        });
        console.log(`[ai] ✓ groq (${model})`);
        return { text, used: { provider: "groq", model } };
      } catch (err) {
        console.warn(`[ai] ✗ groq (${model}) failed`);
      }
    }
  }

  // 3. Safety net — full provider rotation (Gemini direct / OpenAI / etc.)
  return generateTextWithFallback(args);
}

export async function modelCatalog():Promise<string[]>{
 const p=personalAttempt()
 if(!p)return []
 const res=await fetch(p.baseURL+"/models",{headers:{Authorization:"Bearer "+p.apiKey},signal:AbortSignal.timeout(8000),redirect:"error"})
 if(!res.ok)return []
 const rows=(await res.json() as {data?:{id:string}[]}).data
 return Array.isArray(rows)?rows.map(r=>r.id).filter(id=>typeof id==="string"&&/^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,159}$/.test(id)).sort():[]
}
