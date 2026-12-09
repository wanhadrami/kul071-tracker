import {store} from './_auth.mjs';
// Telegram approval. Env: TG_TOKEN (BotFather), TG_CHAT (planner chat id), TG_SECRET (any random text).
const T=()=>Netlify.env.get('TG_TOKEN'),C=()=>Netlify.env.get('TG_CHAT');
export const tg=(m,b)=>fetch(`https://api.telegram.org/bot${T()}/${m}`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b)}).then(r=>r.json());
const fv=u=>u.st==='C'?'Done 100%':u.st==='N'?'Not started':(u.pct??0)+'%';
const esc=s=>String(s??'').replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
// data check, same rules as the app (dchk)
export function chk(a,u,o,dd){o=o||u.apv||{st:a.st,pct:a.pct,as:a.as,af:a.af};const tdy=new Date(Date.now()+8*36e5).toISOString().slice(0,10),pv=o.st==='C'?100:+o.pct||0,nv=u.st==='C'?100:+u.pct||0,W=[];
 if(nv<pv-.01)W.push(`% goes down ${pv}→${nv}`);if(nv-pv>=40)W.push(`Big jump +${Math.round(nv-pv)} pts`);if(a.st==='C'&&u.st!=='C')W.push('P6 already shows Finished');
 if(u.st==='C'&&!u.af)W.push('Finished without a finish date');if(u.st!=='N'&&!(u.as||a.as))W.push('No actual start date');if(u.as&&u.as>tdy)W.push('Start date in the future');if(u.af&&u.af>tdy)W.push('Finish date in the future');if(u.as&&u.af&&u.af<u.as)W.push('Finish before start');
 if(dd&&u.af&&a.st!=='C'&&u.af<new Date(Date.parse(dd)-7*864e5).toISOString().slice(0,10))W.push('Finish date before last P6 week');if(u.st==='A'&&nv>=100)W.push('100% but not marked Finished');return W}
export async function notifyAuto(u){if(!T()||!C())return;const a=((await store().get('base/current',{type:'json'}))?.acts||[]).find(x=>x.id===u.id)||{};
 await tg('sendMessage',{chat_id:C(),text:`✅ <b>Auto-approved</b> · data check passed\n${esc(a.nm||u.id)}\n${esc(a.area||'')}\n<b>${fv(u)}</b>${u.cons?'\n⛔ '+esc(u.cons):''}${u.rm?'\n💬 '+esc(u.rm):''}\nBy ${esc(u.by||'site team')}`,parse_mode:'HTML'})}
export async function notifyDraft(k,u,origin,photoOnly){if(!T()||!C()||k.length>58||u.st==null)return;
 const acts=(await store().get('base/current',{type:'json'}))?.acts||[],a=acts.find(x=>x.id===u.id)||{},o=u.apv||{st:a.st,pct:a.pct};
 const W=chk(a,u,o);
 const t=`${W.length?'⚠️':'📝'} <b>Site walk draft</b>\n${esc(a.nm||u.id)}\n${esc(a.area||'')}\n${fv(o)} → <b>${fv(u)}</b>${u.cons?'\n⛔ '+esc(u.cons):''}${u.rm?'\n💬 '+esc(u.rm):''}\nBy ${esc(u.by||'site team')}${W.length?'\n\n⚠️ Check: '+W.map(esc).join(' · '):'\n✅ Data check passed'}`;
 const kb={inline_keyboard:[[{text:'✅ Approve',callback_data:'a:'+k},{text:'❌ Reject',callback_data:'r:'+k}],[{text:'✅ Approve all drafts',callback_data:'A:'}]]},pid=(u.ph||[]).filter(x=>!x.startsWith('lp_')).pop();
 if(pid&&origin){const r=await tg('sendPhoto',{chat_id:C(),photo:origin+'/_blob/'+encodeURIComponent(pid),caption:(photoOnly?'📷 New photo\n':'')+t,parse_mode:'HTML',reply_markup:kb});if(r.ok)return}
 if(photoOnly)return;
 await tg('sendMessage',{chat_id:C(),text:t,parse_mode:'HTML',reply_markup:{inline_keyboard:[[{text:'✅ Approve',callback_data:'a:'+k},{text:'❌ Reject',callback_data:'r:'+k}],[{text:'✅ Approve all drafts',callback_data:'A:'}]]}})}
async function decide(st,k,ok,who){const p='upd/'+k,u=await st.get(p,{type:'json'});if(!u||u.ap!==false)return'Already handled';
 if(ok){const d={...u,ap:true,apBy:who,apAt:Date.now()};delete d.apv;if(d.hist?.length)d.hist=[...d.hist.slice(0,-1),{...d.hist[d.hist.length-1],ap:true}];await st.setJSON(p,d);return'Approved'}
 if(u.apv){const d={...u,...u.apv,ap:true};delete d.apv;await st.setJSON(p,d)}else await st.delete(p);return'Rejected'}
export default async req=>{const u=new URL(req.url);
 if(req.method==='GET'&&u.searchParams.has('setup')){const {role}=await import('./_auth.mjs');if((await role(req))!=='admin')return new Response('admin only',{status:403});if(!T())return Response.json({ok:false,why:'TG_TOKEN not set'});
  const r=await tg('setWebhook',{url:u.origin+'/api/tg',secret_token:Netlify.env.get('TG_SECRET')||'',allowed_updates:['message','callback_query']});return Response.json({ok:r.ok,why:r.description,chat:!!C()})}
 if(req.method!=='POST')return new Response('no',{status:405});
 if((req.headers.get('x-telegram-bot-api-secret-token')||'')!==(Netlify.env.get('TG_SECRET')||''))return new Response('bad secret',{status:403});
 const b=await req.json(),st=store();
 if(b.message){const id=String(b.message.chat.id);await tg('sendMessage',{chat_id:id,text:C()===id?'KUL071 tracker connected. Drafts will come here.':`Your chat id: ${id}\nPut it in Netlify as TG_CHAT, then redeploy.`});return new Response('ok')}
 const q=b.callback_query;if(!q)return new Response('ok');
 if(String(q.message?.chat?.id)!==C()){await tg('answerCallbackQuery',{callback_query_id:q.id,text:'Not allowed'});return new Response('ok')}
 const [op,k]=[q.data.slice(0,1),q.data.slice(2)],who=(q.from.first_name||'Planner')+' (Telegram)';let msg;
 if(op==='A'){const {blobs}=await st.list({prefix:'upd/'});let n=0;for(const x of blobs){const v=await st.get(x.key,{type:'json'});if(v&&v.ap===false&&!v.cx&&(await decide(st,x.key.slice(4),true,who))==='Approved')n++}msg=`Approved ${n} draft${n===1?'':'s'}`}
 else msg=await decide(st,k,op==='a',who);
 await tg('answerCallbackQuery',{callback_query_id:q.id,text:msg});
 const tail=`\n\n${msg.startsWith('Approved')?'✅':msg==='Rejected'?'❌':'ℹ️'} ${msg}`;await (q.message.photo?tg('editMessageCaption',{chat_id:q.message.chat.id,message_id:q.message.message_id,caption:(q.message.caption||'')+tail}):tg('editMessageText',{chat_id:q.message.chat.id,message_id:q.message.message_id,text:(q.message.text||'')+tail})).catch(()=>{});
 return new Response('ok')};
export const config={path:'/api/tg'};
