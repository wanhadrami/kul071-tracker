import asyncio,sys,re,json,collections,datetime as dt
sys.path.insert(0,'/home/claude/kul071-tracker/tests')
from qa import Store,page,J
from playwright.async_api import async_playwright
txt=open('/tmp/wa/_chat.txt',encoding='utf-8').read()
# python reference parser (hist_update.py)
CO=["SJEE","SIGTON","DWISOLAR","YEO PLUMBER","MQ","EI POWER"]
t2=txt.replace("‎","");D=collections.defaultdict(dict)
for m in re.split(r"\n(?=\[\d{2}/\d{2}/\d{4}, )","\n"+t2):
  h=re.match(r"\[(\d{2})/(\d{2})/(\d{4}), [^\]]+\] ([^:]+): (.*)",m.strip(),re.S)
  if not h:continue
  t=re.search(r"total\s*manpower\s*:?\s*\*?\s*(\d+)",h[5],re.I)
  if not t:continue
  head=re.sub(r"[*_~]","",h[5].strip().split("\n")[0]).upper();k=next((k for k in CO if k in head),None)
  if k:D[f"{h[3]}-{h[2]}-{h[1]}"][k]=int(t[1])
# messages with TOTAL MANPOWER but no contractor matched (would be silently dropped)
miss=[]
for m in re.split(r"\n(?=\[\d{2}/\d{2}/\d{4}, )","\n"+t2):
  h=re.match(r"\[(\d{2})/(\d{2})/(\d{4}), [^\]]+\] ([^:]+): (.*)",m.strip(),re.S)
  if h and re.search(r"total\s*manpower",h[5],re.I):
    head=re.sub(r"[*_~]","",h[5].strip().split("\n")[0]).upper()
    if not any(k in head for k in CO) or not re.search(r"total\s*manpower\s*:?\s*\*?\s*(\d+)",h[5],re.I):miss.append((h[1]+'/'+h[2],h[4][:20],head[:60]))
async def main():
  async with async_playwright() as p:
    br=await p.chromium.launch();pg=await page(br,Store())
    js=await pg.evaluate("t=>__t('mpParse')(t)",txt);await br.close()
  py={k:dict(v) for k,v in D.items()}
  print('days py',len(py),'js',len(js),'identical',py==js)
  for d in sorted(set(py)|set(js)):
    if py.get(d)!=js.get(d):print('DIFF',d,py.get(d),js.get(d))
  print('unmatched TOTAL MANPOWER posts:',len(miss));[print(' ',x) for x in miss[:20]]
asyncio.run(main())
