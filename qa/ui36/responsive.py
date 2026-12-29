exec(open('qa/ui36/baseline.py').read().split("out={'mode'")[0])
import pathlib
out={'errors':[],'checks':[],'device':'Chromium simulated; iQOO 13 not connected'}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for w,h in [(360,800),(390,844),(412,915),(430,932),(915,412),(1440,900)]:
  p=b.new_page(viewport={'width':w,'height':h},device_scale_factor=3 if w<500 else 1,has_touch=w<1000,service_workers='block',reduced_motion='reduce')
  p.on('pageerror',lambda e:out['errors'].append(str(e)))
  p.set_default_timeout(4000)
  p.goto('http://127.0.0.1:%d/'%s.server_port)
  p.wait_for_selector('.dial')
  def snap(name):
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),(w,name)
   if p.locator('dialog[open]').count():
    assert p.evaluate('[...document.querySelectorAll("dialog[open]")].every(d=>d.scrollWidth<=d.clientWidth+1)'),(w,name,'dialog')
   p.screenshot(path='qa/ui36/final-%s-%s.png'%(w,name))
   out['checks'].append([w,h,name])
  for i in range(4):p.evaluate('(i)=>navigate(i)',i);snap('tab'+str(i))
  p.evaluate('menu()');snap('settings')
  p.go_back();p.wait_for_selector('dialog[open]',state='hidden')
  p.evaluate('tradePanel()');snap('trades')
  p.go_back();p.wait_for_selector('dialog[open]',state='hidden')
  p.evaluate('detail("META")');p.wait_for_selector('[data-lab] summary')
  snap('detail')
  p.evaluate('document.querySelectorAll("#sheet details").forEach(d=>d.open=true)')
  snap('expanded')
  p.go_back();p.wait_for_selector('dialog[open]',state='hidden')
  p.evaluate('navigate(0)')
  p.wait_for_selector('.dial')
  p.evaluate('macro(0)');snap('news')
  assert not out['errors'],out['errors']
  p.close()
open('qa/ui36/responsive.json','w').write(json.dumps(out,ensure_ascii=False,indent=2))
print(len(out['checks']),'views passed')
