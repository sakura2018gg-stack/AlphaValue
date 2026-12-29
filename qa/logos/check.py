# AV_LOGO_QA=1 node build.cjs public/latest.json && AV_LOGO_QA=1 node publish.cjs
exec(open('qa/ui36/baseline.py').read().split("out={'mode'")[0])
from pathlib import Path
from PIL import Image
from inventory import inventory
out=Path('qa/logos')
url='http://127.0.0.1:%d/AlphaValue/'%s.server_port
H.translate_path=lambda self,path:SimpleHTTPRequestHandler.translate_path(self,path.replace('/AlphaValue/','/',1))
personal='--personal' in sys.argv
if personal:
 url='http://127.0.0.1:8832/'
 out=out/'personal'
 out.mkdir(exist_ok=True)
db=json.load(open('assets/logos/audit.json'))
assert set(inventory())<=set(db)
files=[v['normalized'] for v in db.values() if v['normalized'] and (not personal or v.get('personal'))]
for f in files:
 im=Image.open(f if personal else 'public/'+f)
 assert im.size==(256,256) and im.mode=='RGB'
report={}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for w in [360,390,412,430,915,1440]:
  p=b.new_page(viewport={'width':w,'height':915},service_workers='block')
  err=[];external=[]
  p.on('pageerror',lambda e:err.append(str(e)))
  p.on('request',lambda r:external.append(r.url) if r.resource_type=='image' and r.url.startswith('http') and not r.url.startswith(url) else None)
  p.goto(url);p.wait_for_selector('.homeHeader')
  def check(label,size,selector='body'):
   n=p.locator(selector+' img.securityBadge')
   n.evaluate_all('a=>Promise.all(a.map(x=>x.decode()))')
   assert n.evaluate_all("""(a,s)=>a.every(x=>{let c=getComputedStyle(x);return x.naturalWidth===256 && x.width===s && x.height===s && c.borderRadius==='20%' && c.padding==='0px' && c.borderWidth==='0px' && c.boxShadow==='none'})""",size),label
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
   report.setdefault(w,{})[label]=n.count()
   if w in [412,1440]:p.wait_for_timeout(350);p.screenshot(path=str(out/(label+str(w)+'.png')))
  check('home',40)
  report[w]['homeList']=p.locator('.stock').evaluate_all('a=>a.map(x=>x.dataset.t)')
  report[w]['homeLogoBytes']=p.evaluate('performance.getEntriesByType("resource").filter(e=>e.name.includes("/logos/")).reduce((n,x)=>n+x.encodedBodySize,0)')
  p.evaluate('navigate(1)')
  check('pool',36)
  report[w]['poolRows']=p.locator('#list .stock').count()
  assert p.evaluate('''Array.from(document.querySelectorAll(".stock")).every(el=>{
   const id=el.dataset.t,key=['CN','US','HK'][marketOf(id)]+':'+id
   return (el.querySelector('img')?.dataset.security||null)===(brandFiles[key]?key:null)
  })''')
  report[w]['sameOrigin']=not external
  assert p.evaluate("Array.from(document.querySelectorAll('#list .stock'),x=>x.dataset.t).join()==rank().join()")
  p.fill('#query','META');p.evaluate('draw()');check('search',36)
  p.fill('#query','TSLA');p.evaluate('draw()');check('lookup',32,'#lookup')
  p.evaluate("book={positions:{qa:'META'},known:{META:{qty:2,cost:10,name:'Meta',currency:'USD'}}};privacy=false;save('fx',[7,.9]);navigate(2)")
  check('holdings',32,'.metric')
  p.evaluate('tradePanel()')
  p.set_input_files('#csv24',{'name':'qa.csv','mimeType':'text/csv','buffer':b'account,market,symbol,time,side,quantity,price,currency,fee,id,position\nqa,US,META,2026-01-05,B,2,10,USD,0,123,'+'长期'.encode()})
  p.wait_for_selector('#preview24 img',state='attached',timeout=2500)
  check('trades',32,'#preview24')
  p.evaluate('sheet.close();openJournal()');check('journal',32,'dialog[open]')
  p.evaluate("sheet.close();detail('META')")
  p.wait_for_selector('[data-lab] summary');check('detail',48,'dialog[open] .toolbar')
  assert p.evaluate('sheet.scrollWidth<=sheet.clientWidth+1')
  assert not err and not external,(err,external)
  p.evaluate("sheet.close();document.body.innerHTML=Object.keys(brandFiles).map(k=>securityBadge(k.split(':')[1])).join('')")
  check('all',32)
  assert report[w]['all']==len(files)
  assert not external
  p.close()
 p=b.new_page(service_workers='block')
 p.route('**/US-META.png',lambda r:r.abort())
 p.goto(url);p.evaluate("detail('META')")
 p.wait_for_function("""getComputedStyle(document.querySelector('.toolbar img')).visibility=='hidden'""")
 assert p.locator('.toolbar img').first.evaluate('x=>x.width===48')
 p=b.new_page();p.goto(url+"manifest.webmanifest")
 p.evaluate("""async()=>{await caches.open('av-370-dev-'+new URL('./',location).href);await navigator.serviceWorker.register('./sw.js');await navigator.serviceWorker.ready}""")
 p.goto(url);p.evaluate("detail('META')")
 p.locator('.toolbar img').first.evaluate('x=>x.decode()')
 p.wait_for_function("async()=>!(await caches.keys()).some(k=>k.startsWith('av-370-dev-'))")
 p.wait_for_function("async()=>!!await caches.match(new URL('assets/logos/normalized/US-META.png',location))")
 print(report)
 (out/'results.json').write_text(json.dumps(report,indent=2))
