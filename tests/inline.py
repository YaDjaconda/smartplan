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
 p.evaluate("""()=>{
  commit(()=>{const v=vplan();v.walls.push(wall(v.next++,[3000,4500],[7500,4500]))})
 }""")
 p.locator('#vectors [data-wall="1"]').click()
 def edit(value,key):
  p.click('.measureEdit')
  assert p.evaluate("document.activeElement.id==='measureValue'&&$('measureValue').selectionStart===0")
  p.keyboard.type(value)
  press(key)
 edit('390,5','Escape')
 assert p.input_value('#len')=='450'
 edit('0','Enter')
 assert p.is_visible('#planNotice') and p.input_value('#len')=='450'
 edit('390,5','Enter')
 assert p.input_value('#len')=='390.5'
 assert p.evaluate('wallBy(1).b[0]===6905')
 edit('418.7','Tab')
 assert p.input_value('#len')=='418.7'
 press('Control+z')
 assert p.evaluate('wallBy(1).b[0]===6905')
 p.click('[data-unit=mm]')
 p.locator('#vectors [data-wall="1"]').click()
 edit('3750','Enter')
 assert p.input_value('#len')=='3750'
 assert not errors,errors
 print('inline OK')
