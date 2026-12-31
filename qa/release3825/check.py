from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright
import json,sys
class H(SimpleHTTPRequestHandler):
 def __init__(self,*a,**kw):super().__init__(*a,directory='/workspace/scratch/release3825/public',**kw)
 def log_message(self,*a):pass
s=ThreadingHTTPServer(('127.0.0.1',0),H);Thread(target=s.serve_forever,daemon=True).start()
url=sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:%d/'%s.server_port
mode='online' if len(sys.argv)>1 else 'local'

with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);out=[]
 for width in [390,1366]:
  p=b.new_page(viewport={'width':width,'height':844},service_workers='block',reduced_motion='reduce');errors=[];calls=[]
  p.on('pageerror',lambda e:errors.append(str(e)));p.on('request',lambda r:calls.append(r.url))
  p.goto(url);p.wait_for_selector('#brandOpening',state='detached');p.evaluate('navigate(1)')
  assert p.evaluate('release')=='3.8.2.5';assert p.evaluate('uEnabled()');order=p.locator('#list .stock').evaluate_all('a=>a.map(x=>x.dataset.t)');assert len(order)==30
  assert order==p.evaluate('uPoolOrder')
  p.locator('#query').fill('META');p.locator('#query').fill('');assert p.locator('#list .stock').evaluate_all('a=>a.map(x=>x.dataset.t)')==order
  for t in order:
   p.evaluate('(t)=>detail(t)',t);p.wait_for_selector('dialog[open] [data-lab] h2')
   expected=p.evaluate('(t)=>evaluate(pack,t)',t)
   text=p.locator('dialog[open]').inner_text();assert expected['decision'] in text
   assert not p.locator('dialog[open] [data-block=rating]').count()
   assert p.locator('dialog[open] [data-lab] .researchRow').count()==len(expected['revision']['enabled'])
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
   summaries=p.locator('dialog[open] [data-lab] .researchRow summary')
   if summaries.count():
    summaries.first.click();p.wait_for_timeout(90);before=len(calls);summaries.first.click();p.wait_for_timeout(50);assert len(calls)==before
   if t in ['META','600036','300124','DELL']:
    p.screenshot(path='qa/release3825/'+mode+'-'+t+'-'+str(width)+'.png')
   out.append({'width':width,'symbol':t,'version':expected['modelVersion'],'decision':expected['decision'],'modules':expected['revision']['enabled'],'score':expected['score']})
   p.go_back();p.wait_for_selector('dialog[open]',state='hidden')
  assert p.locator('#list .stock').evaluate_all('a=>a.map(x=>x.dataset.t)')==order
  for tab in [0,1,2,3,1]:
   p.evaluate('(i)=>navigate(i)',tab);assert p.locator('nav button[aria-current=page]').count()==1
  assert not errors,errors
  out.append({'width':width,'errors':errors,'requests':len(calls),'externalRequests':[u for u in calls if not u.startswith('http://127.0.0.1:')]})
  p.close()
 json.dump(out,open('qa/release3825/'+mode+'.json','w'),ensure_ascii=False,indent=2)
 print('30 securities x 390/1366: active version, visible conclusions/modules, stable order, search/back/nav, local folds and no overflow passed')
