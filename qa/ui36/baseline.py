from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright
import json,sys
class H(SimpleHTTPRequestHandler):
 def __init__(self,*a,**kw):super().__init__(*a,directory='public',**kw)
 def log_message(self,*a):pass
s=ThreadingHTTPServer(('127.0.0.1',0),H);Thread(target=s.serve_forever,daemon=True).start()
out={'mode':sys.argv[1],'checks':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for w in [390,1440]:
  p=b.new_page(viewport={'width':w,'height':900},service_workers='block')
  p.on('pageerror',lambda e:out['errors'].append(str(e)))
  p.goto('http://127.0.0.1:%d/'%s.server_port)
  p.wait_for_selector('.dial')
  for i in range(4):
   p.evaluate('(i)=>page(i)',i)
   p.screenshot(path='qa/ui36/%s-%s-%s.png'%(sys.argv[1],w,i))
   out['checks'].append(p.evaluate('({width:innerWidth,tab:j,overflow:document.documentElement.scrollWidth>innerWidth,chars:view.innerText.length,order:[...document.querySelectorAll(".stock")].map(x=>x.dataset.t)})'))
  p.evaluate("detail('META')")
  p.wait_for_selector('[data-lab] summary')
  p.screenshot(path='qa/ui36/%s-%s-detail.png'%(sys.argv[1],w))
  out['checks'].append(p.evaluate('({width:innerWidth,tab:"detail",overflow:sheet.scrollWidth>sheet.clientWidth,chars:sheet.innerText.length})'))
  out.setdefault('resources',[]).append(p.evaluate('performance.getEntriesByType("resource").map(x=>({name:x.name.split("/").pop(),bytes:x.encodedBodySize}))'))
open('qa/ui36/'+sys.argv[1]+'.json','w').write(json.dumps(out,ensure_ascii=False,indent=2))
assert not out['errors'],out['errors']
