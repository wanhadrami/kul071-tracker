/* Standalone shim: replaces Claude artifact services with Netlify functions */
(()=>{
const LS={get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}}};
let name=LS.get('kt_name'),pin=LS.get('kt_pin'),role=LS.get('kt_role');
const H=()=>({'x-pin':pin||'','x-edit':window.__EDIT||'','x-user':encodeURIComponent(name||'')});
/* every call has a time limit: weak signal inside buildings must not hang a save */
async function api(url,opt={}){const ac=new AbortController(),tm=setTimeout(()=>ac.abort(),opt.to||15e3);let r;
 try{r=await fetch(url,{...opt,signal:ac.signal,headers:{...(opt.headers||{}),...H(),...(opt.xh||{})}})}catch(e){throw{code:'offline'}}finally{clearTimeout(tm)}
 if(r.status===401){if(opt.bg)throw{code:'unavailable',message:'PIN'};LS.set('kt_pin','');location.reload();throw{code:'revoked'}}
 if(!r.ok){const m=await r.text().catch(()=>'');throw{code:r.status===409?'stale':r.status>=500||r.status===408||r.status===429?'unavailable':'invalid_argument',message:m||'Not allowed'}}return r}
async function gate(){if(name&&(pin!==null))return;
 let open=false,openRole='';try{const r=await fetch('/api/whoami',{headers:{'x-pin':''}});if(r.ok){open=true;openRole=(await r.json()).role}}catch(e){}
 if(open){role=openRole||'team';name=name&&name!=='Site team'?name:(role==='admin'?'Planner':'Site team');pin='';LS.set('kt_name',name);LS.set('kt_pin','');LS.set('kt_role',role);return}
 return new Promise(res=>{const d=document.createElement('div');d.style.cssText='position:fixed;inset:0;z-index:9999;background:linear-gradient(160deg,#18489c,#0f2a5c);display:grid;place-items:center;font:15px "Plus Jakarta Sans",Inter,system-ui,sans-serif;color:#fff;padding:24px';
 const inp='height:50px;border-radius:14px;border:0;padding:0 14px;font-size:16px';
 d.innerHTML='<form style="width:100%;max-width:340px;display:grid;gap:12px"><h2 style="margin:0;font-size:26px">KUL071 Site Tracker</h2><p style="margin:0;opacity:.8">'+(open?'Enter your name to start.':'Enter your PIN.')+'</p>'+(open?'<input name="n" placeholder="Your name" required style="'+inp+'">':'')+''+(open?(openRole==='admin'?'':'<input name="p" type="password" autocomplete="current-password" placeholder="Planner password (optional)" style="'+inp+'">'):'<input name="p" type="password" inputmode="numeric" placeholder="Your PIN" required style="'+inp+'">')+'<button style="height:52px;border-radius:14px;border:0;background:#fff;color:#0f2a5c;font-weight:800;font-size:16px">Start</button><small id="ge" style="color:#ffb3a6"></small></form>';
 document.body.appendChild(d);d.querySelector('form').onsubmit=async e=>{e.preventDefault();name=e.target.n?e.target.n.value.trim():'';pin=e.target.p?e.target.p.value.trim():'';const r=await fetch('/api/whoami',{headers:H()});if(r.ok){const j=await r.json().catch(()=>({}));name=j.name||name||(j.role==='admin'?'Planner':'Site team');LS.set('kt_name',name);LS.set('kt_pin',pin);d.style.transition='opacity .25s';d.style.opacity='0';setTimeout(()=>d.remove(),260);res()}else d.querySelector('#ge').textContent='Wrong PIN'}})}
/* offline photos: kept in IndexedDB as lp_* ids until signal is back */
const idb=()=>new Promise((res,rej)=>{const r=indexedDB.open('kt',1);r.onupgradeneeded=()=>r.result.createObjectStore('ph');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
const ph=async(m,...a)=>{const d=await idb();return new Promise((res,rej)=>{const t=d.transaction('ph',m==='get'||m==='getAllKeys'?'readonly':'readwrite'),q=t.objectStore('ph')[m](...a);q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)})};
async function upPhoto(f){const ty=f.type||'image/jpeg';if(f.size<=4e6){const r=await api('/api/photo',{method:'POST',headers:{'content-type':ty},body:f,to:9e4,bg:1});return r.json()}
  const C=4e6,n=Math.ceil(f.size/C);let id='',out;for(let i=0;i<n;i++){const r=await api(`/api/photo?chunk=${i}&of=${n}${id?'&id='+id:''}`,{method:'POST',headers:{'content-type':ty},body:f.slice(i*C,(i+1)*C),to:9e4,bg:1});out=await r.json();id=out.id}return{...out,sizeBytes:f.size}}
const swapId=(d,a,b)=>d&&Array.isArray(d.ph)&&d.ph.includes(a)?{...d,ph:d.ph.map(x=>x===a?b:x)}:null;
async function flushPhotos(){let keys=[];try{keys=await ph('getAllKeys')}catch(e){return}for(const k of keys){
  const used=Q.some(o=>o.d?.ph?.includes(k))||Object.values(cache).some(d=>d?.ph?.includes(k)),v=await ph('get',k);if(!v)continue;
  if(!used){if(Date.now()-(v.t||0)>3*864e5)await ph('delete',k);continue}/* not saved yet: keep 3 days */let r;try{r=await upPhoto(new File([v.blob],v.name||k+'.jpg',{type:v.blob.type||'image/jpeg'}))}catch(e){if(netErr(e)||e?.code==='unavailable')return;continue}
  Q.forEach(o=>{const n=swapId(o.d,k,r.id);if(n)o.d=n});saveQ();for(const[p,d] of Object.entries(cache)){const n=swapId(d,k,r.id);if(n&&!Q.some(o=>o.p===p)){cache[p]=n;Q.push({op:'set',p,d:n});saveQ()}}
  await ph('delete',k)}}
/* db with polling */
/* data copy lives in IndexedDB: localStorage holds 5 MB only, a full copy can outgrow it */
const kv=()=>new Promise((res,rej)=>{const r=indexedDB.open('ktc',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
const kvGet=async k=>{const d=await kv();return new Promise((res,rej)=>{const q=d.transaction('kv').objectStore('kv').get(k);q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)})};
const kvSet=async(k,v)=>{const d=await kv();return new Promise((res,rej)=>{const t=d.transaction('kv','readwrite');t.objectStore('kv').put(v,k);t.oncomplete=()=>res();t.onerror=()=>rej(t.error)})};
const lsDel=k=>{try{localStorage.removeItem(k)}catch(e){}};
const cache={},subs=[];try{Object.assign(cache,JSON.parse(LS.get('kt_db')||'{}'))}catch(e){}
const cacheLoad=(async()=>{try{const v=await Promise.race([kvGet('db'),new Promise(r=>setTimeout(()=>r(undefined),3e3))]);const ls=LS.get('kt_db');if(v&&!sig){Object.keys(cache).forEach(k=>delete cache[k]);Object.assign(cache,JSON.parse(v));Q.forEach(o=>o.op==='set'?cache[o.p]=o.d:delete cache[o.p])}else if(!v&&ls)await kvSet('db',ls);if(ls)lsDel('kt_db')}catch(e){}})();const last=p=>p.split('/').pop();
const snapDoc=p=>({id:last(p),exists:p in cache,data:()=>cache[p],metadata:{fromCache:false,hasPendingWrites:false}});
const snapCol=c=>{const docs=Object.keys(cache).filter(k=>k.startsWith(c+'/')&&k.split('/').length===c.split('/').length+1).sort().map(snapDoc);return{docs,size:docs.length,empty:!docs.length,metadata:{fromCache:false,hasPendingWrites:false},docChanges:()=>[]}};
const fire=()=>subs.forEach(s=>s.kind==='doc'?s.next(snapDoc(s.p)):s.next(snapCol(s.p)));
let sig='';async function pull(){await flush();try{const r=await api('/api/db');const all=await r.json(),n=JSON.stringify(all);if(n===sig&&!Q.length)return;sig=n;kvSet('db',n).then(()=>lsDel('kt_db')).catch(()=>LS.set('kt_db',n));Object.keys(cache).forEach(k=>delete cache[k]);Object.assign(cache,all);Q.forEach(o=>o.op==='set'?cache[o.p]=o.d:delete cache[o.p]);fire()}catch(e){}}window.__pull=pull;
/* offline write queue: writes wait in the phone and go out when signal is back */
let Q=[];try{Q=JSON.parse(LS.get('kt_q')||'[]')}catch(e){}Q.forEach(o=>o.op==='set'?cache[o.p]=o.d:delete cache[o.p]);/* reopen with no signal: queued updates still show */const saveQ=()=>{LS.set('kt_q',JSON.stringify(Q));window.dispatchEvent(new CustomEvent('kq',{detail:Q.length}))};
const netErr=e=>e instanceof TypeError||e?.code==='offline';
async function send(o){if(!navigator.onLine)throw{code:'offline'};const x={bg:1,xh:o.e?{'x-edit':o.e}:{}};
 const r=o.op==='set'?await api('/api/db',{...x,method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({path:o.p,data:o.d})}):await api('/api/db?path='+encodeURIComponent(o.p),{...x,method:'DELETE'});
 const j=await r.json().catch(()=>null);if(!j||!j.ok)throw{code:'unavailable',message:'no reply'}/* e.g. Wi-Fi login page */}
/* refused updates are never deleted: kept in kt_qf until retried */
let F=[];try{F=JSON.parse(LS.get('kt_qf')||'[]')}catch(e){}const saveF=()=>{LS.set('kt_qf',JSON.stringify(F));window.dispatchEvent(new CustomEvent('kqf',{detail:F.length}))};
window.__qfRetry=()=>{Q.push(...F.map(o=>{delete o.err;return o}));F=[];saveF();saveQ();return flush()};window.__qf=()=>F;
let fl=null;function flush(){return fl||(fl=(async()=>{let dropped=0,stale=0;if(navigator.onLine)await flushPhotos();while(Q.length){const o=Q[0];try{await send(o)}catch(e){if(netErr(e)||e?.code==='unavailable')break;if(e?.code==='stale'){o.stale=e.message;stale++;Q.shift();saveQ();continue}dropped++;o.err=e?.message||'refused';F.push(o);saveF()}Q.shift();saveQ()}if(dropped)window.dispatchEvent(new CustomEvent('kqdrop',{detail:dropped}));if(stale)window.dispatchEvent(new CustomEvent('kqstale',{detail:stale}))})().finally(()=>fl=null))}
/* phone first: the update is stored before any network call. Wait max 3 s so a refusal can still show on screen. */
async function write(o){if(window.__EDIT)o.e=window.__EDIT;Q=Q.filter(x=>x.p!==o.p);const solo=!Q.length&&navigator.onLine;Q.push(o);saveQ();
 if(!solo){flush();return}await Promise.race([flush(),new Promise(r=>setTimeout(r,3e3))]);if(o.stale)throw{code:'invalid_argument',message:o.stale==='week mismatch'?'Wrong week – reopen and save again':'Newer data on the server – reopen and save again'};const i=F.indexOf(o);if(i>=0){F.splice(i,1);saveF();throw{code:'invalid_argument',message:o.err}}}
addEventListener('online',()=>pull());try{navigator.storage?.persist?.()}catch(e){}setTimeout(saveF,0);ph('getAllKeys').then(k=>{if(k.length)window.__lp=1}).catch(()=>{});setInterval(()=>{if(Q.length||window.__lp)flush().then(()=>{if(!Q.length)pull()})},20000);setTimeout(saveQ,0);
let timer=null;const startPoll=()=>{if(!timer){timer=1;if(Object.keys(cache).length)setTimeout(fire,0);/* show the phone copy as soon as it is read, do not wait for the full server download */cacheLoad.then(()=>{if(!sig&&Object.keys(cache).length)fire()});pull()}};

const docRef=p=>({id:last(p),path:p,get:async()=>{/* one record, 4 s max: weak signal falls back to the phone copy */if(navigator.onLine&&!Q.some(o=>o.p===p))try{const j=await (await api('/api/db?path='+encodeURIComponent(p),{to:4e3,bg:1})).json();if(j&&'d' in j)return{id:last(p),exists:j.d!=null,data:()=>j.d,metadata:{fromCache:false,hasPendingWrites:false}}}catch(e){}return snapDoc(p)},
 set:async d=>{const had=p in cache,old=cache[p];cache[p]=d;try{await write({op:'set',p,d})}catch(e){if(had)cache[p]=old;else delete cache[p];throw e}},
 update:async d=>{const n={...(cache[p]||{}),...d};await docRef(p).set(n)},
 delete:async()=>{const old=cache[p];delete cache[p];try{await write({op:'del',p})}catch(e){if(old!==undefined)cache[p]=old;throw e}},
 onSnapshot:(next)=>{const s={kind:'doc',p,next};subs.push(s);startPoll();return()=>subs.splice(subs.indexOf(s),1)}});
const db={doc:docRef,collection:c=>({path:c,doc:id=>docRef(c+'/'+id),onSnapshot:(next)=>{const s={kind:'col',p:c,next};subs.push(s);startPoll();return()=>subs.splice(subs.indexOf(s),1)},get:async()=>{await pull();return snapCol(c)}})};
const user={id:async()=>name,isOwner:async()=>role==='admin',canEdit:async()=>role==='admin',can:async()=>true,me:async()=>({id:name,name}),profiles:async ids=>Object.fromEntries(ids.map(i=>[i,{name:i}]))};
const assets={upload:async f=>{if(!/^image\//.test(f.type||'image/'))return upPhoto(f);/* files (template, Excel) need signal; photos go to the phone first, flushPhotos uploads them after Save */
  const id='lp_'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);await ph('put',{blob:f,name:f.name,t:Date.now()},id);window.__lp=1;return{id,offline:true}},list:async()=>({assets:[]}),delete:async()=>{}};
const downloads={save:async({filename,data})=>{const x=/\.xlsx$/i.test(filename)?'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':'',b=new Blob([data],{type:x||data.type||''});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=filename;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000);return{status:'saved'}}};
const sample=async(input,opt={})=>{try{const r=await api('/api/ai',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({input})});const {text}=await r.json();opt.onText&&opt.onText({text,delta:text});return{text,truncated:false}}catch(e){throw{code:'upstream_error',message:String(e.message||e)}}};
const ready=(async()=>{await cacheLoad;await new Promise(r=>document.readyState==='loading'?document.addEventListener('DOMContentLoaded',r):r());await gate();const who=(async()=>{try{const r=await api('/api/whoami');const j=await r.json();role=j.role;LS.set('kt_role',role);if(j.name&&j.name!==name){name=j.name;LS.set('kt_name',name)}}catch(e){}})();/* role known from last visit: do not hold the first paint for this network call */if(!role)await who})();
window.__api=api;window.__cache=async()=>{await cacheLoad;return cache};window.claude={use:async n=>{await ready;return{db,user,assets,downloads,sample}[n]||null}};
})();
