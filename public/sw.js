// Network-only for authenticated content. No account data enters Cache Storage.
self.addEventListener("install",event=>event.waitUntil(self.skipWaiting()))
self.addEventListener("activate",event=>event.waitUntil(self.clients.claim()))
self.addEventListener("fetch",event=>{
 const req=event.request
 if(req.method!=="GET"||req.mode!=="navigate"||req.destination!=="document"||new URL(req.url).origin!==self.location.origin)return
 event.respondWith(fetch(req).catch(()=>new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline · StudyMap</title><style>body{font:1.1rem system-ui;background:#0b1323;color:#def;display:grid;place-items:center;min-height:90vh;padding:1rem}main{max-width:26rem}a{display:inline-block;padding:.7rem 1rem;background:#5eead4;border-radius:1rem;color:#041920;text-decoration:none;font-weight:700}</style><main><strong>StudyMap AI</strong><h1>You’re offline</h1><p>Reconnect to open your roadmap and save progress. You can still study from any PDFs you downloaded.</p><a href="/dashboard">Try again</a></main></html>`,{status:503,headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store"}})))
})
self.addEventListener("notificationclick",event=>{
 event.notification.close()
 event.waitUntil((async()=>{
   const windows=await self.clients.matchAll({type:"window",includeUncontrolled:true})
   const dashboard=windows.find(w=>new URL(w.url).pathname==="/dashboard")
   if(dashboard)return dashboard.focus()
   return self.clients.openWindow("/dashboard")
 })())
})
