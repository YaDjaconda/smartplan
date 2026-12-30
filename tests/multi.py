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
 def shift(selector):p.locator(selector).click(modifiers=['Shift'])
 p.click('#vectors [data-hole="3"]')
 shift('#vectors [data-hole="4"]')
 assert p.get_attribute('[data-property=size]','placeholder')=='Разные'
 assert p.input_value('[data-property=h]')=='130'
 p.fill('[data-property=size]','270')
 p.click('#ok')
 assert p.inner_text('#errorText')
 assert p.evaluate('vplan().holes.map(h=>h.size)')==[1000,1200]
 p.fill('[data-property=size]','')
 p.fill('[data-property=h]','140')
 p.click('#ok')
 assert p.evaluate('vplan().holes.map(h=>[h.h,h.size])')==[[1400,1000],[1400,1200]]
 shift('#vectors [data-wall="2"]')
 assert not p.locator('#groupForm input').count()
 press('Delete')
 assert p.evaluate('[vplan().walls.length,vplan().holes.length]')==[1,0]
 press('Control+z')
 assert p.evaluate('[vplan().walls.length,vplan().holes.length]')==[2,2]
 box=p.locator('#vectors [data-wall="1"]').bounding_box()
 p.mouse.move(box['x']-10,box['y']-15)
 p.keyboard.down('Shift');p.mouse.down()
 p.mouse.move(box['x']+box['width']+10, box['y']+box['height']+15,steps=4)
 p.mouse.up();p.keyboard.up('Shift')
 assert p.evaluate('groupSelection.length')==3
 shift('#vectors [data-hole="3"]')
 assert p.evaluate('groupSelection.length')==2
 press('Escape')
 assert p.evaluate('groupSelection.length')==0
 p.click('#vectors [data-wall="2"]')
 shift('[data-object="wall-1"]')
 p.fill('[data-property=t]','15')
 p.click('#ok')
 assert p.evaluate('vplan().walls.every(w=>w.t===150)')
 p.click('#removeObject')
 assert p.evaluate('!vplan().walls.length&&!vplan().holes.length')
 press('Control+z')
 assert p.evaluate('vplan().walls.length===2&&vplan().holes.length===2')
 p.click('button[data-page="1"]')
 p.evaluate('()=>commit(()=>{s.items=[makeDevice(64,30,50),makeDevice(66,60,50),makeDevice(67,80,50)];s.wires=[[0,1],[1,2]]})')
 p.click('.pin[data-j="0"]')
 shift('.pin[data-j="1"]')
 assert p.locator('#groupForm').is_visible()
 p.click('.groupLook summary')
 p.click('[data-property=color][data-choice="2"]')
 p.click('#ok')
 assert p.evaluate('s.items.slice(0,2).every(a=>a[5].color===palette[2])')
 p.click('#removeObject')
 assert p.evaluate('s.items.length===1&&!s.wires.length')
 press('Control+z')
 assert p.evaluate('s.items.length===3&&s.wires.length===2')
 p.evaluate('()=>{for(const d of document.querySelectorAll("#catalog details"))d.open=true}')
 p.click('[data-device="0"]')
 p.locator('[data-device="1"]').click(modifiers=['Control'])
 assert p.evaluate('groupSelection.length')==2
 press('Escape')
 shift('.pin[data-j="2"]')
 assert p.is_visible('#deviceForm') and not p.is_visible('#groupForm')
 assert not errors
 print('multi OK')
