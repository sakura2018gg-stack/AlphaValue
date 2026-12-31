from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright
import json,sys
class H(SimpleHTTPRequestHandler):
 def __init__(self,*a,**kw):super().__init__(*a,directory='/workspace/scratch/release3825/public',**kw)
 def log_message(self,*a):pass
s=ThreadingHTTPServer(('127.0.0.1',0),H);Thread(target=s.serve_forever,daemon=True).start();mode='online' if len(sys.argv)>1 else 'local';url=sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:%d/'%s.server_port
out=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for width in [390,1366]:
  p=b.new_page(viewport={'width':width,'height':844},service_workers='block',reduced_motion='reduce');errors=[];calls=[]
  p.on('pageerror',lambda e:errors.append(str(e)));p.on('request',lambda r:calls.append(r.url));p.route('**/data/*.json*',lambda route:route.fulfill(json={'symbol':route.request.url.split('/data/')[1].split('.json')[0],'reports':[],'offline':True}))
  p.goto(url);p.wait_for_selector('#brandOpening',state='detached');assert p.evaluate('release')=='3.8.2.5';assert p.evaluate('Object.keys(researchSupplement.records).length')==28
  p.evaluate('navigate(1)')
  for t,unit in [('GOOG','亿美元'),('ASML','亿欧元'),('SKHY','亿韩元')]:
   p.evaluate('(t)=>detail(t)',t);p.wait_for_selector('dialog[open] [data-block=fin] .plot',state='attached');f=p.locator('dialog[open] [data-block=fin]');f.locator('xpath=..').locator('summary').first.click();f.scroll_into_view_if_needed();assert unit in f.inner_text();assert f.locator('details.ledger').get_attribute('open') is None
   count=len(calls);f.locator('[data-tab="0"]').click();p.wait_for_timeout(70);assert len(calls)==count;assert p.evaluate('document.documentElement.scrollWidth<=innerWidth');p.screenshot(path='qa/release3825/'+mode+'-'+t+'-'+str(width)+'.png');out.append({'width':width,'symbol':t,'unit':unit,'financialFallback':True,'tabRequests':0,'tableCollapsed':True});p.go_back();p.wait_for_selector('dialog[open]',state='hidden')
  assert not errors,errors
  p.close()
 json.dump(out,open('qa/release3825/'+mode+'-financial.json','w'),ensure_ascii=False,indent=2);print(mode,'version, 28 embedded histories, native USD/EUR/KRW financial fallbacks, collapsed tables and local tab switching passed')
