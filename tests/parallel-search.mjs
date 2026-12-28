import assert from "node:assert/strict";
import { createServer } from "vite";
const server = await createServer({configFile:false,server:{middlewareMode:true},appType:"custom"});
const original = globalThis.fetch;
try {
  const d=await server.ssrLoadModule("/src/lib/discovery.ts");
  const storage=new Map();
  globalThis.localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
  d.selectAccount("test");
  d.saveSource("tavily","a");
  d.saveSource("google","b");
  assert.deepEqual(d.sourceHeaders(),{"x-study-tavily":"a","x-study-google":"b"});
  d.activateSource("google",false);
  assert.deepEqual(d.sourceHeaders(),{"x-study-tavily":"a"});
  const {liveSearch}=await server.ssrLoadModule("/src/lib/resources.server.ts");
  Object.assign(process.env,{GOOGLE_SEARCH_API_KEY:"mock",GOOGLE_SEARCH_CX:"test",TAVILY_API_KEY:"mock",SERPER_API_KEY:"mock"});
  delete process.env.FIRECRAWL_API_KEY;
  delete process.env.EXA_API_KEY;
  const gate=Promise.withResolvers();
  let calls=0;
  globalThis.fetch=async (url,opts)=>{
    calls++;
    await gate.promise;
    if(url.includes("googleapis")){
      assert.equal(opts.headers["X-Goog-Api-Key"],"mock");
      assert.equal(new URL(url).searchParams.get("cx"),"test");
      return Response.json({items:["a","b"].map(link=>({link,title:link}))});
    }
    if(url.includes("tavily"))return Response.json({results:["c","a"].map(url=>({url,title:url}))});
    return Response.json({}, {status:429});
  };
  const result=liveSearch("math");
  gate.resolve();
  assert.equal(calls,3);
  assert.deepEqual((await result).map(r=>r.url),["a","c","b"]);
  console.log("Parallel search, partial failure, deduplication and provider toggles passed");
} finally {
  globalThis.fetch=original;
  await server.close();
}
