exec(open('qa/ui36/baseline.py').read().split("out={'mode'")[0])
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for w in [390,1440]:
  p=b.new_page(viewport={'width':w,'height':900},service_workers='block')
  errors=[];requests=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.on('request',lambda r:requests.append(r.url))
  p.goto('http://127.0.0.1:%d/'%s.server_port)
  p.wait_for_selector('.dial')
  p.evaluate('filter22.days=60;drawEvents()')
  p.evaluate('scrollTo(0,180)')
  y=p.evaluate('scrollY')
  count=len(requests)
  for i in range(6):
   p.evaluate('(i)=>macro(i)',i)
   assert p.locator('.newsDetail > *').count()==4
   assert p.locator('.newsDetail h3').inner_text()!='中文译文待核验'
   assert p.locator('.newsDetail a').first.get_attribute('href').startswith('https://www.federalreserve.gov/')
   p.go_back()
   p.wait_for_selector('dialog[open]',state='hidden')
   assert p.evaluate('scrollY')==y
  assert len(requests)==count and not errors
  p.screenshot(path='qa/ui36/g05-'+str(w)+'.png')
  print(w,'six details, return position and zero requests passed')
