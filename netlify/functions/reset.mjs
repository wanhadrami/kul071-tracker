import {auth,deny,store} from './_auth.mjs';
// Undo site walk updates of one day or of this week (Wed–Tue, MYT). Any signed-in user may do this.
// Earlier weeks stay: each record goes back to its last update before the start, or to P6 if none.
const my=t=>new Date(t+8*36e5).toISOString().slice(0,10),wedStart=()=>{const d=new Date(Date.now()+8*36e5);d.setUTCDate(d.getUTCDate()-((d.getUTCDay()-3+7)%7));return d.toISOString().slice(0,10)};
export default async req=>{const a=await auth(req);if(!a)return deny();if(req.method!=='POST')return new Response('method',{status:405});
 const {scope,date}=await req.json();if(!['day','week'].includes(scope)||(scope==='day'&&!/^\d{4}-\d\d-\d\d$/.test(date||'')))return new Response('bad scope',{status:400});
 const ws=wedStart(),hit=t=>scope==='day'?my(t)===date:my(t)>=ws,st=store(),{blobs}=await st.list({prefix:'upd/'});let n=0;
 for(const b of blobs){const u=await st.get(b.key,{type:'json'});if(!u)continue;const d=u.wd||my(u.at||u.chk||u.pat||0);if(!(scope==='day'?d===date:d>=ws))continue;
  const keep=(u.hist||[]).filter(h=>!hit(h.t));const last=keep.filter(h=>h.st!=null).pop();n++;
  if(!last){await st.delete(b.key);continue}
  const v={id:u.id,st:last.st,pct:last.pct,as:last.as??u.as??'',af:last.af??'',ev:last.ev||'',rm:u.rm||'',cons:u.cons||'',cown:u.cown||'',ph:u.ph||[],na:'',wd:my(last.t),at:last.t,pat:last.t,by:last.by||u.by||'',hist:keep,ap:last.ap!==false};
  if(!v.ap&&u.apv)v.apv=u.apv;await st.setJSON(b.key,v)}
 return Response.json({ok:true,n,from:scope==='day'?date:ws})};
export const config={path:'/api/reset'};
