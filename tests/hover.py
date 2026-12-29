from demo import open_demo
from playwright.sync_api import sync_playwright
import sys
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page(ignore_https_errors=True,viewport={'width':1366,'height':820})
 errors=[]
 p.on('pageerror',lambda e: (errors.append(str(e)),print(e.stack[:300])))
 p.set_default_timeout(2500)
 p.goto(sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8087/')
 open_demo(p)
 p.wait_for_timeout(300)
 p.click('button[data-page="0"]')
 def check(selector,name,field):
  p.locator(selector).hover()
  assert name in p.inner_text('#objectTip'),p.inner_text('#objectTip')
  p.mouse.down();p.mouse.up()
  assert p.evaluate("document.getElementById('modal').matches('#dock dialog[open]')")
  assert name in p.inner_text('#modal h2')
  assert p.locator(field).is_visible()
  p.click('#cancel')
 check('#vectors [data-wall="5"]','Стена','#thick')
 check('#vectors [data-hole="11"]','Окно','#wide')
 check('#vectors [data-hole="15"] .leaf','Дверь','#mirror')
 p.click('[data-use="wall"]')
 p.click('#editObjects')
 check('#vectors [data-hole="16"] .leaf','Дверь','#reverse')
 assert not errors,errors
 print('hover OK')
