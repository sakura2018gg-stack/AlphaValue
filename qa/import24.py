exec(open('qa/ui36/baseline.py').read().split("out={'mode'")[0])
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page()
 p.set_default_timeout(3500)
 p.goto('http://127.0.0.1:%d/'%s.server_port)
 p.evaluate('privacy=false;page(3);tradePanel()')
 p.locator('#csv24').set_input_files(dict(name='test.csv',mimeType='text/csv',buffer=(p.evaluate('Trades.header')+'\n甲,US,META,2026-12-28,B,1,100,USD,2,x,长期').encode()))
 p.evaluate("window.realSave=Storage.prototype.setItem;Storage.prototype.setItem=()=>{throw Error('quota')};true")
 p.locator('#preview24 button').click()
 assert not p.evaluate("read('fills24')")
 p.evaluate('Storage.prototype.setItem=realSave;true')
 p.locator('#preview24 button').click()
 assert p.evaluate("read('fills24')[0].rows[0].fee")=='2'
 p.on('dialog',lambda d:d.accept())
 p.locator('#batches24 button').click()
 assert p.evaluate("read('fills24')")==[]
 print('atomic save, failed quota, undo passed')
