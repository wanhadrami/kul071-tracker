import {getStore} from '@netlify/blobs';import {auth,deny,store,elev} from './_auth.mjs';
const KEEP=12;
const bk=()=>getStore({name:'kul071-backup',consistency:'strong'});
async function dump(){const st=store(),{blobs}=await st.list(),o={};await Promise.all(blobs.map(async b=>{o[b.key]=await st.get(b.key,{type:'json'})}));return o}
export async function backup(tag){const d=await dump(),k=new Date(Date.now()+8*36e5).toISOString().slice(0,16).replace('T','_').replace(':','')+(tag?'_'+tag:''),B=bk();
 await B.setJSON(k,{at:Date.now(),n:Object.keys(d).length,data:d});const {blobs}=await B.list(),old=blobs.map(b=>b.key).filter(x=>!x.includes('_pre')).sort().slice(0,-KEEP);for(const x of old)await B.delete(x);return k}
export default async req=>{const u=new URL(req.url);
 const a=await auth(req);if(!a)return deny();if(a.r!=='admin')return new Response('admin only',{status:403});const B=bk();
 if(req.method==='GET'){const k=u.searchParams.get('key');if(k){const v=await B.get(k,{type:'json'});return v?new Response(JSON.stringify(v.data),{headers:{'content-type':'application/json','content-disposition':`attachment; filename="kul071-backup-${k}.json"`}}):new Response('not found',{status:404})}
  const {blobs}=await B.list();return Response.json(blobs.map(b=>b.key).sort().reverse())}
 if(req.method==='DELETE'){const k=u.searchParams.get('key');if(!k||!(await B.get(k,{type:'json'})))return new Response('not found',{status:404});await B.delete(k);return Response.json({ok:true})}
 if(req.method!=='POST')return new Response('method',{status:405});
 if(!u.searchParams.has('restore'))return Response.json({key:await backup('manual')});
 if(!(await elev(req,a)))return new Response('planner PIN',{status:403});
 const k=u.searchParams.get('restore');let data;if(k){data=(await B.get(k,{type:'json'}))?.data}else data=await req.json();
 if(!data||typeof data!=='object'||!Object.keys(data).length)return new Response('empty backup',{status:400});
 const pre=await backup('pre-restore'),st=store(),{blobs}=await st.list();for(const b of blobs)if(!(b.key in data))await st.delete(b.key);
 for(const [key,v] of Object.entries(data))if(v!=null)await st.setJSON(key,v);return Response.json({ok:true,n:Object.keys(data).length,pre})};
export const config={path:'/api/backup'};
