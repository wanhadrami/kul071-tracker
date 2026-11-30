import {getStore} from '@netlify/blobs';import {createHash} from 'node:crypto';
export const sha=s=>createHash('sha256').update('kul071|'+s).digest('hex');
export const store=()=>getStore({name:'kul071',consistency:'strong'});
// Per-person PINs live in cfg/users ({list:[{n,h,r}]}). Once any user exists, TEAM_PIN stops working. ADMIN_PIN always works.
export async function auth(req){const p=req.headers.get('x-pin')||'';const A=Netlify.env.get('ADMIN_PIN'),T=Netlify.env.get('TEAM_PIN');
 if(A&&p===A)return{r:'admin',n:null};
 const U=(await store().get('cfg/users',{type:'json'}))?.list||[];
 if(U.length){if(!p)return null;const u=U.find(x=>x.h===sha(p));return u?{r:u.r==='admin'?'admin':'team',n:u.n}:null}
 if(T)return p===T?{r:'team',n:null}:null;return{r:A?'team':'admin',n:null}}
export async function role(req){return (await auth(req))?.r||null}
export const deny=()=>new Response('PIN required',{status:401});
