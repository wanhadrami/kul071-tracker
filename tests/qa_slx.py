"""Native street lighting Excel round trip. Run: SL_XLSX=/path/Site_Lighting_Summary.xlsx python3 -I tests/qa_slx.py"""
import asyncio,os,sys,io
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from qa import Store,page,J
from playwright.async_api import async_playwright
import openpyxl
async def main():
  src=os.environ['SL_XLSX']
  async with async_playwright() as p:
    br=await p.chromium.launch();st=Store();pg=await page(br,st);await J(pg,"goTab('srp')");await pg.wait_for_timeout(600)
    wb=openpyxl.load_workbook(src,data_only=True)
    rows={n:[[('' if c is None else (c if isinstance(c,(int,float,str)) else str(c))) for c in r] for r in wb[n].iter_rows(min_row=1,values_only=True)] for n in wb.sheetnames}
    await pg.evaluate("R=>{window.XLSX={read:()=>({SheetNames:Object.keys(R),Sheets:R}),utils:{sheet_to_json:s=>s}}}",rows)
    await pg.click('[data-slopen]');await pg.set_input_files('#slFmt',src);await pg.wait_for_timeout(1500)
    await pg.click('[data-sls="sl_c11"][data-d="1"]');await pg.fill('#sl_r11','Cable pulling started');await pg.click('[data-slsave]');await pg.wait_for_timeout(800)
    print('slm',st.d.get('slm/master',{}));await J(pg,"goTab('sync')");await pg.wait_for_timeout(400)
    await pg.click('[data-dkopen]');await pg.wait_for_timeout(300)
    for e in await pg.query_selector_all('[data-dk]'):await e.uncheck()
    async with pg.expect_download(timeout=60000) as d:await pg.click('[data-dkgo]')
    open('/tmp/slx.xlsx','wb').write(open(await (await d.value).path(),'rb').read());print('file',(await d.value).suggested_filename,'errs',pg.errs);await br.close()
asyncio.run(main())
