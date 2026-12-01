"""Weekly slides: checklist + PPTX from template. Run: QA_DECK=/path/W75.pptx python3 -I tests/qa_deck.py"""
import asyncio,os,sys,io
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from qa import Store,page,J
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    br=await p.chromium.launch();st=Store();st.blobs['deck1']=open(os.environ['QA_DECK'],'rb').read();st.d['srpm/deck']={'id':'deck1','name':'W75.pptx'}
    pg=await page(br,st);await J(pg,"goTab('sync')");await pg.wait_for_timeout(600)
    await pg.click('[data-slopen]');await pg.wait_for_timeout(300)
    for _ in range(3):await pg.click('[data-sls="sl_c8"][data-d="1"]')
    print('stepper c8',await pg.input_value('#sl_c8'),await pg.text_content('#slTot'));await pg.click('[data-slsave]');await pg.wait_for_timeout(600)
    await pg.click('[data-dkopen]');await pg.wait_for_timeout(300)
    print('checklist',[(await e.get_attribute('data-dk'),await e.is_checked()) for e in await pg.query_selector_all('[data-dk]')])
    for k in ['gfa','gfe','ffa','ffe','p6']:
      e=await pg.query_selector(f'[data-dk="{k}"]')
      if not await e.is_checked():await e.check()
    async with pg.expect_download(timeout=60000) as d:await pg.click('[data-dkgo]')
    out=await (await d.value).path();open('/tmp/gen.pptx','wb').write(open(out,'rb').read());print('file',(await d.value).suggested_filename,'errs',pg.errs)
    await br.close()
asyncio.run(main())
