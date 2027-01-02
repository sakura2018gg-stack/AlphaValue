from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright
from pathlib import Path
import json,base64,subprocess,io
from PIL import Image
class H(SimpleHTTPRequestHandler):
 def __init__(self,*a,**kw):super().__init__(*a,directory='public',**kw)
 def log_message(self,*a):pass
s=ThreadingHTTPServer(('127.0.0.1',0),H);Thread(target=s.serve_forever,daemon=True).start();root='http://127.0.0.1:%d/'%s.server_port
Path('qa/launch-02-r1/video').mkdir(exist_ok=True)
probe="""window.__launchSamples=[];(()=>{const tick=()=>{const m=window.__avOpeningMetrics,c=document.querySelector('#brandOpening');if(m?.startedAt!=null&&c){const l=c.querySelector('.brandOpeningLogo'),n=c.querySelector('.brandOpeningName'),s=c.querySelector('.brandOpeningSlogan'),i=c.querySelector('.brandOpeningInner');__launchSamples.push({ms:performance.now()-m.startedAt,logoY:l.getBoundingClientRect().y,logoOpacity:+getComputedStyle(l).opacity,nameOpacity:+getComputedStyle(n).opacity,sloganOpacity:+getComputedStyle(s).opacity,contentOpacity:+getComputedStyle(i).opacity,backgroundOpacity:+getComputedStyle(c).opacity,homeY:document.querySelector('main').getBoundingClientRect().y})}if(!m?.endedAt)requestAnimationFrame(tick)};requestAnimationFrame(tick)})();"""
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);ctx=b.new_context(viewport={'width':390,'height':844},service_workers='block');p=ctx.new_page();p.add_init_script(probe)
 cdp=ctx.new_cdp_session(p);frames=[]
 def onframe(e):frames.append((e['metadata']['timestamp'],e['data']));cdp.send('Page.screencastFrameAck',{'sessionId':e['sessionId']})
 cdp.on('Page.screencastFrame',onframe);cdp.send('Page.startScreencast',{'format':'jpeg','quality':85,'maxWidth':390,'maxHeight':844,'everyNthFrame':1})
 p.goto(root,wait_until='domcontentloaded');p.wait_for_function('__avOpeningMetrics?.reason==="complete"');p.wait_for_timeout(220);cdp.send('Page.stopScreencast')
 m=p.evaluate('({...__avOpeningMetrics,timeOrigin:performance.timeOrigin})');samples=p.evaluate('__launchSamples');duration=m['endedAt']-m['startedAt'];assert 2100<=duration<=2400,duration;assert m['readyAt']<m['endedAt'];assert m['version']=='launch-02-r1'
 def near(t):return min(samples,key=lambda x:abs(x['ms']-t))
 assert near(150)['logoOpacity']>.1,near(150)
 assert abs(near(1000)['logoY']+40-844/3)<2
 # Exact 48px motion is checked by native animation seeking in performance.py;
 # JS RAF sampling can miss early frames under startup work and recording overhead.
 assert 0<near(800)['nameOpacity']<1 and near(800)['logoY']>near(1100)['logoY']
 assert near(1050)['nameOpacity']>.1 and near(1050)['sloganOpacity']>.1
 hold=[x for x in samples if min(x['logoOpacity'],x['nameOpacity'],x['sloganOpacity'],x['contentOpacity'])>=.99 and x['backgroundOpacity']>=.999];hold_span=hold[-1]['ms']-hold[0]['ms'];assert hold_span>=480,hold_span
 ghost=max(x['contentOpacity']*x['logoOpacity']*(1-x['backgroundOpacity']) for x in samples);assert ghost<.002,ghost
 assert near(1950)['backgroundOpacity']>.999 and near(2100)['contentOpacity']<.001
 assert len({round(x['homeY'],2) for x in samples if x['ms']>=1800})==1
 origin=m['timeOrigin']+m['startedAt'];keys=[]
 targets=[0,180,280,650,900,1100,1350,1850,1950,2000,2100,2250]
 for target in targets:
  ts,data=min(frames,key=lambda r:abs(r[0]*1000-origin-target));actual=ts*1000-origin;name='frame-%04d-actual-%04dms.jpg'%(target,max(0,round(actual)));Path('qa/launch-02-r1/'+name).write_bytes(base64.b64decode(data));keys.append({'targetMs':target,'actualMs':round(actual,2),'file':name})
 video=[f for f in frames if f[0]*1000>=origin-1];concat=[]
 for ix,(ts,data) in enumerate(video):
  name='frame-%04d.jpg'%ix;Path('qa/launch-02-r1/video/'+name).write_bytes(base64.b64decode(data));concat+=['file '+name,'duration '+str(max(.016,video[ix+1][0]-ts if ix+1<len(video) else .25))]
 Path('qa/launch-02-r1/video/frames.ffconcat').write_text('\n'.join(concat)+'\n')
 r=subprocess.run(['ffmpeg','-y','-loglevel','error','-f','concat','-safe','0','-i','qa/launch-02-r1/video/frames.ffconcat','-vf','format=yuv420p','-r','30','-an','-c:v','libx264','qa/launch-02-r1/launch-02-live.mp4'],capture_output=True,text=True);assert r.returncode==0,r.stderr
 first_logo=None
 for ts,data in frames:
  ms=ts*1000-origin
  if ms<0:continue
  im=Image.open(io.BytesIO(base64.b64decode(data))).convert('RGB');pixel=im.getpixel((195,329))
  if sum(abs(a-b) for a,b in zip(pixel,(242,245,250)))>50:first_logo=ms;break
 assert first_logo is not None and first_logo<250,first_logo
 assert len(set(m['animationStartTimes']))==1
 assert p.evaluate("document.getAnimations().filter(a=>a.id.startsWith('av-launch-02-')).length")==0
 p.evaluate('navigate(1);navigate(0)');assert not p.locator('#brandOpening').count();ctx.close()
 out={'metrics':m,'durationMs':duration,'fullyReadableObservedSpanMs':hold_span,'maxBrandOverHomePotential':ghost,'firstVisibleLogoFrameMs':first_logo,'samples':samples,'keyFrames':keys,'actualScreencastFrames':len(frames)}
 Path('qa/launch-02-r1/runtime.json').write_text(json.dumps(out,ensure_ascii=False,indent=2));print(json.dumps({k:out[k] for k in ['durationMs','fullyReadableObservedSpanMs','maxBrandOverHomePotential','firstVisibleLogoFrameMs','actualScreencastFrames']}))
