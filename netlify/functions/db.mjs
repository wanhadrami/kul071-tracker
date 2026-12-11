import {getStore} from '@netlify/blobs';import {auth,deny,elev} from './_auth.mjs';import {notifyDraft,notifyAuto,chk} from './tg.mjs';const ADMIN_ONLY=['base/','xerw/','xlog/','p6sum/','p6h/','cfg/'],HIDDEN=['cfg/users','tg/'];
export default async req=>{const A=await auth(req);if(!A)return deny();const r=A.r;const st=getStore({name:'kul071',consistency:'strong'});const u=new URL(req.url);
 if(req.method==='GET'){const gp=u.searchParams.get('path');// one weekly XER (big, so not in the full sync)
  if(gp&&/^upd\/[A-Za-z0-9_\-.~:@+]+$/.test(gp)){const d=await st.get(gp,{type:'json'});return Response.json({d:d??null})}// one record, for the save check
  if(gp){if(!/^xerw\/\d{4}-\d\d-\d\d$/.test(gp)||r!=='admin')return new Response('admin only',{status:403});return Response.json(await st.get(gp,{type:'json'}))}
  const {blobs}=await st.list();const out={};await Promise.all(blobs.filter(b=>!HIDDEN.some(h=>b.key.startsWith(h))&&!b.key.startsWith('xerw/')).map(async b=>{out[b.key]=await st.get(b.key,{type:'json'})}));return Response.json(out)}
 const path=req.method==='DELETE'?u.searchParams.get('path'):(await req.clone().json()).path;
 if(!path||!/^[A-Za-z0-9_\-.~:@+\/]+$/.test(path))return new Response('bad path',{status:400});
 if(HIDDEN.some(h=>path.startsWith(h)))return new Response('not here',{status:403});
 if((path.startsWith('srpw/')||path==='srpm/master'||path==='srpm/b1'||path==='srpm/deck'||path==='mpm/master')&&!(await elev(req,A)))return new Response('planner PIN',{status:403});
 if(ADMIN_ONLY.some(p=>path.startsWith(p))&&r!=='admin')return new Response('admin only',{status:403});
 if(req.method==='PUT'){const {data}=await req.json();let nt=false;
  const day=o=>new Date(Date.now()+8*36e5+o*864e5).toISOString().slice(0,10),T=day(1);
  if(path.startsWith('upd/')&&data&&['wd','as','af'].some(k=>data[k]&&data[k]>T))return new Response('future date',{status:403});
  if(path==='srpm/cut'&&data?.date>day(7))return new Response('future week',{status:403});
  // site walk updates by the team are drafts until the planner (admin) approves them
  if(path.startsWith('upd/')&&data&&r!=='admin'){const old=await st.get(path,{type:'json'}),K=['st','pct','as','af'],ch=!old||K.some(k=>(old[k]??'')!==(data[k]??''));
   if(old&&old.ap!==false&&data.cx&&!old.cx)return new Response('approved – planner only',{status:403});
   if(ch){data.ap=false;nt=true;}if(!ch&&old?.ap===false&&(data.ph||[]).filter(x=>!x.startsWith('lp_')).length>(old.ph||[]).filter(x=>!x.startsWith('lp_')).length)nt='ph';if(ch){if(old&&old.ap!==false)data.apv=Object.fromEntries(K.map(k=>[k,old[k]??'']));else if(old?.apv)data.apv=old.apv;else delete data.apv}
   else{if(old.ap===false)data.ap=false;else delete data.ap;if(old.apv)data.apv=old.apv;else delete data.apv}delete data.apBy;delete data.apAt;if(A.n)data.by=A.n}
  // auto-approve: planner switch cfg/auto; clean updates (no data-check warning) skip the draft step
  if(nt===true&&(await st.get('cfg/auto',{type:'json'}))?.on){const b=await st.get('base/current',{type:'json'}),a=(b?.acts||[]).find(x=>x.id===data.id);
   if(a&&!chk(a,data,null,b.dd).length){data.ap=true;data.apBy='Auto check';data.apAt=Date.now();delete data.apv;if(data.hist?.length)data.hist[data.hist.length-1].ap=true;nt='auto'}}
  // SRP and street lighting weeks: the record must be for its own week, and an older copy (e.g. a phone sending updates held during an outage) never replaces a newer save
  if(data&&/^(srpg|srpw|slw)\/W\d+$/.test(path)){const pw=+path.replace(/\D/g,''),wk=s=>74+Math.ceil(Math.round((Date.parse(s)-Date.parse('2026-11-18'))/864e5)/7);
   if(data.w!=null&&+data.w!==pw)return new Response('week mismatch',{status:409});if(!path.startsWith('slw/')&&data.cut&&wk(data.cut)!==pw)return new Response('week mismatch',{status:409});
   const old=await st.get(path,{type:'json'});if(old?.at&&data.at&&old.at-data.at>12e4)return new Response('older than server',{status:409})}
  await st.setJSON(path,data);if(nt==='auto')await notifyAuto(data).catch(()=>{});else if(nt)await notifyDraft(path.slice(4),data,u.origin,nt==='ph').catch(()=>{});return Response.json({ok:true})}
 if(req.method==='DELETE'){if(path.startsWith('upd/')&&r!=='admin'){const old=await st.get(path,{type:'json'});if(old&&old.ap!==false)return new Response('approved – planner only',{status:403})}await st.delete(path);return Response.json({ok:true})}
 return new Response('method',{status:405})};
export const config={path:'/api/db'};
