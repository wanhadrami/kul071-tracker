import {auth,deny,store} from './_auth.mjs';
// Planner only: move site walk updates from this Wed up to yesterday into last week (Tue 23:59 MYT). Today's updates stay.
// Actual start/finish in that range move to last Tue too, so the P6 export has no actuals after its data date.
const my=t=>new Date(t+8*36e5).toISOString().slice(0,10);
export default async req=>{const a=await auth(req);if(!a)return deny();if(a.r!=='admin')return new Response('planner only',{status:403});if(req.method!=='POST')return new Response('method',{status:405});
 const d=new Date(Date.now()+8*36e5),today=d.toISOString().slice(0,10);d.setUTCDate(d.getUTCDate()-((d.getUTCDay()-3+7)%7));const ws=d.toISOString().slice(0,10);
 if(ws===today)return Response.json({ok:true,n:0});
 d.setUTCDate(d.getUTCDate()-1);const tue=d.toISOString().slice(0,10),T=Date.parse(tue+'T23:59:00+08:00'),inR=x=>x&&x>=ws&&x<today,fx=o=>{['as','af'].forEach(k=>{if(inR(o[k]))o[k]=tue})};
 const st=store(),{blobs}=await st.list({prefix:'upd/'});let n=0;
 for(const b of blobs){const u=await st.get(b.key,{type:'json'});if(!u)continue;let c=false;
  (u.hist||[]).forEach(h=>{if(h.t&&inR(my(h.t))){h.t=T;fx(h);c=true}});
  if(inR(u.wd||my(u.at||u.chk||u.pat||0))){u.wd=tue;['at','pat','chk'].forEach(k=>{if(u[k])u[k]=T});fx(u);c=true}
  if(c){await st.setJSON(b.key,u);n++}}
 return Response.json({ok:true,n,to:tue})};
export const config={path:'/api/shift'};
