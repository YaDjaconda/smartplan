from demo import open_demo
from playwright.sync_api import sync_playwright
import sys
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page(ignore_https_errors=True,viewport={'width':1366,'height':820})
 errors=[]
 p.on('pageerror',lambda e: (errors.append(str(e)),print(e.stack[:300])))
 p.set_default_timeout(12000)
 p.goto(sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8087/')
 open_demo(p)
 p.wait_for_timeout(300)
 bar=p.locator('#deviceDivider')
 box=bar.bounding_box()
 p.mouse.move(box['x']+80,box['y']+8)
 p.mouse.down();p.mouse.move(box['x']+80,box['y']-90);p.mouse.up()
 height=p.locator('#sections').bounding_box()['height']
 assert height<240
 p.evaluate("document.querySelector('#sections').scrollTop=90")
 p.click('[data-t="66"]')
 before=p.evaluate("document.querySelector('#sections').scrollTop")
 stage=p.locator('#stage').bounding_box()
 p.mouse.click(stage['x']+200,stage['y']+240)
 p.wait_for_selector('#deviceForm')
 assert p.evaluate("document.querySelector('#sections').scrollTop")==before>0
 assert p.evaluate("document.querySelector('#catalog').scrollTop")>0
 p.reload();p.wait_for_selector('.item')
 assert p.locator('#sections').bounding_box()['height']==height
 bar.press('ArrowDown')
 assert p.locator('#sections').bounding_box()['height']==height+16
 p.click('button[data-page="0"]')
 assert not bar.is_visible() and not errors
 print('split OK')
