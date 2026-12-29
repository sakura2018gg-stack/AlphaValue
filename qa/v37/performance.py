from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright
import json
out={}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for mode,directory in [('before','../scratch/v37-before/public'),('after','public')]:
  class H(SimpleHTTPRequestHandler):
   def __init__(self,*a,**kw):super().__init__(*a,directory=directory,**kw)
   def log_message(self,*a):pass
  s=ThreadingHTTPServer(('127.0.0.1',0),H);Thread(target=s.serve_forever,daemon=True).start()
  p=b.new_page(viewport={'width':390,'height':844},service_workers='block')
  p.goto('http://127.0.0.1:%d/'%s.server_port)
  p.wait_for_selector('nav button')
  p.evaluate("detail('META')")
  p.wait_for_selector('[data-lab] summary')
  p.wait_for_timeout(400)
  p.go_back();p.wait_for_selector('dialog[open]',state='hidden')
  p.evaluate("detail('META')")
  p.wait_for_selector('[data-lab] summary')
  out[mode]=p.evaluate('({resources:performance.getEntriesByType("resource").map(x=>({name:x.name.split("/").pop(),bytes:x.encodedBodySize})),document:performance.getEntriesByType("navigation")[0].encodedBodySize,loadMs:performance.getEntriesByType("navigation")[0].loadEventEnd,counts})')
  p.close();s.shutdown()
open('qa/v37/performance.json','w').write(json.dumps(out,ensure_ascii=False,indent=2))
for k,x in out.items():print(k,len(x['resources']),x['document']+sum(r['bytes'] for r in x['resources']),x['loadMs'],x['counts'])
assert len(out['after']['resources'])<=len(out['before']['resources'])
