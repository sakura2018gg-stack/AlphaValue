from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright
from pathlib import Path
import json,sys
class H(SimpleHTTPRequestHandler):
 def __init__(self,*a,**kw):super().__init__(*a,directory='public',**kw)
 def log_message(self,*a):pass
 def do_GET(self):
  if self.path=='/before.html':
   body=Path('private/philosophy-before.html').read_bytes();self.send_response(200);self.send_header('Content-Type','text/html; charset=utf-8');self.end_headers();self.wfile.write(body)
  else:super().do_GET()
s=ThreadingHTTPServer(('127.0.0.1',0),H);Thread(target=s.serve_forever,daemon=True).start();root='http://127.0.0.1:%d/'%s.server_port
out=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for width in [390,1366]:
  pages={};outer={};shots={}
  for mode,path in [('before','before.html'),('after','')]:
   p=b.new_page(viewport={'width':width,'height':844},service_workers='block',reduced_motion='reduce');errors=[];calls=[]
   p.on('pageerror',lambda e:errors.append(str(e)));p.on('request',lambda r:calls.append(r.url))
   def data(route):
    t=route.request.url.split('/data/')[1].split('.json')[0];file=Path('public/data')/(t+'.json');route.fulfill(json=json.loads(file.read_text()) if file.exists() else {'symbol':t,'reports':[]})
   p.route('**/data/*.json*',data);p.goto(root+path);p.wait_for_selector('#brandOpening',state='detached');p.evaluate('navigate(1)');order=p.locator('#list .stock').evaluate_all('rs=>rs.map(r=>r.dataset.t)');assert len(order)==30
   targets=order if mode=='after' and '--targeted' not in sys.argv else ['META','600036','DELL','ALAB']
   for t in targets:
    p.evaluate('(t)=>detail(t)',t);p.wait_for_selector('dialog[open] [data-lab] h2');p.wait_for_function("document.querySelector('dialog[open] [data-lab]').data?.symbol === "+json.dumps(t))
    if mode=='after':
     box=p.locator('dialog[open] [data-philosophy]');assert box.locator('h2').inner_text()=='投资理念分析'
     expected=p.evaluate("t=>AVPhilosophy.calculate(t,evaluate(pack,t),uModelInputs.records[t],philosophyEvidence,document.querySelector('dialog[open] [data-lab]').data,Date.now(),uModelConfig,AVLab,pack.quotes[t]).methods",t)
     assert box.locator('.researchRow').count()==sum(m['enabled'] for m in expected)
     for m in expected:
      row=box.locator('[data-method='+m['key']+']');assert row.count()==1
      if m['enabled']:
       assert row.get_attribute('open') is None
       assert row.locator('summary b').inner_text()==m['name'];assert row.locator('summary span').inner_text()==m['judgement'];assert row.locator('summary small').inner_text()==m['reason']
       count=len(calls);row.locator('summary').click();assert '支持证据' in row.inner_text() and '主要反证' in row.inner_text();row.locator('summary').click();p.wait_for_timeout(30);assert len(calls)==count
      else:assert '未启用' in row.inner_text()
     assert not p.locator('dialog[open] [data-block=rating]').count()
     assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
     out.append({'width':width,'symbol':t,'enabled':[m['key'] for m in expected if m['enabled']],'disabled':[m['key'] for m in expected if not m['enabled']],'requestsOnExpand':0})
    if t in ['META','600036','DELL','ALAB']:
     outside=p.evaluate("()=>{let n=document.querySelector('dialog[open]').cloneNode(true);n.querySelector('[data-lab]').innerHTML='';return n.innerHTML}")
     if mode=='before':outer[t]=outside
     else:assert outside==outer[t],t+' outside-board markup changed'
     p.locator('dialog[open] [data-lab]').scroll_into_view_if_needed();p.screenshot(path='qa/philosophy/'+mode+'-'+t+'-'+str(width)+'.png')
     if mode=='after':
      row=p.locator('dialog[open] [data-philosophy] .researchRow').first;row.locator('summary').click();p.screenshot(path='qa/philosophy/expanded-'+t+'-'+str(width)+'.png');row.locator('summary').click()
    p.go_back();p.wait_for_selector('dialog[open]',state='hidden')
   assert p.locator('#list .stock').evaluate_all('rs=>rs.map(r=>r.dataset.t)')==order
   assert not errors,errors
   out.append({'mode':mode,'width':width,'errors':errors,'requests':len(calls),'externalRequests':[u for u in calls if not u.startswith(root)]});p.close()
 json.dump(out,open('qa/philosophy/'+('browser-targeted.json' if '--targeted' in sys.argv else 'browser.json'),'w'),ensure_ascii=False,indent=2)
 print(str(sum('symbol' in r for r in out))+' detail viewport checks: independent summaries, evidence and counterevidence, local folds, no overflow, stable pool; outside-board detail DOM unchanged for 4 sample types passed')
