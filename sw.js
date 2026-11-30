/* KUL071 offline: app opens without signal. Data writes wait in shim.js queue. */
const V='kul071-v1',CORE=['/','/index.html','/shim.js?v=5','/baseline.json','/b1.json','/pmx-logo.png','/pmx-logo-dark.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.pathname.startsWith('/api/')||u.pathname.startsWith('/.netlify/'))return;
 const local=u.origin===location.origin,page=r.mode==='navigate';
 e.respondWith((async()=>{const c=await caches.open(V);
  if(page||local){try{const n=await fetch(r);if(n.ok)c.put(page?'/index.html':r,n.clone());return n}catch(x){return (await c.match(page?'/index.html':r))||(await c.match(r,{ignoreSearch:true}))||Response.error()}}
  const hit=await c.match(r);if(hit)return hit;try{const n=await fetch(r);if(n.ok||n.type==='opaque')c.put(r,n.clone());return n}catch(x){return Response.error()}})())});
