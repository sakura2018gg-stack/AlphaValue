from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright
import json,sys
online=len(sys.argv)>1
class H(SimpleHTTPRequestHandler):
 def __init__(self,*a,**kw):super().__init__(*a,directory='/workspace/scratch/release382/public',**kw)
 def log_message(self,*a):pass
s=ThreadingHTTPServer(('127.0.0.1',0),H);Thread(target=s.serve_forever,daemon=True).start()
url=sys.argv[1] if online else 'http://127.0.0.1:%d/'%s.server_port
out={}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for width in [390,1366]:
  p=b.new_page(viewport={'width':width,'height':900});p.set_default_timeout(10000);errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.add_init_script("""window.bootObserved={seen:false,removed:false};new MutationObserver(rows=>{for(const r of rows){for(const n of r.addedNodes)if(n.id==='brandOpening')bootObserved.seen=true;for(const n of r.removedNodes)if(n.id==='brandOpening')bootObserved.removed=true}}).observe(document,{childList:true,subtree:true});localStorage.setItem('av:privacy','false');""")
  p.goto(url,wait_until='domcontentloaded');assert p.evaluate('release')=='3.8.2.2'
  p.wait_for_selector('#brandOpening',state='detached')
  assert p.evaluate('bootObserved.seen && bootObserved.removed')
  assert p.evaluate('privacy') is True
  assert not p.locator('main>header').count()
  assert [t.strip() for t in p.locator('nav button').all_text_contents()]==['今日','股票池','持仓','我的']
  for tab in [0,1,2,3]:
   p.evaluate('navigate(%d)'%tab);p.wait_for_timeout(250)
   assert p.locator('nav button').nth(tab).get_attribute('aria-current')=='page'
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
  p.get_by_role('tab',name='偏好设置').click();assert p.get_by_role('button',name='说明手册').count()
  p.get_by_role('tab',name='投资复盘').click();assert p.locator('.reviewCount').count()
  p.evaluate('navigate(0)');assert p.locator('.quoteFooter').count()==1
  p.evaluate('navigate(1)');images=p.locator('#list img.securityBadge');images.evaluate_all('a=>Promise.all(a.map(i=>i.decode()))');assert images.count()==29
  assert p.locator('#list .stock').count()==30
  p.evaluate("detail('ABBV')");p.wait_for_timeout(350)
  i=p.locator('dialog[open] .toolbar img.securityBadge');assert i.evaluate('i=>i.naturalWidth')==256
  p.screenshot(path='qa/release3822/'+('online' if online else 'local')+'-'+str(width)+'-detail.png')
  p.go_back();p.wait_for_selector('dialog[open]',state='hidden');p.wait_for_timeout(300)
  # Isolated synthetic position exercises privacy only, no real transaction/import.
  p.evaluate("book={positions:{QA:'META'},known:{'QA:META':{qty:1,currency:'USD',cost:null}}};navigate(2)")
  assert p.locator('.amountEye').get_attribute('aria-label')=='显示金额'
  assert p.locator('.assets .big').inner_text()=='••••••'
  p.screenshot(path='qa/release3822/'+('online' if online else 'local')+'-'+str(width)+'-privacy.png')
  p.locator('.amountEye').click();p.evaluate('navigate(1);navigate(2)');assert p.locator('.amountEye').get_attribute('aria-label')=='隐藏金额'
  p.evaluate('concealAmounts()');assert p.locator('.amountEye').get_attribute('aria-label')=='显示金额'
  p.evaluate('navigator.serviceWorker.ready.then(()=>true)')
  p.wait_for_function("async()=> (await caches.keys()).some(k=>k.startsWith('av-3822-release-'))")
  assert not errors,errors
  out[width]={'version':p.evaluate('release'),'boot':p.evaluate('bootObserved'),'logos':29,'pool':30,'cache':p.evaluate('caches.keys()'),'privacyDefaultHidden':True,'errors':errors}
  print(width,'A/navigation/privacy/settings/footer/logos29/30 passed',flush=True);p.close()
json.dump(out,open('qa/release3822/'+('online' if online else 'local')+'.json','w'),indent=2)
