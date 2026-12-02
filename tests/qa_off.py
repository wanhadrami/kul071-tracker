"""Weak-signal test: phone says online, but the server hangs, fails or refuses."""
import asyncio,json,sys,os
sys.path.insert(0,os.path.dirname(__file__))
from qa import Store,page,JA,rec,R
from playwright.async_api import async_playwright
class Lie(Store):
  def __init__(s):super().__init__();s.mode='ok';s.hold=[]
  async def handle(s,route):
    u=route.request.url;m=route.request.method
    if s.mode!='ok' and ('/api/db' in u or '/api/photo' in u) and not (m=='GET' and '/api/db' in u and s.mode=='hang_w'):
      if s.mode in('hang','hang_w'):s.hold.append(route);return
      if s.mode=='502':return await route.fulfill(status=502,body='bad gateway')
      if s.mode=='portal':return await route.fulfill(body='<html>login</html>',content_type='text/html')
      if s.mode=='403' and m=='PUT':return await route.fulfill(status=403,body='approved – planner only')
    return await super().handle(route)
async def main():
  async with async_playwright() as p:
    br=await p.chromium.launch();st=Lie();print('launch',flush=True);pg=await page(br,st);print('page',flush=True)
    D="const db=await window.claude.use('db');"
    for mode in ('hang','502','portal'):
      st.mode=mode;k=f'upd/t_{mode}'
      t=await JA(pg,D+f"const t0=Date.now();await db.doc('{k}').set({{st:'Done',pct:100}});return Date.now()-t0")
      q=await JA(pg,"return JSON.parse(localStorage.kt_q||'[]').map(o=>o.p)")
      rec('OFF',mode+' save returns fast + kept',t<6000 and k in q,f'{t} ms, queue {q}')
    await pg.reload();await pg.wait_for_timeout(2500)
    q=await JA(pg,"return JSON.parse(localStorage.kt_q||'[]').map(o=>o.p)")
    rec('OFF','queue survives reopen',len(q)==3,str(q))
    print('reopened',flush=True)
    v=await JA(pg,"return Object.keys(U).some(k=>k.includes('t_hang'))")
    rec('OFF','update visible after reopen',v is True,str(v))
    ph=await JA(pg,"const a=await window.claude.use('assets');const t0=Date.now();const r=await a.upload(new File([new Uint8Array(500)],'x.jpg',{type:'image/jpeg'}));return [r.id,Date.now()-t0]")
    rec('OFF','photo kept instantly',ph[0].startswith('lp_') and ph[1]<2000,str(ph))
    await JA(pg,D+f"await db.doc('upd/t_ph').set({{st:'Done',ph:['{ph[0]}']}})")
    st.mode='ok'
    for r in st.hold:
      try:await r.abort()
      except Exception:pass
    await JA(pg,"await window.__pull();await new Promise(r=>setTimeout(r,1500));await window.__pull()")
    ok=all(k in st.d for k in ('upd/t_hang','upd/t_502','upd/t_portal','upd/t_ph'))
    rec('OFF','all reach server when signal back',ok,str(sorted(k for k in st.d if k.startswith('upd/t_'))))
    pid=st.d.get('upd/t_ph',{}).get('ph',['?'])[0]
    rec('OFF','photo uploaded, id swapped',not pid.startswith('lp_') and pid in st.blobs,pid)
    st.mode='403'
    err=await JA(pg,D+"try{await db.doc('upd/t_403').set({st:'Done'});return ''}catch(e){return e.message||e.code}")
    rec('OFF','refusal shown on save',('planner only' in err) or ('invalid' in err),err[:80])
    st.mode='ok'
    await JA(pg,"localStorage.kt_q=JSON.stringify([{op:'set',p:'upd/t_bg',d:{x:1}}])")
    st.mode='403';await pg.reload();await pg.wait_for_timeout(3000)
    await JA(pg,"await window.__pull()")
    f=await JA(pg,"return JSON.parse(localStorage.kt_qf||'[]').map(o=>o.p)")
    ban=await JA(pg,"return document.querySelector('#kqf')?.textContent||''")
    rec('OFF','background refusal kept + banner',('upd/t_bg' in f) and 'not accepted' in ban,f'{f} / {ban}')
    rec('OFF','no page errors',not pg.errs,str(pg.errs[:2]))
    await br.close()
  print('SUMMARY',sum(r[2] for r in R),'/',len(R))
asyncio.run(main())
