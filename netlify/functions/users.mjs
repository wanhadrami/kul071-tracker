import {auth,deny,sha,store} from './_auth.mjs';
// Admin manages per-person PINs. PINs are stored only as hashes.
export default async req=>{const a=await auth(req);if(!a)return deny();if(a.r!=='admin')return new Response('admin only',{status:403});
 const st=store(),cur=(await st.get('cfg/users',{type:'json'}))?.list||[],pub=l=>l.map(({n,r})=>({n,r}));
 if(req.method==='GET')return Response.json(pub(cur));
 const b=await req.json(),n=String(b.n||'').trim().slice(0,40);if(!n)return new Response('name needed',{status:400});let L=cur.filter(x=>x.n.toLowerCase()!==n.toLowerCase());
 if(req.method==='PUT'){const p=String(b.p||'');if(!/^\d{4,8}$/.test(p))return new Response('PIN must be 4–8 digits',{status:400});const h=sha(p);
  if(L.some(x=>x.h===h)||p===Netlify.env.get('ADMIN_PIN'))return new Response('PIN already used',{status:409});L.push({n,h,r:b.r==='admin'?'admin':'team'})}
 else if(req.method!=='DELETE')return new Response('method',{status:405});
 L.sort((x,y)=>x.n.localeCompare(y.n));await st.setJSON('cfg/users',{list:L});return Response.json(pub(L))};
export const config={path:'/api/users'};
