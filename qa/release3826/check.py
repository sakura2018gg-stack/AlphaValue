from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from pathlib import Path
from playwright.sync_api import sync_playwright
import json,sys
class H(SimpleHTTPRequestHandler):
 def __init__(self,*a,**kw):super().__init__(*a,directory='public',**kw)
 def log_message(self,*a):pass
s=ThreadingHTTPServer(('127.0.0.1',0),H);Thread(target=s.serve_forever,daemon=True).start();url=sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:%d/'%s.server_port;mode='online' if len(sys.argv)>1 else 'local';out=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for width in [390,1366]:
  ctx=b.new_context(viewport={'width':width,'height':844},service_workers='block');p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.goto(url,wait_until='domcontentloaded');p.wait_for_function('window.__avOpeningMetrics?.reason==="complete"');m=p.evaluate('__avOpeningMetrics');assert m['version']=='launch-02-r1';assert 2100<m['endedAt']-m['startedAt']<2400;assert p.evaluate('release')=='3.8.2.6';assert not p.locator('main').evaluate('e=>e.inert');assert p.locator('nav button').count()==4
  p.screenshot(path='qa/release3826/'+mode+'-home-'+str(width)+'.png');p.evaluate('navigate(1)');order=p.locator('#list .stock').evaluate_all('a=>a.map(x=>x.dataset.t)');assert len(order)==30
  for t in order:
   p.evaluate('(t)=>detail(t)',t);box=p.locator('dialog[open] [data-philosophy]');assert box.locator('h2').inner_text()=='投资理念分析';assert box.locator('.researchRow').count()>0;assert p.evaluate('document.documentElement.scrollWidth<=innerWidth');assert not p.locator('dialog[open] [data-block=rating]').count()
   if t=='META':p.screenshot(path='qa/release3826/'+mode+'-META-'+str(width)+'.png')
   p.evaluate("document.querySelector('dialog[open]').close()")
  assert not errors,errors;out.append({'width':width,'release':p.evaluate('release'),'opening':m,'poolCount':len(order),'philosophyAll30':True,'errors':errors});ctx.close()
 Path('qa/release3826/'+mode+'.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n');print(mode,'2 viewports, new opening, 30 philosophy boards, no errors passed')
