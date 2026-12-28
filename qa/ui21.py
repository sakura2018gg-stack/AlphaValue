"""Serve a release directory on loopback, without touching personal browser storage."""
import sys, pathlib, threading, json, statistics, time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright
out=pathlib.Path(__file__).parent/'v21'
out.mkdir(exist_ok=True)
mode=sys.argv[1]
class Quiet(SimpleHTTPRequestHandler):
 def __init__(self,*a,**kw): super().__init__(*a,directory=sys.argv[2],**kw)
 def log_message(self,*a): pass
server=ThreadingHTTPServer(('127.0.0.1',0),Quiet)
threading.Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:%d/'%server.server_port
data={'errors':[],'widths':{},'text':{},'timing':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page(service_workers='block')
 p.set_default_timeout(7000)
 req=[]
 p.on('request',lambda r:req.append(r.url))
 p.on('pageerror',lambda e:data['errors'].append(e.stack))
 p.on('console',lambda m:data['errors'].append(m.text) if m.type=='error' and 'favicon' not in m.location.get('url','') else None)
 def snap(name):
  p.wait_for_timeout(340)
  over=p.evaluate("""()=>Math.max(...[document.documentElement,...document.querySelectorAll('dialog[open]')].map(x=>x.scrollWidth-x.clientWidth))""")
  if over>1:data['errors'].append([w,name,over])
  if w in (393,1440) or name in ['pool','detail']:
   p.screenshot(path=str(out/f'{mode}-{w}-{name}.png'))
  if w==393:
   data['text'][name]=p.evaluate("""()=>[...(document.querySelector('dialog[open]')||view).querySelectorAll('p,small,[role=status],.avnote')].filter(x=>x.getClientRects().length).reduce((s,x)=>s+(x.innerText.match(/[一-龥]/g)||[]).length,0)""")
 def close():
  p.go_back();p.wait_for_selector('dialog[open]',state='hidden')
 for w,h in [(393,852),(1440,900),(375,812),(430,932),(1024,768),(1366,768),(1920,1080)]:
  p.set_viewport_size({'width':w,'height':h})
  p.goto(url);p.wait_for_selector('.dial')
  if w==393:
   data['load']=p.evaluate("performance.getEntriesByType('navigation')[0].loadEventEnd")
   data['requests']=len(req)
   data['payload']=p.evaluate("performance.getEntriesByType('navigation').concat(performance.getEntriesByType('resource')).map(x=>[x.name.split('/').pop(),x.encodedBodySize])")
   data['model']=p.evaluate("Object.keys(pack.quotes).map(t=>[t,...[.7,1,1.2].map(f=>evaluate(pack,t,pack.quotes[t].p*f))])")
  snap('home')
  for i,k in [(1,'pool'),(2,'news'),(3,'book')]:
   p.evaluate("i=>page(i)",i);snap(k)
   if w in (393,1440):
    if i==2:
     p.locator('.story').first.click();snap('story');close()
    if i==3:
     p.locator('#view details').first.evaluate('d=>d.open=true');snap('allocation')
  p.evaluate("page(1);detail('META')")
  p.wait_for_selector('.monthly svg');snap('detail')
  for label,key in [('估值','price'),('财报','finance'),('依据','basis')]:
   p.locator('.jump button').filter(has_text=label).first.click()
   if key=='basis':p.locator('.weights').evaluate('x=>x.open=true')
   snap(key)
  close()
  p.evaluate("menu()");snap('settings');close()
  if w in (393,1440):
   for cmd,k in [('manual()','manual'),('openJournal()','journal'),('detail("300395")','chart')]:
    p.evaluate(cmd)
    if k=='chart':p.wait_for_selector('.chart canvas');p.locator('.jump button').nth(1).click()
    snap(k);close()
   p.evaluate("root.setAttribute('data-dark','');page(1)");snap('dark')
   p.evaluate("root.removeAttribute('data-dark')")
  data['widths'][w]=h
  print(mode,w,data['errors'],flush=True)
 p.goto(url);p.wait_for_selector('.dial')
 start=len(req)
 for _ in range(3):
  data['timing'].append(p.evaluate("""async()=>{let times=[],frames=[],last=performance.now();for(let i of [1,2,3,0]){let t=performance.now();page(i);times.push(performance.now()-t);await new Promise(resolve=>{function tick(now){if(now>last)frames.push(now-last);last=now;if(now-t<350)requestAnimationFrame(tick);else resolve()}requestAnimationFrame(tick)})}return [times,frames.length*1000/frames.reduce((a,b)=>a+b)]}"""))
 p.evaluate("detail('META')");p.wait_for_selector('.monthly svg')
 data['warmRequests']=len(req)-start
 data['cache']=p.evaluate('counts')
 b.close()
(out/(mode+'.json')).write_text(json.dumps(data,ensure_ascii=False,indent=1))
assert not data['errors']
