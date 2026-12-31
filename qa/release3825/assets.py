from playwright.sync_api import sync_playwright
import json
url='https://sakura2018gg-stack.github.io/AlphaValue/'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 page=b.new_page(viewport={'width':390,'height':844});page.goto(url);page.wait_for_selector('#brandOpening',state='detached');page.evaluate('navigate(1)')
 imgs=page.locator('#list .stock img');imgs.evaluate_all('imgs=>Promise.all(imgs.map(i=>i.decode()))');rows=page.locator('#list .stock').evaluate_all('rs=>rs.map(r=>({symbol:r.dataset.t,images:[...r.querySelectorAll("img")].map(i=>({src:i.getAttribute("src"),width:i.naturalWidth}))}))')
 assert len(rows)==30
 actual=sum(bool(r['images']) for r in rows)
 assert actual==29,(actual,rows)
 google=next(r for r in rows if r['symbol']=='GOOG');assert google['images'][0]['width']==256
 assert not next(r for r in rows if r['symbol']=='ALAB')['images']
 manifest=page.evaluate("fetch('manifest.webmanifest').then(r=>r.json())");assert manifest['version']=='3.8.2.5'
 sw=page.evaluate("fetch('sw.js').then(r=>r.text())");assert 'av-3825-release-' in sw
 assert page.evaluate('uModelConfig.version')=='u-2026.12.31-v1'
 page.locator('#query').fill('谷歌');page.screenshot(path='qa/release3825/online-google.png')
 json.dump({'appVersion':manifest['version'],'modelVersion':page.evaluate('uModelConfig.version'),'logoActual':actual,'pool':len(rows),'coverage':actual/len(rows),'missing':['ALAB'],'rows':rows,'swCache':'av-3825-release'},open('qa/release3825/assets.json','w'),ensure_ascii=False,indent=2)
 print('Online 3.8.2.5, active U model, 29/30 logos decoded; G 256px; ALAB fallback; release cache verified')
