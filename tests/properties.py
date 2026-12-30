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
 p.evaluate('''()=>commit(()=>{
  const v=vplan()
  v.walls=[wall(1,[1500,3200],[10500,3200]),wall(2,[1500,6000],[10000,6000])]
  v.holes=[{id:3,wid:1,d:2000,size:1000,h:1300,sill:850,kind:"Окно"},{id:4,wid:1,d:4500,size:1200,h:1300,sill:850,kind:"Окно"}]
  v.next=5
 })''')
 p.click('#vectors [data-wall="2"]')
 p.fill('#objectName','Перегородка')
 p.click('[data-object="wall-1"]')
 assert p.evaluate('picked.id===1 && wallBy(2).name==="Перегородка"')
 p.fill('#material','Бетон')
 p.click('#vectors [data-hole="3"]')
 assert p.evaluate('picked.id===3 && wallBy(1).material==="Бетон"')
 p.fill('#wide','123')
 press('Tab')
 assert p.evaluate('openingBy(3).size===1230 && document.activeElement.id==="high"')
 p.fill('#high','165')
 p.click('#vectors [data-hole="4"]')
 assert p.evaluate('picked.id===4 && openingBy(3).h===1650')
 p.fill('#wide','9999')
 press('Enter')
 assert p.input_value('#wide')=='120' and p.inner_text('#errorText')
 p.fill('#wide','100')
 press('Escape')
 assert p.input_value('#wide')=='120'
 p.click('#vectors [data-wall="2"]')
 p.select_option('#nature','Несущая')
 assert p.evaluate('wallBy(2).type==="Несущая"')
 press('Control+z')
 assert p.evaluate('wallBy(2).type==="Перегородка"')
 press('Control+y')
 p.click('#vectors [data-wall="2"]')
 p.locator('[data-object="wall-1"]').click(modifiers=['Shift'])
 assert not p.locator('#ok').count()
 p.select_option('[data-property=type]',label='Наружная')
 assert p.evaluate('vplan().walls.every(w=>w.type==="Наружная")')
 press('Control+z')
 assert p.evaluate('wallBy(1).type==="Перегородка" && wallBy(2).type==="Несущая"')
 p.click('#vectors [data-wall="2"]')
 p.fill('#material','Кирпич')
 p.reload()
 p.click('button[data-page="0"]')
 assert p.evaluate('wallBy(2).material==="Кирпич"')
 assert not errors
 print('properties OK')
