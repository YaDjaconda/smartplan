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
 p.set_default_timeout(6000)
 p.click('button[data-page="0"]')
 assert p.locator('#objects details').count()==4
 assert p.locator('#objects [data-object]').count()==p.evaluate('roomList.length+vplan().walls.length+vplan().holes.length')
 p.locator('#catalogBody').evaluate('el=>el.scrollTop=el.scrollHeight')
 p.screenshot(path='/tmp/objects.png')
 for group,name in [('rooms','Салон'),('walls','Стена ТВ'),('windows','Балкон'),('doors','Входная')]:
  base='#group-'+group
  if not p.evaluate("id=>document.querySelector(id).open",base):p.click(base+' summary')
  row=p.locator(base+' button').first
  row.hover()
  assert p.is_visible('#vectors .navHover')
  row.click()
  if group in ('windows','doors'):
   assert p.inner_text('#modal h2').strip()==('Окно' if group=='windows' else 'Дверь')
  assert p.is_visible('#vectors .picked')
  row.locator('span').dblclick()
  p.locator('#objects details input').fill(name)
  p.keyboard.press('Enter')
  assert row.get_attribute('title')==name
  assert p.input_value('#roomName' if group=='rooms' else '#objectName')==name
  p.keyboard.press('Escape')
 p.fill('#objectSearch','вход')
 assert p.locator('#objects button:visible').count()==1
 row.dblclick(position={'x':10,'y':10})
 assert p.evaluate('z>1')
 p.fill('#objectName','Парадная')
 p.keyboard.press('Enter')
 p.fill("#objectSearch","")
 p.click("#fit")
 p.locator('#vectors [data-wall="5"]').click()
 assert p.is_visible('#group-walls .current[data-object="wall-5"]')
 p.keyboard.press("Escape")
 p.reload();p.click('button[data-page="0"]');p.wait_for_selector('#objects')
 assert p.locator('#objects [title="Парадная"]').count()==1
 assert not errors
 print('objects OK')
