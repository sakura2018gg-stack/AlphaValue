import sys,json,time,pathlib
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]
mode=sys.argv[1]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page(service_workers='block')
 errors=[]; requests=[];sizes=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('request',lambda r:requests.append(r.url))
 p.on('requestfinished',lambda r:sizes.append(r.sizes()['responseBodySize']))
 p.route('**/*',lambda r:r.continue_() if '127.0.0.1' in r.request.url else r.abort())
 def timed(js):
  n=len(requests);s=sum(sizes);t=time.monotonic()
  p.evaluate(js);p.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');elapsed=(time.monotonic()-t)*1000;p.wait_for_timeout(300)
  return [round(elapsed,1),len(requests)-n,sum(sizes)-s]
 for w,h in [(1440,900),(393,852),(375,812),(430,932),(1024,768),(1366,768),(1920,1080)]:
  p.set_viewport_size({'width':w,'height':h})
  p.goto('http://127.0.0.1:8830/');p.wait_for_timeout(450)
  def shot(k):
   if w in (1440,393) or mode=='after' and k in (0,'stock'):p.screenshot(path=str(root/'qa'/f'{mode}-{w}-{k}.png'))
   over=p.evaluate("Math.max(...[document.documentElement,...document.querySelectorAll('dialog[open]')].map(e=>e.scrollWidth-e.clientWidth))")
   if over>1:errors.append([w,k,over])
  shot(0)
  if w==1440:print('load',p.evaluate("performance.getEntriesByType('navigation')[0].loadEventEnd"),len(requests),sum(sizes),flush=True)
  for i in (1,2,3,0):
   ms=p.evaluate("i=>{const t=performance.now();page(i);return performance.now()-t}",i)
   if w==1440:print('page',i,ms)
   if i:shot(i)
  first=timed("detail('META')")
  shot('stock')
  p.reload();p.wait_for_timeout(350)
  if w==1440:print('stock',first,timed("detail('META')"))
  if mode=='after':
   print('viewport',w,h,'OK',flush=True)
   p.evaluate("document.documentElement.toggleAttribute('data-dark',true)")
   if w!=1440:p.evaluate("detail('META')");p.wait_for_timeout(230)
   if w==393:p.screenshot(path=str(root/'qa'/'dark-stock-mobile.png'))
   p.evaluate("if(sheet.open)sheet.close()")
   for i in (1,2,3,0):
    p.evaluate('i=>page(i)',i)
    if w==393:p.screenshot(path=str(root/'qa'/f'dark-{i}.png'))
 print('errors',errors)
 assert not errors
 b.close()
