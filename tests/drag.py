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
 press('w');click(.1,.5);click(.9,.5);press('Escape')
 for key,x in [('o',.3),('d',.7)]:
  press(key);click(x,.5)
  for cancel in (True,False):
   assert p.is_visible('#quickBar')
   before=p.locator('.measureEdit').all_text_contents()
   move(x,.5);p.mouse.down();move(x+.04,.5)
   assert not p.is_visible('#quickBar') and not p.is_visible('.measureEdit')
   assert p.is_visible('#trace text')
   first=p.text_content('#trace text')
   move(x+.08,.5)
   assert first!=p.text_content('#trace text')
   if cancel:press('Escape')
   p.mouse.up()
   assert p.is_visible('#quickBar') and p.locator('.measureEdit:visible').count()==3
   assert (before==p.locator('.measureEdit').all_text_contents())==cancel
  assert not p.locator('#openingView,.adjust').count()
  if key=='o':
   assert p.is_visible('h2 #cancel')
   assert not p.locator('#modal :is(#gaps,details,.steps,#dist,#sill)').count()
   old=p.evaluate('s.vector.holes[0]')
   p.fill('#wide','120');p.fill('#high','130');press('Enter')
   assert p.evaluate('s.vector.holes[0]')==dict(old,size=1200,h=1300)
   click(x+.08,.5)
   p.locator('.measureEdit').first.click();p.keyboard.type('150');press('Enter')
   assert p.locator('.measureEdit').first.inner_text()=='150 см'
  p.click('#cancel')
  p.wait_for_selector('#context h2')
 assert not errors
 print('Window and door drag passed')
