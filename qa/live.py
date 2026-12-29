from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page(viewport={'width':430,'height':932})
 p.set_default_timeout(5000)
 errors=[]
 p.on('pageerror',lambda e:errors.append(e.stack))
 p.on('console',lambda e: print(e.text[:120]) if e.type=='warning' else None)
 p.goto('http://127.0.0.1:8832/')
 p.wait_for_timeout(1100)
 print(errors,p.evaluate('[pack.quotes.META.p,workerState?.count]'))
 p.evaluate("menu();center22()")
 p.wait_for_timeout(600)
 p.screenshot(path='qa/center22.png')
 print(p.locator('#workerInfo').inner_text()[:300],errors)
 assert not errors
 assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
 p.goto('http://127.0.0.1:8832/')
 p.wait_for_function('workerState?.version>0')
 p.evaluate("page(1);detail('META')")
 p.wait_for_selector('[data-live=META]')
 p.evaluate("""()=>{let x=document.querySelector('#price');x.closest('details.fold').open=true;x.value=511;x.dispatchEvent(new Event('input'));sheet.scrollTop=120}""")
 p.wait_for_timeout(500)
 before=p.evaluate("[sheet.scrollTop,pack.quotes.META.p]")
 p.evaluate("""()=>{const q=pack.quotes.META;patchLive({META:{...q,p:q.p+1,stamp:q.stamp+1000}})}""")
 assert p.evaluate("[sheet.open,sheet.scrollTop,document.querySelector('#price').value,pack.quotes.META.p]")==[True,before[0],'511',before[1]+1]
 assert p.evaluate("""rankNews([{title:'Meta earnings',time:Date.now()}]).direct.includes('META')""")
 assert not errors,errors
 print('Input, modal, scroll and company matching passed')
 assert p.evaluate("fetch('/worker',{method:'POST'}).then(r=>r.status)") == 403
 assert p.evaluate("fetch('/private/worker.json').then(r=>r.status)") == 404
 try:
  p.evaluate("pollWorker('pause')")
  assert p.evaluate("workerState.paused")
 finally:
  p.evaluate("pollWorker('resume')")
 assert not p.evaluate("workerState.paused")
 print('Access guards, pause and resume passed')
