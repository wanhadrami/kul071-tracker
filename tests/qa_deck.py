"""Weekly slides: checklist + PPTX from template. Run: QA_DECK=/path/W75.pptx python3 -I tests/qa_deck.py"""
import asyncio,os,sys,io
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from qa import Store,page,J
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    br=await p.chromium.launch();st=Store();st.blobs['deck1']=open(os.environ['QA_DECK'],'rb').read();st.d['srpm/deck']={'id':'deck1','name':'W75.pptx'}
    pg=await page(br,st);await J(pg,"goTab('srp')");await pg.wait_for_timeout(600)
    await pg.click('[data-slopen]');await pg.wait_for_timeout(300)
    for _ in range(3):await pg.click('[data-sls="sl_c8"][data-d="-1"]')
    for _ in range(3):await pg.click('[data-sls="sl_c8"][data-d="1"]')
    print('stepper c8',await pg.input_value('#sl_c8'),await pg.text_content('#slTot'));await pg.click('[data-slsave]');await pg.wait_for_timeout(600)
    await J(pg,"goTab('sync')");await pg.wait_for_timeout(400);await pg.click('[data-dkopen]');await pg.wait_for_timeout(300)
    print('checklist',[(await e.get_attribute('data-dk'),await e.is_checked()) for e in await pg.query_selector_all('[data-dk]')])
    for k in ['gfa','gfe','ffa','ffe','p6']:
      e=await pg.query_selector(f'[data-dk="{k}"]')
      if not await e.is_checked():await e.check()
    await pg.click('.dkp summary');await pg.fill('#dkP6t','KUL071 Draft Baseline Rev.3 (Romp3 & Romp 4)\t73.39%\t70.60%\t-3.31%\nCONSTRUCTION\t67.20%\t72.33%\t4.20%\nGROUND FLOOR\t73.07%\t74.04%\t0.78%\nFIRST FLOOR\t53.42%\t71.93%\t16.53%\nROOF FLOOR\t98.62%\t87.00%\t-11.62%')
    print('p6 hint',await pg.text_content('#dkP6h'))
    async with pg.expect_download(timeout=60000) as d:await pg.click('[data-dkgo]')
    out=await (await d.value).path();open('/tmp/gen.pptx','wb').write(open(out,'rb').read());print('file',(await d.value).suggested_filename,'errs',pg.errs)
    await br.close()
asyncio.run(main())
