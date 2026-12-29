from playwright.sync_api import sync_playwright
import sys
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page(ignore_https_errors=True,viewport={'width':1366,'height':820})
 errors=[]
 p.on('pageerror',lambda e: (errors.append(str(e)),print(e.stack[:300])))
 p.set_default_timeout(12000)
 p.goto(sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8087/')
 p.wait_for_timeout(300)
 p.set_default_timeout(6000)
 press=p.keyboard.press
 p.click('button[data-page="0"]')
 assert not p.locator('#startBlank').count()
 def move(x,y):
  box=p.locator('#plan').bounding_box()
  p.mouse.move(box['x']+box['width']*x,box['y']+box['height']*y)
 def click(x,y):move(x,y);p.mouse.down();p.mouse.up()
 press('w');click(.1,.1)
 for x,y,size in [(.5,.1,'960'),(.9,.6,'720'),(.2,.9,'960'),(.1,.2,'720')]:
  move(x,y);p.keyboard.type(size);press('Enter')

 assert abs(p.evaluate('roomList[0].area')-67.1184)<.00001
 press('Escape');press('w');click(.5,.1);click(.5,.9)
 assert p.evaluate('roomList.length')==2
 press('m')
 p.locator('[data-runs="1"] [data-length="4680"] text').first.click()
 p.fill('#measureValue','400');press('Enter')
 assert p.evaluate('wallBy(5).a[0]')==5320
 assert p.evaluate('roomList.length')==2
 press('m')
 press('d');click(5320/12000,.45)
 assert not p.locator("#quickBar [data-act=duplicate]").count()
 assert p.is_visible('#vectors [data-hole="6"].picked') and p.is_visible('#dock #wide')
 assert p.evaluate("tool==='door' && openingBy(6).size===900")
 p.click('#cancel')
 press('Escape')
 assert p.evaluate('s.vector.holes.length===1')
 click(5320/12000,.45)
 assert p.locator('.measureEdit').count()==3
 assert p.is_visible('h2 #cancel') and not p.locator('#modal :is(#gaps,details,.steps,#dist,#sill)').count()
 assert p.evaluate("!!wallChange(wallBy(5),wallBy(5).a,[5320,1500]).error")
 p.screenshot(path='/tmp/pscreen.png')
 sizes=p.locator(".measureEdit")
 sizes.first.click();press("ArrowUp");press("Escape")
 assert p.evaluate("openingBy(6).size")==900
 sizes.first.click();p.keyboard.type("90,5");press("Enter")
 assert sizes.first.inner_text()=="90,5 см"
 sizes.last.click();p.keyboard.type("9999");press("Enter")
 assert p.is_visible("#planNotice") and sizes.first.inner_text()=="90,5 см"
 sizes.last.click();p.keyboard.type("120");press("ArrowUp");press("Tab")
 assert sizes.last.inner_text()=="121 см"
 press("Control+z");press("Control+z");click(5320/12000,.45)
 p.locator('.measureEdit').nth(1).click()
 p.fill('#inlineSize input','80');press('Enter')
 assert p.evaluate('openingBy(6).size')==800
 click(5320/12000,.45);press('Control+d')
 assert p.evaluate('s.vector.holes.length')==2
 press('Control+c');press('Control+v')
 assert p.evaluate('s.vector.holes.length')==3
 press('Escape');p.click('#layers summary');p.click('[data-lock="walls"]')
 assert p.is_disabled('[data-tool=wall]')
 p.uncheck('[data-show="holes"]')
 assert not p.is_visible('[data-hole="6"]')
 p.reload();p.wait_for_selector('#stage')
 assert p.evaluate('s.vector.holes.length')==3
 assert p.evaluate('roomList.length')==2
 assert not errors,errors
 print('planner OK')
