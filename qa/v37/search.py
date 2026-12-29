exec(open('qa/ui36/baseline.py').read().split("out={'mode'")[0])
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for w in [390,1440]:
  p=b.new_page(viewport={'width':w,'height':900},service_workers='block')
  calls=[]
  p.on('request',lambda r:calls.append(r.url))
  p.goto('http://127.0.0.1:%d/'%s.server_port)
  p.wait_for_selector('.homeHeader')
  p.evaluate('navigate(1)')
  before=p.evaluate('rank()')
  baseline=json.load(open('qa/ui36/before.json'))
  old=next(r['order'] for r in baseline['checks'] if r['width']==w and r['tab']==1)
  assert before==old
  count=len(calls)
  assert p.locator('#query').input_value()==''
  assert p.locator('#lookup').inner_text()==''
  assert not p.locator('.filters').count()
  for term in ['META','小米','XIAOMI']:
   p.locator('#query').fill(term)
   assert p.locator('#list .stock').count()>0
  p.locator('#query').fill('不存在的证券')
  assert not p.locator('#list .stock').count()
  p.locator('#query').fill('')
  assert p.evaluate('[...document.querySelectorAll("#list .stock")].map(x=>x.dataset.t)')==before
  p.evaluate("detail('META')")
  p.wait_for_selector('[data-lab] summary')
  p.go_back()
  p.wait_for_selector('dialog[open]',state='hidden')
  assert p.locator('#query').input_value()==''
  assert len([u for u in calls[count:] if 'qt.gtimg.cn' in u])==0
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
  print(w,'order/search/clear/back passed')
