/* VOLLIX 3.1: offline application shell only. Match data remains in localStorage. */
const VERSION = '3.1';
const SCOPE = self.registration.scope;
const CACHE_PREFIX = 'vollix-shell-' + SCOPE + '-';
const CACHE = CACHE_PREFIX + VERSION;
const INDEX = new URL('index.html', SCOPE).href;
const SHELL = ['index.html','manifest.webmanifest','icon-192.png','icon-512.png','apple-touch-icon.png'].map(path=>new URL(path,SCOPE).href);
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    // Cache only app assets; bypass the HTTP cache when updating.
    await cache.addAll(SHELL.map(url=>new Request(url,{cache:'reload'})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const keys=await caches.keys();
    await Promise.all(keys.filter(k=>k.startsWith(CACHE_PREFIX)&&k!==CACHE).map(k=>caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  const req=event.request,url=new URL(req.url);
  if(req.method!=='GET'||!req.url.startsWith(SCOPE))return;
  const root=new URL(SCOPE);
  const appNavigation=req.mode==='navigate'&&(url.pathname===root.pathname||url.pathname===new URL(INDEX).pathname);
  if(appNavigation){
    // Network-first: publish a newer index without forcing reload during a match.
    event.respondWith((async()=>{
      const cache=await caches.open(CACHE);
      const abort=new AbortController();
      const timer=setTimeout(()=>abort.abort(),5000);
      try{
        const response=await fetch(req,{cache:'no-cache',signal:abort.signal});
        if(response.ok&&(response.headers.get('content-type')||'').includes('text/html')){
          try{await cache.put(INDEX,response.clone())}catch(e){/* cache may be full */}
          return response;
        }
        return (await cache.match(INDEX))||response;
      }catch(e){
        return (await cache.match(INDEX))||new Response('VOLLIXを最初にオンラインで開いてください。',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
      }finally{clearTimeout(timer)}
    })());
    return;
  }
  if(SHELL.includes(url.href)){
    event.respondWith((async()=>{
      const cache=await caches.open(CACHE);
      return (await cache.match(req))||fetch(req);
    })());
  }
});
