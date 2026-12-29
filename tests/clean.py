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
 p.click('button[data-page="0"]')
 assert p.inner_text("[data-use=wall]").strip()=="Стена · W"
 p.click("[data-use=wall]")
 for hover in (False,True):
  if hover:p.hover("#finish")
  assert p.eval_on_selector("#finish","el=>getComputedStyle(el).color !== getComputedStyle(el).backgroundColor")
 p.click("#finish")
 assert not p.evaluate("tool")
 assert not p.locator('#stage .tools:visible,#stage [data-tool=calibrate]:visible,#rooms:visible').count()
 assert p.is_visible('#sheet') and p.is_visible('#keys')
 assert not p.locator("#layers").count()
 assert not p.locator('#sections :is(#loadBase,[data-use=dimension],[data-use=calibrate])').count()
 assert p.is_visible('#context [data-use=calibrate]')
 assert p.locator('#planSummary>div').count()==2
 p.click('#dims svg')
 assert p.get_attribute('#dims','aria-pressed')=='true'
 assert p.locator('[data-runs]').count()
 p.keyboard.press('m')
 assert not p.evaluate('dimensions') and p.get_attribute('#dims','aria-pressed')=='false'
 p.click('[data-use=calibrate]')
 assert p.evaluate('tool')=='calibrate'
 p.keyboard.press('Escape')
 for t in ['door','window']:
  p.locator('[data-use='+t+']').hover()
  p.mouse.down()
  box=p.locator('#plan').bounding_box()
  p.mouse.move(box['x']+box['width']*.48,box['y']+box['height']*.014,steps=8)
  assert p.locator('#trace [data-hole]').count()
  p.mouse.up()
  p.click('#cancel')
  p.keyboard.press('Escape')
 assert not errors,errors
 print('clean OK')
