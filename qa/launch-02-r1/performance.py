from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright
from pathlib import Path
import json
class H(SimpleHTTPRequestHandler):
 def __init__(self,*a,**kw):super().__init__(*a,directory='public',**kw)
 def log_message(self,*a):pass
s=ThreadingHTTPServer(('127.0.0.1',0),H);Thread(target=s.serve_forever,daemon=True).start();root='http://127.0.0.1:%d/'%s.server_port
probe="""window.__perf={longTasks:[],shifts:[],frames:[]};for(const type of ['longtask','layout-shift']){if(PerformanceObserver.supportedEntryTypes.includes(type))new PerformanceObserver(list=>{for(const x of list.getEntries())if(type==='longtask')__perf.longTasks.push({start:x.startTime,duration:x.duration,name:x.name});else __perf.shifts.push({start:x.startTime,value:x.value,recentInput:x.hadRecentInput})}).observe({type,buffered:true})}(()=>{const tick=t=>{if(window.__avOpeningMetrics?.startedAt!=null)__perf.frames.push(t);if(!window.__avOpeningMetrics?.endedAt)requestAnimationFrame(tick)};requestAnimationFrame(tick)})();"""
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);ctx=b.new_context(viewport={'width':390,'height':844},service_workers='block');p=ctx.new_page();p.add_init_script(probe);cdp=ctx.new_cdp_session(p)
 cdp.send('Tracing.start',{'categories':'devtools.timeline,blink.user_timing','transferMode':'ReturnAsStream'});result={};cdp.on('Tracing.tracingComplete',lambda x:result.update(x))
 p.goto(root);p.wait_for_function('__avOpeningMetrics?.reason==="complete"');p.wait_for_timeout(120);m=p.evaluate('__avOpeningMetrics');data=p.evaluate('__perf');cdp.send('Tracing.end')
 while 'stream' not in result:p.wait_for_timeout(50)
 chunks=[]
 while True:
  chunk=cdp.send('IO.read',{'handle':result['stream']});chunks.append(chunk['data'])
  if chunk.get('eof'):break
 cdp.send('IO.close',{'handle':result['stream']});trace=''.join(chunks);Path('qa/launch-02-r1/performance-trace.json').write_text(trace)
 a=m['startedAt'];end=m['endedAt'];visible=[x for x in data['longTasks'] if x['start']<end and x['start']+x['duration']>=a];exit_tasks=[x for x in data['longTasks'] if x['start']<end+100 and x['start']+x['duration']>=a+1850];shifts=[x for x in data['shifts'] if not x['recentInput'] and a<=x['start']<=end+100];exit_shifts=[x for x in shifts if x['start']>=a+1850];gaps=[round(data['frames'][i]-data['frames'][i-1],3) for i in range(1,len(data['frames']))];events=json.loads(trace)['traceEvents'];layout=[{'name':x['name'],'timeMs':x.get('ts',0)/1000,'durationMs':x.get('dur',0)/1000} for x in events if x.get('name')=='Layout']
 report={'metrics':m,'allLongTasks':data['longTasks'],'duringAnimationLongTasks':visible,'exitLongTasks':exit_tasks,'layoutShifts':shifts,'exitLayoutShifts':exit_shifts,'frameIntervalsMs':gaps,'frameGapsAbove32Ms':sum(x>32 for x in gaps),'maximumObservedRafGapMs':max(gaps) if gaps else None,'layoutEvents':layout,'note':'真实浏览器单次记录，未做CPU节流；RAF间隔是观察，不等同严格的合成器掉帧计数；不据此承诺所有设备60fps。录屏与性能记录分开。'}
 assert not exit_shifts,exit_shifts
 ctx.close()
 # Controlled native animation seeking verifies distances and exact phase relations independently of JS probe scheduling.
 ctx=b.new_context(viewport={'width':390,'height':844},service_workers='block');p=ctx.new_page();p.goto(root);p.wait_for_function('__avOpeningMetrics?.startedAt!=null')
 p.evaluate("document.getAnimations().filter(a=>a.id.startsWith('av-launch-02-')).forEach(a=>a.pause())")
 def state(ms):return p.evaluate("t=>{document.getAnimations().filter(a=>a.id.startsWith('av-launch-02-')).forEach(a=>a.currentTime=t);const q=s=>document.querySelector(s);return {y:q('.brandOpeningLogo').getBoundingClientRect().y,logo:+getComputedStyle(q('.brandOpeningLogo')).opacity,name:+getComputedStyle(q('.brandOpeningName')).opacity,slogan:+getComputedStyle(q('.brandOpeningSlogan')).opacity,content:+getComputedStyle(q('.brandOpeningInner')).opacity,bg:+getComputedStyle(q('#brandOpening')).opacity}}",ms)
 points={str(t):state(t) for t in [0,100,180,280,650,800,900,1050,1100,1350,1850,1950,2000,2100]};assert abs(points['0']['y']-points['900']['y']-48)<.1
 assert 0<points['800']['name']<1 and points['800']['y']>points['900']['y'];assert points['1050']['name']>0 and points['1050']['slogan']>0
 assert min(points['1350'][k] for k in ['logo','name','slogan','content','bg'])==1
 assert points['1950']['bg']==1 and points['2100']['content']==0 and points['2100']['bg']<1
 p.evaluate('__avOpening.dismiss("test-cleanup")');assert p.evaluate("document.getAnimations().filter(a=>a.id.startsWith('av-launch-02-')).length")==0;assert not p.locator('main').evaluate('e=>e.inert');ctx.close()
 report['controlledPhaseVerification']=points;Path('qa/launch-02-r1/performance.json').write_text(json.dumps(report,ensure_ascii=False,indent=2));print(json.dumps({'animationLongTasks':visible,'exitLongTasks':exit_tasks,'exitLayoutShifts':exit_shifts,'maxRafGapMs':report['maximumObservedRafGapMs'],'controlledPhaseVerification':'passed'}))
