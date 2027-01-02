from playwright.sync_api import sync_playwright
from pathlib import Path
import json
root='https://sakura2018gg-stack.github.io/AlphaValue/'
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);ctx=b.new_context(viewport={'width':390,'height':844});p=ctx.new_page();p.goto(root+'seed-not-a-page',wait_until='domcontentloaded')
 p.evaluate("""async root=>{localStorage.setItem('av:book',JSON.stringify({positions:{},known:{},canary:'release3826'}));let c=await caches.open('av-3825-release-'+root);await c.put(root,new Response('old release'));c=await caches.open('av-v2-data');await c.put(root+'data-canary',new Response('keep-history'))}""",root)
 before=p.evaluate("localStorage.getItem('av:book')");p.goto(root,wait_until='domcontentloaded');p.wait_for_function('window.__avOpeningMetrics?.endedAt!=null');assert p.evaluate('release')=='3.8.2.6';p.evaluate('navigator.serviceWorker.ready.then(()=>true)');p.wait_for_function('navigator.serviceWorker.controller!==null');p.wait_for_function("async()=> (await caches.keys()).some(k=>k.startsWith('av-launch-02-r1-'))")
 assert p.evaluate("localStorage.getItem('av:book')")==before;assert not p.evaluate("root=>caches.has('av-3825-release-'+root)",root);assert p.evaluate("root=>caches.open('av-v2-data').then(c=>c.match(root+'data-canary')).then(r=>r.text())",root)=='keep-history'
 p.reload();p.wait_for_function('window.__avOpeningMetrics?.endedAt!=null');assert p.evaluate('release')=='3.8.2.6';assert p.evaluate('__avOpeningMetrics.reason')=='document-restore'
 ctx.set_offline(True);q=ctx.new_page();q.goto(root,wait_until='domcontentloaded');q.wait_for_function('window.__avOpeningMetrics?.endedAt!=null');assert q.evaluate('release')=='3.8.2.6';assert q.evaluate('__avOpeningMetrics.version')=='launch-02-r1';assert q.evaluate("localStorage.getItem('av:book')")==before
 Path('qa/release3826/online-cache.json').write_text(json.dumps({'version':'3.8.2.6','oldProductionCacheRemoved':True,'bookBytesPreserved':True,'historyCachePreserved':True,'offlineOpening':q.evaluate('__avOpeningMetrics'),'reloadNoReplay':True},ensure_ascii=False,indent=2)+'\n');print('Real production SW, reload/offline, book bytes and history cache passed')
