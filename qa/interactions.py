import csv,sys,json,pathlib
from playwright.sync_api import sync_playwright
base=pathlib.Path(__file__).resolve().parents[1]
rows=[]
for row in csv.DictReader(open(sys.argv[1])):
 rows.append(dict(time=row['Date'],**{k.lower():float(row['AAPL.'+k]) for k in ['Open','High','Low','Close','Volume']}))
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page(viewport={'width':1440,'height':900},service_workers='block')
 p.set_default_timeout(4000)
 errors=[];req=[]
 p.on('pageerror',lambda e:print(e.stack,flush=True) or errors.append(str(e)))
 p.on('request',lambda r:req.append(r.url))
 p.goto('http://127.0.0.1:8831/')
 p.wait_for_selector('.dial')
 p.evaluate('macro(0)')
 assert p.locator('#sheet a').first.get_attribute('href').startswith('https://www.federalreserve.gov/')
 p.go_back();p.wait_for_timeout(180)
 before=p.evaluate('[read("watch2"),read("book")]')
 for t in ['300395','300476','002594','002281','01810','00700','META','NVDA','MRVL','AAPL','IBIT']:
  d=json.load(open(base/'data'/f'{t}.json'))
  p.evaluate("""d=>{let t=d.symbol,b=d.daily.at(-1);pack.quotes[t]??={name:t,p:b.close,date:b.time,open:b.open,low:b.low,high:b.high,shares:b.volume,url:d.dailySource};detail(t)}""",d)
  p.wait_for_selector('[data-block=tech] h2')
  if t=='IBIT':
   assert not p.locator('[data-block=fin],.dimensions').count()
  if t=='META':
   p.locator('.jump button').first.click()
   p.locator('#price').fill('100')
   assert '模拟价' in p.locator('.weights').inner_text()
   p.get_by_text('重置',exact=True).first.click()
   assert '现价' in p.locator('.weights').inner_text()
  p.go_back();p.wait_for_selector('dialog[open]',state='hidden')
  print(t,d['daily'][-1]['time'],'OK',flush=True)
 assert p.evaluate('[read("watch2"),read("book")]')==before
 p.evaluate("menu()")
 p.get_by_text('主题',exact=False).first.click()
 p.get_by_text('涨跌颜色',exact=False).first.click()
 p.go_back();p.wait_for_timeout(200)
 p.screenshot(path=str(base/'qa/dark.png'))
 p.evaluate("""async bars=>{const el=document.createElement('section');el.className='tech';sheet.innerHTML='<b>AAPL · 2015–2017 历史交互测试 / Plotly</b>';sheet.append(el);sheet.showModal();await technical(el,{bars,sourceName:'Plotly · AAPL 历史样本',currency:'USD',source:'https://github.com/plotly/datasets/blob/master/finance-charts-apple.csv'},'AAPL')}""",rows)
 p.wait_for_selector('.chart canvas')
 n=len(req)
 for k in ['5D','1M','3M','6M','1Y','3Y','5Y','MAX','6M']:
  p.locator('[data-range="'+k+'"]').click()
 for k in ['周','月','日']:p.locator('[data-period="'+k+'"]').click()
 p.locator('.tech summary').first.click()
 p.locator('[data-ind=BOLL]').click()
 p.locator('.tech summary').first.click()
 p.wait_for_timeout(300)
 c=p.locator('.chart')
 c.scroll_into_view_if_needed()
 box=c.bounding_box()
 x,y=box['x']+box['width']*.5,box['y']+100
 def pixels():return c.screenshot()
 p.mouse.move(x,y);p.wait_for_timeout(250)
 a=pixels()
 print('crosshair',p.locator('.readout').inner_text())
 p.mouse.wheel(0,-450);p.wait_for_timeout(400)
 z=pixels()
 assert a!=z
 p.mouse.down();p.mouse.move(x+180,y,steps=10);p.mouse.up();p.wait_for_timeout(350)
 assert pixels()!=z
 p.mouse.dblclick(x,y);p.wait_for_timeout(300)
 p.screenshot(path=str(base/'qa/chart.png'))
 assert n==len(req)
 print('ranges, periods, zoom, drag, crosshair; new requests',len(req)-n)
 print('errors',errors)
 assert not errors
 b.close()
