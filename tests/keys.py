from demo import open_demo
from playwright.sync_api import sync_playwright
import sys
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page(ignore_https_errors=True,viewport={'width':1366,'height':820})
 errors=[]
 p.on('pageerror',lambda e: (errors.append(str(e)),print(e.stack[:300])))
 p.set_default_timeout(8000)
 p.on('dialog',lambda dialog:(errors.append(dialog.message),dialog.dismiss()))
 p.goto(sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8087/')
 open_demo(p)
 p.wait_for_timeout(300)
 press=p.keyboard.press
 p.click('button[data-page="0"]')
 before=p.evaluate('s.vector')
 for wid,button in [(1,'#quickBar [data-act=delete]'),(3,'#removeObject')]:
  p.locator(f'#vectors [data-wall="{wid}"]').click(position={'x':35,'y':8})
  p.click(button)
  assert p.evaluate(f'!wallBy({wid}) && !s.vector.holes.some(h=>h.wid==={wid})')
  press('Control+z')
  assert p.evaluate('s.vector')==before
 for k,t in zip('wdolc',['wall','door','window','dimension','calibrate']):
  press(k);assert p.evaluate('tool')==t
 press('v');assert not p.evaluate('tool')
 press('m');assert p.evaluate('dimensions')
 press('m');press('Equal');assert p.inner_text('#scale')=='120%'
 press('0');assert p.inner_text('#scale')=='100%'
 p.locator('#vectors [data-wall="5"]').click()
 assert not p.is_visible('#ax') and p.input_value('#thick')=='13.5'
 p.locator('#modal').screenshot(path='/tmp/wall-small.png')
 assert not p.locator('#modal details').count()
 assert all(p.is_visible('#'+field) for field in ('len','thick','nature','material','angle'))
 assert not p.locator('#modal :is(#shiftSize,#ax,#ay,#high,[data-shift])').count()
 assert p.inner_text('#ok')=='Сохранить'
 p.fill('#thick','20');p.click('h2 #cancel')
 assert p.evaluate('wallBy(5).t')==135
 p.locator('#inspector').get_by_text('Помещения',exact=True).first.wait_for()
 p.locator('#vectors [data-wall="5"]').click()
 x=p.evaluate('wallBy(5).a[0]')
 press('Shift+ArrowRight');assert p.evaluate('wallBy(5).a[0]')==x+100
 press('Control+z')
 press('Escape')
 p.locator('#vectors [data-hole="15"] .leaf').click()
 d=p.evaluate('openingBy(15).d');press('ArrowRight');press('r');press('f');press('Escape')
 assert p.evaluate('openingBy(15).d')==d+10 and p.evaluate('openingBy(15).mirror && openingBy(15).reverse')
 for _ in range(3):press('Control+z')
 assert p.evaluate('openingBy(15).d')==d
 press('Control+y');assert p.evaluate('openingBy(15).d')==d+10
 p.locator('#vectors [data-hole="11"]').click()
 press('Delete')
 assert not p.evaluate('openingBy(11)')
 press('Control+Shift+z');press('Control+z')
 assert p.evaluate('openingBy(11)')
 with p.expect_download() as dl:press('Control+s')
 assert dl.value.suggested_filename.endswith('.json')
 press('Shift+Slash');assert p.locator('.keyRow').count()>10
 press('Escape');p.click('button[data-page="1"]');p.fill('#query','');p.keyboard.type('wdm')
 assert p.input_value('#query')=='wdm' and not p.evaluate('tool')
 assert not errors,errors
 print('keys OK')
