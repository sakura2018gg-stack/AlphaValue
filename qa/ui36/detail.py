exec(open('qa/ui36/baseline.py').read().split("out={'mode'")[0])
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for w in [390,1440]:
  p=b.new_page(viewport={'width':w,'height':900},service_workers='block')
  errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.goto('http://127.0.0.1:%d/'%s.server_port)
  p.wait_for_selector('.dial')
  p.route('https://qt.gtimg.cn/**',lambda route:route.abort())
  p.evaluate("async()=>{watch.cache.IBIT={day:today(),quote:{name:'比特币ETF',date:today(),p:50,previous:49,change:2.04,tier:'B',url:'https://qt.gtimg.cn/q=usIBIT'}};await addSymbol('IBIT')}")
  for t in ['META','600036','IBIT']:
   p.evaluate('(t)=>detail(t)',t)
   p.wait_for_selector('[data-lab] summary')
   p.wait_for_timeout(100)
   assert not p.locator('dialog[open] .headline').count()
   assert p.locator('dialog[open] .thesis').count()==1
   assert p.locator('dialog[open] .pricehero').count()==1
   assert p.locator('dialog[open] .briefGrid').count()==1
   box=p.locator('dialog[open] .briefGrid').bounding_box()
   assert box['y']+box['height']<900,box
   assert p.evaluate('sheet.scrollWidth<=sheet.clientWidth+1')
   order=p.evaluate('[...sheet.children].map(x=>x.dataset.block||x.hasAttribute("data-lab")&&"lab").filter(Boolean)')
   assert order.index('tech')<order.index('price')<order.index('lab')<order.index('stories')<order.index('basis'),order
   assert p.locator('dialog[open] .securityBadge').count()==1
   if t!='IBIT':assert order.index('lab')<order.index('rating')<order.index('fin')
   p.go_back();p.wait_for_selector('dialog[open]',state='hidden')
  assert not errors,errors
  print(w,'first screen, order and retained evidence passed')
