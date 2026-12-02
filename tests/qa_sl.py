"""Street lighting sheet + weekly slides pack. Run: python3 -I tests/qa_sl.py"""
import asyncio,json,io,zipfile,sys,os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from qa import Store,page,J,JA
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    br=await p.chromium.launch();st=Store();pg=await page(br,st)
    await J(pg,"goTab('srp')");await pg.wait_for_timeout(500)
    await pg.click('[data-slopen]');await pg.wait_for_timeout(300)
    await pg.fill('#sl_c8','15');await pg.fill('#sl_r8','Cable pulling in progress')
    tot=await pg.text_content('#slTot');await pg.click('[data-slsave]');await pg.wait_for_timeout(800)
    k=[x for x in st.d if x.startswith('slw/')];doc=st.d[k[0]] if k else {}
    print('saved',k,doc.get('c',[None]*9)[8],doc.get('r',[''])[8] if doc else '', '|',tot)
    await pg.click('[data-slopen]');await pg.fill('#sl_f0','5');await pg.click('[data-slsave]');err=await pg.text_content('#slErr');print('validation:',err)
    await J(pg,"closeSheet()");await pg.wait_for_timeout(300);await pg.click('[data-slopen]');await pg.wait_for_timeout(300)
    w0=await J(pg,"sWeek(cutMax())");await pg.click(f'[data-slw="{w0-1}"]');await pg.wait_for_timeout(300);await pg.fill('#sl_c8','10');await pg.click('[data-slsave]');await pg.wait_for_timeout(800)
    print('week pick',f'slw/W{w0-1}' in st.d,st.d.get(f'slw/W{w0-1}',{}).get('c',[0]*9)[8])
    await J(pg,"goTab('sync')");await pg.wait_for_timeout(300);await pg.click('[data-dkopen]');await pg.wait_for_timeout(300);await pg.click(f'[data-dkw="{w0-1}"]');await pg.wait_for_timeout(300)
    print('slides week',await pg.text_content('[data-dkgo]'),'|',await pg.text_content('.dki .dkt small'))
    print('errs',pg.errs)
    await br.close()
asyncio.run(main())
