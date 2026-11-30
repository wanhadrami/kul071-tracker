/* Standalone shim: replaces Claude artifact services with Netlify functions */
(()=>{
const LS={get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}}};
let name=LS.get('kt_name'),pin=LS.get('kt_pin'),role=LS.get('kt_role');
const H=()=>({'x-pin':pin||'','x-edit':window.__EDIT||'','x-user':encodeURIComponent(name||'')});
async function api(url,opt={}){const r=await fetch(url,{...opt,headers:{...(opt.headers||{}),...H()}});if(r.status===401){LS.set('kt_pin','');location.reload();throw{code:'revoked'}}if(r.status===403)throw{code:'invalid_argument',message:'Not allowed'};if(!r.ok)throw{code:'unavailable',message:await r.text()};return r}
async function gate(){if(name&&(pin!==null))return;
 let open=false,openRole='';try{const r=await fetch('/api/whoami',{headers:{'x-pin':''}});if(r.ok){open=true;openRole=(await r.json()).role}}catch(e){}
 if(open){name=name||'Site team';pin='';LS.set('kt_name',name);LS.set('kt_pin','');return}
 return new Promise(res=>{const d=document.createElement('div');d.style.cssText='position:fixed;inset:0;z-index:9999;background:linear-gradient(160deg,#18489c,#0f2a5c);display:grid;place-items:center;font:15px "Plus Jakarta Sans",Inter,system-ui,sans-serif;color:#fff;padding:24px';
 const inp='height:50px;border-radius:14px;border:0;padding:0 14px;font-size:16px';
 d.innerHTML='<form style="width:100%;max-width:340px;display:grid;gap:12px"><h2 style="margin:0;font-size:26px">KUL071 Site Tracker</h2><p style="margin:0;opacity:.8">'+(open?'Enter your name to start.':'Enter your PIN.')+'</p>'+(open?'<input name="n" placeholder="Your name" required style="'+inp+'">':'')+''+(open?(openRole==='admin'?'':'<input name="p" type="password" autocomplete="current-password" placeholder="Planner password (optional)" style="'+inp+'">'):'<input name="p" type="password" inputmode="numeric" placeholder="Your PIN" required style="'+inp+'">')+'<button style="height:52px;border-radius:14px;border:0;background:#fff;color:#0f2a5c;font-weight:800;font-size:16px">Start</button><small id="ge" style="color:#ffb3a6"></small></form>';
 document.body.appendChild(d);d.querySelector('form').onsubmit=async e=>{e.preventDefault();name=e.target.n?e.target.n.value.trim():'';pin=e.target.p?e.target.p.value.trim():'';const r=await fetch('/api/whoami',{headers:H()});if(r.ok){const j=await r.json().catch(()=>({}));name=j.name||name||(j.role==='admin'?'Planner':'Site team');LS.set('kt_name',name);LS.set('kt_pin',pin);d.remove();res()}else d.querySelector('#ge').textContent='Wrong PIN'}})}
/* offline photos: kept in IndexedDB as lp_* ids until signal is back */
const idb=()=>new Promise((res,rej)=>{const r=indexedDB.open('kt',1);r.onupgradeneeded=()=>r.result.createObjectStore('ph');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
const ph=async(m,...a)=>{const d=await idb();return new Promise((res,rej)=>{const t=d.transaction('ph',m==='get'||m==='getAllKeys'?'readonly':'readwrite'),q=t.objectStore('ph')[m](...a);q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)})};
async function upPhoto(f){const ty=f.type||'image/jpeg';if(f.size<=4e6){const r=await api('/api/photo',{method:'POST',headers:{'content-type':ty},body:f});return r.json()}
  const C=4e6,n=Math.ceil(f.size/C);let id='',out;for(let i=0;i<n;i++){const r=await api(`/api/photo?chunk=${i}&of=${n}${id?'&id='+id:''}`,{method:'POST',headers:{'content-type':ty},body:f.slice(i*C,(i+1)*C)});out=await r.json();id=out.id}return{...out,sizeBytes:f.size}}
const swapId=(d,a,b)=>d&&Array.isArray(d.ph)&&d.ph.includes(a)?{...d,ph:d.ph.map(x=>x===a?b:x)}:null;
async function flushPhotos(){let keys=[];try{keys=await ph('getAllKeys')}catch(e){return}for(const k of keys){
  const used=Q.some(o=>o.d?.ph?.includes(k))||Object.values(cache).some(d=>d?.ph?.includes(k));if(!used){await ph('delete',k);continue}
  const v=await ph('get',k);let r;try{r=await upPhoto(new File([v.blob],v.name||k+'.jpg',{type:v.blob.type||'image/jpeg'}))}catch(e){if(netErr(e)||e?.code==='unavailable')return;continue}
  Q.forEach(o=>{const n=swapId(o.d,k,r.id);if(n)o.d=n});saveQ();for(const[p,d] of Object.entries(cache)){const n=swapId(d,k,r.id);if(n&&!Q.some(o=>o.p===p)){cache[p]=n;Q.push({op:'set',p,d:n});saveQ()}}
  await ph('delete',k)}}
/* db with polling */
const cache={},subs=[];try{Object.assign(cache,JSON.parse(LS.get('kt_db')||'{}'))}catch(e){}const last=p=>p.split('/').pop();
const snapDoc=p=>({id:last(p),exists:p in cache,data:()=>cache[p],metadata:{fromCache:false,hasPendingWrites:false}});
const snapCol=c=>{const docs=Object.keys(cache).filter(k=>k.startsWith(c+'/')&&k.split('/').length===c.split('/').length+1).sort().map(snapDoc);return{docs,size:docs.length,empty:!docs.length,metadata:{fromCache:false,hasPendingWrites:false},docChanges:()=>[]}};
const fire=()=>subs.forEach(s=>s.kind==='doc'?s.next(snapDoc(s.p)):s.next(snapCol(s.p)));
let sig='';async function pull(){await flush();try{const r=await api('/api/db');const all=await r.json(),n=JSON.stringify(all);if(n===sig&&!Q.length)return;sig=n;LS.set('kt_db',n);Object.keys(cache).forEach(k=>delete cache[k]);Object.assign(cache,all);Q.forEach(o=>o.op==='set'?cache[o.p]=o.d:delete cache[o.p]);fire()}catch(e){}}window.__pull=pull;
/* offline write queue: writes wait in the phone and go out when signal is back */
let Q=[];try{Q=JSON.parse(LS.get('kt_q')||'[]')}catch(e){}const saveQ=()=>{LS.set('kt_q',JSON.stringify(Q));window.dispatchEvent(new CustomEvent('kq',{detail:Q.length}))};
const netErr=e=>e instanceof TypeError||e?.code==='offline';
async function send(o){if(!navigator.onLine)throw{code:'offline'};if(o.op==='set')await api('/api/db',{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({path:o.p,data:o.d})});else await api('/api/db?path='+encodeURIComponent(o.p),{method:'DELETE'})}
let fl=null;function flush(){return fl||(fl=(async()=>{let dropped=0;if(navigator.onLine)await flushPhotos();while(Q.length){try{await send(Q[0])}catch(e){if(netErr(e)||e?.code==='unavailable')break;dropped++}Q.shift();saveQ()}if(dropped)window.dispatchEvent(new CustomEvent('kqdrop',{detail:dropped}))})().finally(()=>fl=null))}
async function write(o){Q=Q.filter(x=>x.p!==o.p);if(Q.length||!navigator.onLine){Q.push(o);saveQ();flush();return}try{await send(o)}catch(e){if(!netErr(e))throw e;Q.push(o);saveQ()}}
addEventListener('online',()=>pull());setInterval(()=>{if(Q.length||window.__lp)flush().then(()=>{if(!Q.length)pull()})},20000);setTimeout(saveQ,0);
let timer=null;const startPoll=()=>{if(!timer){timer=1;if(Object.keys(cache).length)setTimeout(fire,0);pull()}};

const docRef=p=>({id:last(p),path:p,get:async()=>{const all=await (await api('/api/db')).json();return{id:last(p),exists:p in all,data:()=>all[p],metadata:{fromCache:false,hasPendingWrites:false}}},
 set:async d=>{await write({op:'set',p,d});cache[p]=d},
 update:async d=>{const n={...(cache[p]||{}),...d};await docRef(p).set(n)},
 delete:async()=>{await write({op:'del',p});delete cache[p]},
 onSnapshot:(next)=>{const s={kind:'doc',p,next};subs.push(s);startPoll();return()=>subs.splice(subs.indexOf(s),1)}});
const db={doc:docRef,collection:c=>({path:c,doc:id=>docRef(c+'/'+id),onSnapshot:(next)=>{const s={kind:'col',p:c,next};subs.push(s);startPoll();return()=>subs.splice(subs.indexOf(s),1)},get:async()=>{await pull();return snapCol(c)}})};
const user={id:async()=>name,isOwner:async()=>role==='admin',canEdit:async()=>role==='admin',can:async()=>true,me:async()=>({id:name,name}),profiles:async ids=>Object.fromEntries(ids.map(i=>[i,{name:i}]))};
const assets={upload:async f=>{try{if(!navigator.onLine)throw{code:'offline'};return await upPhoto(f)}catch(e){if(!netErr(e))throw e;
  const id='lp_'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);await ph('put',{blob:f,name:f.name},id);window.__lp=1;window.dispatchEvent(new CustomEvent('kq',{detail:Q.length||1}));return{id,offline:true}}},list:async()=>({assets:[]}),delete:async()=>{}};
const downloads={save:async({filename,data})=>{const x=/\.xlsx$/i.test(filename)?'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':'',b=new Blob([data],{type:x||data.type||''});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=filename;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000);return{status:'saved'}}};
const sample=async(input,opt={})=>{try{const r=await api('/api/ai',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({input})});const {text}=await r.json();opt.onText&&opt.onText({text,delta:text});return{text,truncated:false}}catch(e){throw{code:'upstream_error',message:String(e.message||e)}}};
const ready=(async()=>{await new Promise(r=>document.readyState==='loading'?document.addEventListener('DOMContentLoaded',r):r());await gate();try{const r=await api('/api/whoami');const j=await r.json();role=j.role;LS.set('kt_role',role);if(j.name&&j.name!==name){name=j.name;LS.set('kt_name',name)}}catch(e){}})();
window.__api=api;window.claude={use:async n=>{await ready;return{db,user,assets,downloads,sample}[n]||null}};
})();
