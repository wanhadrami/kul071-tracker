"""Street lighting sheet + weekly slides pack. Run: python3 -I tests/qa_sl.py"""
import asyncio,json,io,zipfile,sys,os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from qa import Store,page,J,JA
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    br=await p.chromium.launch();st=Store();pg=await page(br,st)
    await J(pg,"goTab('sync')");await pg.wait_for_timeout(500)
    await pg.click('[data-slopen]');await pg.wait_for_timeout(300)
    await pg.fill('#sl_c8','15');await pg.fill('#sl_r8','Cable pulling in progress')
    tot=await pg.text_content('#slTot');await pg.click('[data-slsave]');await pg.wait_for_timeout(800)
    k=[x for x in st.d if x.startswith('slw/')];doc=st.d[k[0]] if k else {}
    print('saved',k,doc.get('c',[None]*9)[8],doc.get('r',[''])[8] if doc else '', '|',tot)
    await pg.click('[data-slopen]');await pg.fill('#sl_f0','5');await pg.click('[data-slsave]');err=await pg.text_content('#slErr');print('validation:',err)
    await J(pg,"closeSheet()")
    async with pg.expect_download() as d:await pg.click('[data-pack]')
    b=open(await (await d.value).path(),'rb').read();z=zipfile.ZipFile(io.BytesIO(b));pk=json.loads(z.read('pack.json'))
    print('zip',z.namelist(),'w',pk['w'],'p6 rows',[r['n'] for r in pk['p6']['rows']],'sl c8',pk['sl']['now']['c'][8],'errs',pg.errs)
    await br.close()
asyncio.run(main())
async def xl():
  async with async_playwright() as p:
    br=await p.chromium.launch();pg=await page(br,Store());await J(pg,"goTab('sync')");await pg.wait_for_timeout(400)
    import openpyxl;wb=openpyxl.load_workbook(os.environ.get('SL_XLSX','/tmp/sl.xlsx'),data_only=True)
    rows={n:[[('' if c is None else (c if isinstance(c,(int,float,str)) else str(c))) for c in r] for r in wb[n].iter_rows(min_row=1,values_only=True)] for n in wb.sheetnames}
    # stub SheetJS (CDN is blocked in tests): same shape as XLSX.read + sheet_to_json(header:1)
    await pg.evaluate("R=>{window.XLSX={read:()=>({SheetNames:Object.keys(R),Sheets:R}),utils:{sheet_to_json:s=>s}}}",rows)
    await pg.click('[data-slopen]');await pg.set_input_files('#slXl',os.environ.get('SL_XLSX','/tmp/sl.xlsx'));await pg.wait_for_timeout(800)
    print('xl fill',await pg.text_content('#slTot'),await pg.input_value('#sl_c12'),await pg.input_value('#sl_r12'),pg.errs);await br.close()
if os.environ.get('SL_XLSX') or os.path.exists('/tmp/sl.xlsx'):asyncio.run(xl())
