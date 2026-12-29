from playwright.sync_api import sync_playwright
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
class Handler(SimpleHTTPRequestHandler):
 def __init__(self,*a,**kw):super().__init__(*a,directory='public',**kw)
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for w in (390,1440):
  p=b.new_page(viewport={'width':w,'height':900},service_workers='block')
  errors=[];requests=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.on('request',lambda r:requests.append(r.url))
  p.set_default_timeout(4500)
  p.goto('http://127.0.0.1:%d/'%server.server_port)
  p.wait_for_selector('.dial')
  p.evaluate("detail('META')")
  p.wait_for_selector('[data-lab] summary')
  p.wait_for_timeout(300)
  count=len(requests)
  p.locator('[data-lab] summary').first.click()
  p.evaluate("document.querySelectorAll('[data-lab] details').forEach(d=>d.open=true)")
  assert p.evaluate("document.querySelector('[data-lab]').scrollWidth<=document.querySelector('[data-lab]').clientWidth+1")
  p.locator('[data-lab] summary').first.click()
  assert len(requests)==count and not errors,(requests[count:],errors)
  p.evaluate("document.querySelector('.thesis').open=true")
  p.locator('.thesis [name=reason]').fill('测试原始逻辑')
  p.locator('.thesis button').click()
  assert p.evaluate("read('thesis:META')[0].reason")== '测试原始逻辑'
  assert not errors,errors
  p.go_back()
  p.wait_for_selector('dialog[open]',state='hidden')
  print(w,'passed')
