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
 p.click('[data-use=window]')
 for i,x in enumerate([.20,.36,.55,.69,.81]):
  if i==2:press('d')
  tool='window' if i<2 else 'door'
  move(x,.5)
  assert p.locator('#trace [data-hole]').count()==1
  click(x,.5)
  assert p.evaluate('tool')==tool and p.is_visible('[data-use='+tool+'].chosen')
  assert p.evaluate('s.vector.holes.length')==i+1
  assert p.evaluate('picked.id===s.vector.holes.at(-1).id')
  if i==2:p.click('#cancel')
 press('Escape')
 assert not p.evaluate('tool')
 assert p.evaluate('s.vector.holes.map(h=>h.kind)')==['Окно']*2+['Дверь']*3
 press('Control+z')
 assert p.evaluate('s.vector.holes.length')==4
 assert not errors
 print('repeat OK')
