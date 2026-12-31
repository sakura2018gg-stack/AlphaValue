exec(open('qa/ui36/baseline.py').read().split("out={'mode'")[0].replace("directory='public'","directory='/workspace/scratch/release3824/public'"))
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page();p.set_default_timeout(10000);url='http://127.0.0.1:%d/'%s.server_port
 p.goto(url+'seed-not-a-page')
 p.evaluate("""async root=>{localStorage.setItem('av:book',JSON.stringify({positions:{},known:{},canary:'preserve'}));let c=await caches.open('av-3822-release-'+root);await c.put(root,new Response('old static'));c=await caches.open('av-v2-data');await c.put(root+'data-canary',new Response('keep-data'))}""",url)
 before=p.evaluate("localStorage.getItem('av:book')")
 p.goto(url);p.evaluate('navigator.serviceWorker.ready.then(()=>true)')
 p.wait_for_function("async()=> (await caches.keys()).some(k=>k.startsWith('av-3824-release-'))")
 assert p.evaluate("localStorage.getItem('av:book')")==before
 assert p.evaluate("root=>caches.has('av-3822-release-'+root)",url) is False
 assert p.evaluate("root=>caches.open('av-v2-data').then(c=>c.match(root+'data-canary')).then(r=>r.text())",url)=='keep-data'
 print('Seeded old static cache removed; isolated book bytes and av-v2-data canary preserved')
