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
 assert p.locator('#sections .item').count()==6
 assert p.locator('#sections').bounding_box()['height']<170
 top=p.locator('#query').bounding_box()['y']
 p.locator('#catalog').evaluate('el=>el.scrollTop=500')
 assert p.locator('#query').bounding_box()['y']==top
 p.click('#groupMode button:last-child')
 p.click('#filters')
 p.click('#navMenu button:nth-child(4)')
 assert p.locator('#catalog [data-device]').count()==2
 p.click('#filters')
 p.click('#navMenu button:first-child')
 p.reload();p.wait_for_selector('.item')
 assert p.get_attribute('#groupMode button:last-child','aria-pressed')=='true'
 p.click('#groupMode button:first-child')
 r=p.locator('#catalog summary').first
 r.hover()
 assert p.is_visible('#vectors .navHover')
 r.locator('button').click()
 p.wait_for_selector('#elevation')
 assert p.inner_text('#exitRoom')==p.inner_text('#backRooms')
 assert p.locator('#exitRoom .backChevron,#backRooms .backChevron').count()==2
 for width in (1480,1100,390,1366):
  p.set_viewport_size({'width':width,'height':820})
  assert p.evaluate('''()=>{
   const [back,tabs,tools,stage]=['#exitRoom','#surfaceTabs','.bar.controls','#stage'].map(s=>document.querySelector(s).getBoundingClientRect())
   return back.right<=tabs.left && tabs.right<=stage.right && (tabs.right<=tools.left||tabs.top>=tools.bottom)
  }''')
 p.locator('#catalog summary').filter(has_text='Потолок').click()
 assert p.evaluate("currentFace()===null")
 p.click('#backRooms')
 p.fill('#query','Лампа')
 row=p.locator('#catalog [data-device]').first
 row.locator('span').dblclick()
 p.fill('#catalog input','Лампа гостиной')
 p.keyboard.press('Enter')
 assert p.input_value('#nickname')=='Лампа гостиной'
 row.click(button='right')
 p.click('#navMenu button:text-is("Переместить")')
 assert p.is_visible('#mount')
 p.click('#cancel')
 p.keyboard.press('3')
 assert p.evaluate('selected===66')
 p.keyboard.press('Escape')
 assert not errors,errors
 print('navigation OK')
