from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright
from pathlib import Path
import json,re
class H(SimpleHTTPRequestHandler):
 def __init__(self,*a,**kw):super().__init__(*a,directory='public',**kw)
 def log_message(self,*a):pass
s=ThreadingHTTPServer(('127.0.0.1',0),H);Thread(target=s.serve_forever,daemon=True).start();root='http://127.0.0.1:%d/'%s.server_port;out={}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for mode in ['tap','Enter','Tab','corrupt-logo','reduce-mid-flight','real-back']:
  ctx=b.new_context(viewport={'width':390,'height':844},has_touch=True,service_workers='block');p=ctx.new_page();html=Path('public/index.html').read_text()
  if mode=='corrupt-logo':html=re.sub(r'(class="brandOpeningLogo" src=")data:image/png;base64,[^"]+',r'\1data:image/png;base64,broken',html,count=1)
  p.add_init_script("window.__through=0;document.addEventListener('click',e=>{if(e.target.closest('main,nav'))__through++},true)")
  p.route('**/index.html',lambda r:r.fulfill(body=html,content_type='text/html'));p.goto(root+'index.html')
  if mode=='tap':p.locator('#brandOpening').tap(position={'x':20,'y':20})
  if mode in ['Enter','Tab']:p.keyboard.press(mode)
  if mode=='reduce-mid-flight':p.emulate_media(reduced_motion='reduce')
  p.wait_for_selector('#brandOpening',state='detached');assert p.evaluate('__through')==0
  assert not p.locator('main').evaluate('e=>e.inert');assert p.evaluate("document.activeElement?.id!=='brandOpening'")
  if mode=='Enter':assert p.evaluate("document.activeElement.matches('main button,main a,nav button')")
  if mode=='corrupt-logo':assert p.evaluate('__avOpeningMetrics.reason')=='logo-error'
  if mode=='real-back':
   start=p.evaluate('__avOpeningMetrics.startedAt');p.goto(root+'away-not-a-page');p.go_back();p.wait_for_function('window.__avOpeningMetrics?.endedAt!=null');assert p.locator('#brandOpening').count()==0;assert p.evaluate('__avOpeningMetrics.startedAt') in [start,None]
  p.locator('nav button').nth(1).click();assert p.evaluate('__through')==1;assert p.locator('#list .stock').count()==30
  out[mode]={'reason':p.evaluate('__avOpeningMetrics.reason'),'noClickThrough':True,'focusRestored':True,'navigationWorks':True};ctx.close()
 # A real service worker upgrade, preserving isolated book/data canaries.
 ctx=b.new_context(viewport={'width':390,'height':844});p=ctx.new_page();p.goto(root+'seed-not-a-page')
 p.evaluate("""async root=>{localStorage.setItem('av:book',JSON.stringify({positions:{},known:{},canary:'opening-cache'}));let c=await caches.open('av-launch-lift-v2-'+root);await c.put(root,new Response('OLD_A_1400MS'));c=await caches.open('av-v2-data');await c.put(root+'data-canary',new Response('keep-data'))}""",root)
 before=p.evaluate("localStorage.getItem('av:book')");p.goto(root);p.evaluate('navigator.serviceWorker.ready.then(()=>true)');p.wait_for_function("async()=> (await caches.keys()).some(k=>k.startsWith('av-launch-02-r1-'))");p.wait_for_function('navigator.serviceWorker.controller!==null')
 assert p.evaluate("localStorage.getItem('av:book')")==before;assert p.evaluate("root=>caches.has('av-launch-lift-v2-'+root)",root) is False
 assert p.evaluate("root=>caches.open('av-v2-data').then(c=>c.match(root+'data-canary')).then(r=>r.text())",root)=='keep-data'
 p.reload();p.wait_for_function('__avOpeningMetrics?.endedAt!=null');assert p.evaluate('__avOpeningMetrics.version')=='launch-02-r1';assert p.evaluate('__avOpeningMetrics.reason')=='document-restore';assert 'brandArrive' not in p.content()
 ctx.set_offline(True);offline=ctx.new_page();offline.goto(root,wait_until='domcontentloaded');offline.wait_for_function('__avOpeningMetrics?.reason==="complete"');assert offline.locator('nav button').count()==4;assert not offline.locator('main').evaluate('e=>e.inert');assert offline.evaluate("localStorage.getItem('av:book')")==before
 out['cache-offline']={'oldStaticRemoved':True,'bookBytesPreserved':True,'dataCachePreserved':True,'offlineNewDocumentOpening':offline.evaluate('__avOpeningMetrics.version'),'offlineReason':offline.evaluate('__avOpeningMetrics.reason')};ctx.close()
 Path('qa/launch-02-r1/cache-focus.json').write_text(json.dumps(out,ensure_ascii=False,indent=2));print('Real cache update/offline cold document, immutable canaries, real back, tap/keys focus and no click-through passed')
