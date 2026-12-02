/* KUL071 offline: app opens without signal. Data writes wait in shim.js queue. */
const V='kul071-v15',CORE=['/','/index.html','/shim.js?v=10','/baseline.json','/b1.json','/pmx-logo.png','/pmx-logo-dark.png','/manifest.webmanifest','/apple-touch-icon.png','/icon-192.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
const lp=id=>new Promise(res=>{const o=indexedDB.open('kt',1);o.onupgradeneeded=()=>o.result.createObjectStore('ph');o.onsuccess=()=>{const q=o.result.transaction('ph').objectStore('ph').get(id);q.onsuccess=()=>res(q.result?new Response(q.result.blob,{headers:{'content-type':q.result.blob.type||'image/jpeg'}}):new Response('',{status:404}));q.onerror=()=>res(new Response('',{status:404}))};o.onerror=()=>res(new Response('',{status:404}))});
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method==='GET'&&u.pathname.startsWith('/_blob/lp_')){e.respondWith(lp(u.pathname.split('/').pop()));return}if(r.method!=='GET'||u.pathname.startsWith('/api/')||u.pathname.startsWith('/.netlify/'))return;
 const local=u.origin===location.origin,page=r.mode==='navigate';
 e.respondWith((async()=>{const c=await caches.open(V);
  if(page||local){try{const n=await fetch(r);if(n.ok)c.put(page?'/index.html':r,n.clone());return n}catch(x){return (await c.match(page?'/index.html':r))||(await c.match(r,{ignoreSearch:true}))||Response.error()}}
  const hit=await c.match(r);if(hit)return hit;try{const n=await fetch(r);if(n.ok||n.type==='opaque')c.put(r,n.clone());return n}catch(x){return Response.error()}})())});
