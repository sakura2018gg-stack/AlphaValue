exec(open('qa/ui36/baseline.py').read().split("out={'mode'")[0])
out=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for w in [360,390,412,430,915,1440]:
  p=b.new_page(viewport={'width':w,'height':900},service_workers='block')
  err=[];p.on('pageerror',lambda e:err.append(str(e)))
  p.goto('http://127.0.0.1:%d/'%s.server_port)
  p.wait_for_selector('.homeHeader')
  p.screenshot(path='qa/v37/after-home-'+str(w)+'.png')
  assert p.locator('nav button').count()==3
  assert not p.locator('#pulse,.dial,.marketbox').count()
  assert '全球财经' not in p.locator('body').inner_text()
  for tab in [1,2,0]:
   p.evaluate('(i)=>navigate(i)',tab)
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
  p.evaluate("book={positions:{qa:'META'},known:{META:{qty:2,currency:'USD'}}};privacy=false;save('fx',[7,.9]);page(0)")
  assert p.locator('.assetHero').count()==1
  p.evaluate("book=null;page(0)")
  assert p.locator('.assetHero').count()==0
  p.evaluate("detail('META')")
  p.wait_for_selector('[data-lab] summary')
  assert p.locator('.thesis').count()==0
  text=p.locator('dialog[open]').inner_text()
  assert not any(v in text for v in ['MACD','布林线','技术趋势','投资逻辑','行情可能延迟']),text
  assert '历史判断与复盘' in p.locator('[data-block=stories]').inner_text()
  assert p.evaluate('sheet.scrollWidth<=sheet.clientWidth+1')
  assert not err,err
  out.append({'width':w,'errors':err,'navigation':3,'resources':p.evaluate('performance.getEntriesByType("resource").map(r=>({name:r.name.split("/").pop(),bytes:r.encodedBodySize}))')})
open('qa/v37/check.json','w').write(json.dumps(out,ensure_ascii=False,indent=2))
print('3 navigation, clean home/detail, retained history and no script errors passed')
