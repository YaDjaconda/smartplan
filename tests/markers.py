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
 pin=p.locator('.pin[data-j="0"]')
 pin.hover()
 p.wait_for_timeout(300)
 p.locator('#stage').screenshot(path='/tmp/m.png')
 assert p.locator('button.mountValue').count()==4
 pin.click()
 p.mouse.move(15,15)
 p.wait_for_timeout(300)
 p.locator('button.mountValue').first.click()
 p.fill('#inlineSize input','120')
 p.press('#inlineSize input','Enter')
 assert p.locator('button.mountValue').first.inner_text().startswith('120')
 for mode in ['all','off','plan','one']:
  p.click('#dims')
  p.click('[data-ruler="'+mode+'"]')
  n=p.locator('.mountValue').count()
  print(mode,n)
  assert (n>4 if mode=='all' else n==4 if mode=='one' else n==0)
 box=pin.bounding_box()
 x,y=box["x"]+9,box["y"]+9
 p.mouse.move(x,y);p.mouse.down();p.mouse.move(x+22,y+12,steps=4)
 assert p.locator(".mountValue").count()==4
 p.mouse.up()
 assert p.evaluate("s.items[0][1]>14")
 p.click('[data-pane="1"]');p.select_option("#mount","Стена");p.click("#cancel")
 pin.hover();assert pin.get_attribute("data-shape")=="wall" and p.locator(".mountValue").count()==2
 assert '↕' not in p.inner_text('#mountLines')
 assert p.evaluate("""()=>{
  const a=s.items[0],both=mountMeasurements(a,true)
  return mountMeasurements(a,false)[0].value===Math.min(...both.map(g=>g.value))
 }""")
 assert p.evaluate("""()=>{
  const r=roomSurfaces[0],v=vplan()
  const p=[r.x+r.width*.85,r.y+r.height*.85]
  const lamp=[66,p[0]*100/v.width,p[1]*100/v.height,false,{kind:'Потолок'}]
  const gaps=mountMeasurements(lamp,false)
  return gaps.length===2&&gaps[0].end[0]>p[0]&&gaps[1].end[1]>p[1]
 }""")
 p.click('button[data-page="3"]')
 assert pin.inner_text()=='1'
 p.click('[data-doc="1"]');p.click('[data-doc="3"]');assert pin.inner_text()=="1"
 assert not errors,errors
