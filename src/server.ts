import {calendarResponse} from "./lib/reminders"
import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!body.includes('"unhandled":true') || !body.includes('"message":"HTTPError"')) {
    return response;
  }

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    try {
      if(request.method==="GET"&&new URL(request.url).pathname==="/api/study-calendar")return calendarResponse(new URL(request.url))
      // Check the fixed Groq endpoint without sending credentials or learner data.
      if(request.method==="GET" && new URL(request.url).pathname==="/api/ai-health"){
        const {seal}=await import("./lib/key-vault.server")
        const storage=await seal("health",{provider:"groq",key:"health-check-only"}).then(()=>true,()=>false)
        const controller=new AbortController()
        const timeout=setTimeout(()=>controller.abort(),8000)
        try{
          const result=await fetch("https://api.groq.com/openai/v1/models",{signal:controller.signal,redirect:"manual"})
          return Response.json({storage,groq:result.status},{headers:{"cache-control":"no-store"}})
        }catch(error){
          return Response.json({storage,groq:controller.signal.aborted?"timeout":error instanceof TypeError?"network":"unavailable"})
        }finally{clearTimeout(timeout)}
      }
      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      const result=await normalizeCatastrophicSsrResponse(response)
      const headers=new Headers(result.headers)
      headers.set("X-Content-Type-Options","nosniff")
      headers.set("Referrer-Policy","strict-origin-when-cross-origin")
      headers.set("Permissions-Policy","camera=(), microphone=(), geolocation=()")
      const path=new URL(request.url).pathname
      if(!["/","/privacy","/terms","/robots.txt","/sitemap.xml"].includes(path)){
        headers.set("X-Robots-Tag","noindex, nofollow")
        headers.set("Cache-Control","private, no-store")
      }
      return new Response(result.body,{status:result.status,statusText:result.statusText,headers})
    } catch (error) {
      console.error(error);
      return new Response(renderErrorPage(), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }
  },
};
