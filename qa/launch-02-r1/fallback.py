from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright
from pathlib import Path
import json
class H(SimpleHTTPRequestHandler):
 def __init__(self,*a,**kw):super().__init__(*a,directory='public',**kw)
 def log_message(self,*a):pass
s=ThreadingHTTPServer(('127.0.0.1',0),H);Thread(target=s.serve_forever,daemon=True).start();root='http://127.0.0.1:%d/'%s.server_port;out={}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for mode in ['reduced','no-api','throw-api','reject-ready','stalled-ready','no-raf','init-error','explicit-fail','background','freeze']:
  ctx=b.new_context(viewport={'width':390,'height':844},service_workers='block',reduced_motion='reduce' if mode=='reduced' else 'no-preference');p=ctx.new_page();p.set_default_timeout(8000)
  p.add_init_script("localStorage.setItem('av:book',JSON.stringify({positions:{},known:{},canary:'launch02'}));")
  p.add_init_script('window.__nativeAnimate=Element.prototype.animate');
  if mode=='no-api':p.add_init_script('Element.prototype.animate=undefined')
  if mode=='throw-api':p.add_init_script('Element.prototype.animate=()=>{throw Error("simulated animation API failure")}')
  if mode in ['reject-ready','stalled-ready']:
   ready='Promise.reject(Error("simulated ready rejection"))' if mode=='reject-ready' else 'new Promise(()=>{})'
   p.add_init_script('Element.prototype.animate=()=>({ready:'+ready+',finished:new Promise(()=>{}),cancel(){}})')
  if mode=='no-raf':p.add_init_script('window.requestAnimationFrame=()=>0')
  html=Path('public/index.html').read_text()
  if mode=='init-error':html=html.replace('refreshAdded();startWorker()','throw Error("simulated post-render init failure")')
  p.route('**/index.html',lambda r:r.fulfill(body=html,content_type='text/html'));p.goto(root+'index.html',wait_until='domcontentloaded')
  if mode=='explicit-fail':p.evaluate('__avOpening?.fail()')
  if mode=='background':p.evaluate("Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'));Object.defineProperty(document,'hidden',{configurable:true,get:()=>false});document.dispatchEvent(new Event('visibilitychange'))")
  if mode=='freeze':p.evaluate("document.dispatchEvent(new Event('freeze'))")
  if mode=='stalled-ready':
   elapsed=p.evaluate('performance.now()-__avOpeningMetrics.setupAt');p.wait_for_timeout(max(0,2500-elapsed));assert p.locator('#brandOpening').is_visible(),'old 2.3/2.4s cutoff must not remain'
  p.wait_for_selector('#brandOpening',state='detached');m=p.evaluate('__avOpeningMetrics');assert not p.locator('main').evaluate('e=>e.inert');assert p.evaluate("document.getAnimations().filter(a=>a.id.startsWith('av-launch-02-')).length")==0
  expected={'reduced':'reduced-motion','no-api':'animation-unavailable','throw-api':'opening-error','reject-ready':'animation-error','stalled-ready':'watchdog','no-raf':'complete','init-error':'script-error','explicit-fail':'init-error','background':'background','freeze':'background'}[mode];assert m['reason']==expected,(mode,m)
  assert p.evaluate("JSON.parse(localStorage.getItem('av:book')).canary")=='launch02';p.evaluate('()=>{Element.prototype.animate=window.__nativeAnimate}');p.evaluate('navigate(1);navigate(0)');assert not p.locator('#brandOpening').count();out[mode]=m;ctx.close()
 for width,height,font,dark in [(320,568,16,False),(390,600,32,False),(1366,768,16,False),(390,844,16,True)]:
  ctx=b.new_context(viewport={'width':width,'height':height},service_workers='block');p=ctx.new_page();p.add_init_script("localStorage.setItem('av:dark',"+json.dumps('true' if dark else 'false')+");document.addEventListener('DOMContentLoaded',()=>document.documentElement.style.fontSize='"+str(font)+"px')");p.goto(root);p.wait_for_function('__avOpeningMetrics?.startedAt!=null');p.wait_for_timeout(1450)
  rect=p.locator('.brandOpeningInner').bounding_box();assert rect['x']>=0 and rect['x']+rect['width']<=width+1 and rect['y']+rect['height']<=height
  p.screenshot(path='qa/launch-02-r1/layout-'+str(width)+'-'+str(height)+'-'+str(font)+('-dark' if dark else '')+'.png');p.wait_for_selector('#brandOpening',state='detached');out['layout-'+str(width)+'-'+str(font)+str(dark)]={'passed':True};ctx.close()
 Path('qa/launch-02-r1/fallback.json').write_text(json.dumps(out,ensure_ascii=False,indent=2));print('10 failure/lifecycle modes, old-cutoff removal beyond 2500ms, animation cleanup, canaries and 4 layouts passed')
