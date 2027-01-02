from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright
from pathlib import Path
import json,base64,os,hashlib,shutil
class H(SimpleHTTPRequestHandler):
 def __init__(self,*a,**kw):super().__init__(*a,directory='public',**kw)
 def log_message(self,*a):pass
s=ThreadingHTTPServer(('127.0.0.1',0),H);Thread(target=s.serve_forever,daemon=True).start();url='http://127.0.0.1:%d/'%s.server_port
out={};Path('qa/opening-lift/video').mkdir(exist_ok=True);Path('private/opening-lift-attempts').mkdir(parents=True,exist_ok=True)
probe="""window.__liftSamples=[];(()=>{const sample=()=>{const m=window.__avOpeningMetrics,c=document.querySelector('#brandOpening');if(m?.startedAt!=null&&c){const l=c.querySelector('.brandOpeningLogo'),n=c.querySelector('.brandOpeningName'),s=c.querySelector('.brandOpeningSlogan');__liftSamples.push({ms:performance.now()-m.startedAt,logoY:l.getBoundingClientRect().y,logoH:l.getBoundingClientRect().height,logoOpacity:+getComputedStyle(l).opacity,nameOpacity:+getComputedStyle(n).opacity,sloganOpacity:+getComputedStyle(s).opacity,coverOpacity:+getComputedStyle(c).opacity,background:getComputedStyle(c).backgroundColor,scale:getComputedStyle(l).transform})}if(!m?.endedAt)requestAnimationFrame(sample)};requestAnimationFrame(sample)})();"""
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 context=b.new_context(viewport={'width':390,'height':844},device_scale_factor=1,service_workers='block')
 p=context.new_page();p.add_init_script(probe);cdp=context.new_cdp_session(p);record=[]
 def frame(e):record.append((e['metadata']['timestamp'],e['data']));cdp.send('Page.screencastFrameAck',{'sessionId':e['sessionId']})
 cdp.on('Page.screencastFrame',frame);cdp.send('Page.startScreencast',{'format':'jpeg','quality':85,'maxWidth':390,'maxHeight':844,'everyNthFrame':1})
 p.goto(url,wait_until='domcontentloaded');p.wait_for_function('__avOpeningMetrics?.reason==="complete"');p.wait_for_timeout(200)
 m=p.evaluate('({...__avOpeningMetrics,timeOrigin:performance.timeOrigin})');samples=p.evaluate('__liftSamples');duration=m['endedAt']-m['startedAt'];assert 1500<=duration<=1850,duration;assert m['readyAt']<m['endedAt'];assert not p.locator('main').evaluate('e=>e.inert')
 def near(target):return min(samples,key=lambda x:abs(x['ms']-target))
 Path('private/opening-lift-attempts/normal-debug-final.json').write_text(json.dumps({'metrics':m,'samples':samples},indent=2));first=near(170);last=near(650);assert 44<=first['logoY']-last['logoY']<=52,(first,last);assert abs(last['logoY']+40-844/3)<3
 assert near(390)['nameOpacity']==0;assert near(650)['nameOpacity']>.8;assert near(650)['sloganOpacity']==0;assert near(1050)['sloganOpacity']>.99;assert near(1250)['coverOpacity']>.99
 assert all(x['background']=='rgb(242, 245, 250)' for x in samples)
 cdp.send('Page.stopScreencast');origin=m['timeOrigin']+m['startedAt'];captures=[]
 for target in [0,200,450,750,1000,1350,1600]:
  ts,data=min(record,key=lambda r:abs(r[0]*1000-origin-target));actual=ts*1000-origin;name='frame-%04d-actual-%04dms.jpg'%(target,max(0,round(actual)));Path('qa/opening-lift/'+name).write_bytes(base64.b64decode(data));captures.append({'targetMs':target,'actualMs':round(actual,2),'path':'qa/opening-lift/'+name})
 out['normal']={'metrics':m,'durationMs':duration,'samples':samples,'keyFrames':captures,'screenCaptureFrames':len(record)}
 p.evaluate('navigate(1);navigate(0)');assert p.locator('#brandOpening').count()==0
 # A rerendered/reinserted opening script in the same document may dismiss but never replay.
 old=p.evaluate('__avOpeningMetrics.startedAt');fragment=Path('startup.html').read_text();js=fragment.split('<script>')[1].split('</script>')[0];p.evaluate('(js)=>eval(js)',js);assert p.evaluate('__avOpeningMetrics.startedAt')==old;assert p.locator('#brandOpening').count()==0
 p.close();context.close()
 # The capture is real compositor output; no Playwright ffmpeg download is needed.
 concat=[]
 video_frames=[r for r in record if r[0]*1000>=origin-1]
 for ix,(stamp,data) in enumerate(video_frames):
  file=Path('qa/opening-lift/video/frame-%04d.jpg'%ix);file.write_bytes(base64.b64decode(data));concat+=['file '+file.name,'duration '+str(max(.016,(video_frames[ix+1][0]-stamp) if ix+1<len(video_frames) else .3))]
 Path('qa/opening-lift/video/frames.ffconcat').write_text('\n'.join(concat)+'\n')
 import subprocess
 if shutil.which('ffmpeg'):
  r=subprocess.run(['ffmpeg','-y','-loglevel','error','-f','concat','-safe','0','-i','qa/opening-lift/video/frames.ffconcat','-vf','format=yuv420p','-r','30','-an','-c:v','libx264','qa/opening-lift/opening-live.mp4'],capture_output=True,text=True)
  assert r.returncode==0,r.stderr

 # Native dimensions, dark theme, small height and large system font; no video overhead.
 for width,height,font,dark in [(320,568,16,False),(412,915,16,False),(390,600,32,False),(1366,768,16,False),(390,844,16,True)]:
  p=b.new_page(viewport={'width':width,'height':height},service_workers='block');p.add_init_script("localStorage.setItem('av:dark',"+json.dumps('true' if dark else 'false')+");document.addEventListener('DOMContentLoaded',()=>document.documentElement.style.fontSize='"+str(font)+"px')");p.goto(url);p.wait_for_function('__avOpeningMetrics?.startedAt!=null');p.wait_for_timeout(1050)
  r=p.locator('.brandOpeningInner').bounding_box();assert r['x']>=0 and r['x']+r['width']<=width+1;assert r['y']+r['height']<=height
  assert p.locator('.brandOpeningLogo').evaluate('e=>getComputedStyle(e).width')=='80px';assert p.locator('.brandOpeningName').inner_text()=='AlphaValue';assert p.locator('.brandOpeningSlogan').inner_text()=='成为投资大师'
  p.screenshot(path='qa/opening-lift/layout-'+str(width)+'-'+str(height)+'-'+str(font)+('-dark' if dark else '')+'.png');p.wait_for_selector('#brandOpening',state='detached');out.setdefault('layouts',[]).append({'width':width,'height':height,'font':font,'dark':dark,'passed':True});p.close()
 # Startup failure and lifecycle scenarios, using actual built HTML and isolated data canaries.
 original=Path('public/index.html').read_text()
 modes=['reduced','keyboard','tap','logo-missing','logo-error','no-frame','init-error','init-rejection','app-fail','offline-images','network-pending','background','freeze','pageshow','reload','corrupt-preference']
 for mode in modes:
  ctx=b.new_context(viewport={'width':390,'height':844},has_touch=True,service_workers='block',reduced_motion='reduce' if mode=='reduced' else 'no-preference');p=ctx.new_page();p.set_default_timeout(7000)
  html=original
  if mode=='logo-missing':html=html.replace('class="brandOpeningLogo"','class="removed-logo"',1)
  if mode=='init-error':html=html.replace('refreshAdded();startWorker()','throw Error("simulated post-render startup error")')
  if mode=='no-frame':p.add_init_script('window.requestAnimationFrame=()=>0;window.cancelAnimationFrame=()=>{}')
  if mode=='corrupt-preference':p.add_init_script("localStorage.setItem('av:dark','{broken')")
  if mode=='offline-images':p.route('**/*',lambda r:r.abort() if r.request.resource_type=='image' and not r.request.url.startswith('data:') else r.continue_())
  if mode=='network-pending':p.route('**/data/*.json*',lambda r:None)
  p.add_init_script("localStorage.setItem('av:book',JSON.stringify({positions:{},known:{},canary:'preserve-opening-v2'}));localStorage.setItem('av:opening-canary','keep');")
  p.route('**/index.html',lambda r:r.fulfill(body=html,content_type='text/html'));p.goto(url+'index.html',wait_until='domcontentloaded')
  if mode=='keyboard':p.keyboard.press('Enter')
  if mode=='tap':p.locator('#brandOpening').tap(position={'x':10,'y':10})
  if mode=='logo-error':p.locator('.brandOpeningLogo').dispatch_event('error')
  if mode=='init-rejection':p.evaluate("dispatchEvent(new PromiseRejectionEvent('unhandledrejection',{promise:Promise.resolve(),reason:'simulated'}))")
  if mode=='app-fail':p.evaluate('__avOpening?.fail()')
  if mode=='background':p.evaluate("Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'));Object.defineProperty(document,'hidden',{configurable:true,get:()=>false});document.dispatchEvent(new Event('visibilitychange'))")
  if mode=='freeze':p.evaluate("document.dispatchEvent(new Event('freeze'))")
  if mode=='pageshow':p.evaluate("dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))")
  if mode=='reload':p.wait_for_selector('#brandOpening',state='detached');p.reload(wait_until='domcontentloaded')
  p.wait_for_selector('#brandOpening',state='detached');m=p.evaluate('__avOpeningMetrics');assert not p.locator('main').evaluate('e=>e.inert');assert p.evaluate("localStorage.getItem('av:opening-canary')")=='keep';assert p.evaluate("JSON.parse(localStorage.getItem('av:book')).canary")=='preserve-opening-v2'
  p.evaluate('navigate(1);navigate(0)');assert p.locator('#brandOpening').count()==0
  expected={'reduced':'reduced-motion','keyboard':'key-skip','tap':'tap-skip','logo-missing':'logo-missing','logo-error':'logo-error','no-frame':'watchdog','init-error':'script-error','init-rejection':'init-rejection','app-fail':'init-error','offline-images':'complete','network-pending':'complete','background':'background','freeze':'background','pageshow':'bfcache','reload':'document-restore','corrupt-preference':'opening-error'}[mode];assert m['reason']==expected,(mode,m)
  out[mode]=m;ctx.close()
 Path('qa/opening-lift/runtime.json').write_text(json.dumps(out,ensure_ascii=False,indent=2));print('1600ms actual recording, 48px lift and phase order; responsive/dark/font; skip/reduced/fail/offline/lifecycle and local canaries passed')
