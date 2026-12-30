exec(open('qa/ui36/baseline.py').read().split("out={'mode'")[0])
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page(viewport={'width':412,'height':915},service_workers='allow' if len(sys.argv)>1 else 'block');errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 target=sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:%d/'%s.server_port
 p.goto(target,wait_until='domcontentloaded');assert p.evaluate('release')=='3.8.2.1'
 for tab in [0,1,2,3]:
  p.evaluate('navigate(%d)'%tab);p.wait_for_timeout(200)
  assert p.locator('nav button').nth(tab).get_attribute('aria-current')=='page'
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
  if tab==1:
   n=p.locator('#list img.securityBadge');n.evaluate_all('a=>Promise.all(a.map(i=>i.decode()))')
   assert n.count()==26
   assert p.locator('#list .stock').count()==30
   p.screenshot(path='qa/release-patch/'+('site' if len(sys.argv)>1 else 'local')+'-pool.png')
 p.evaluate("detail('ASML')");p.wait_for_selector('dialog[open] .toolbar img.securityBadge')
 logo=p.locator('dialog[open] .toolbar img.securityBadge');assert logo.evaluate('i=>i.naturalWidth')==256
 assert p.locator('.conclusion').is_visible()
 p.wait_for_timeout(400)
 p.screenshot(path='qa/release-patch/'+('site' if len(sys.argv)>1 else 'local')+'-asml.png')
 assert not p.locator('.chart-candlestick,[data-block=technical]').count()
 assert not errors,errors
 if len(sys.argv)>1:
  p.evaluate('navigator.serviceWorker.ready.then(()=>true)')
  p.wait_for_function("async()=> (await caches.keys()).some(k=>k.startsWith('av-382-r1-'))")
  print('active cache',p.evaluate('caches.keys()'))
 print(target,p.evaluate('release'),'pool 26/30; ASML decoded; nav/models/overflow passed')
 json.dump({'url':target,'version':p.evaluate('release'),'logos':26,'pool':30,'ASML':logo.get_attribute('src'),'errors':errors},open('qa/release-patch/'+('online' if len(sys.argv)>1 else 'local')+'.json','w'),indent=2)
