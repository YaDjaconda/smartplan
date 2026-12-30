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
 def xy(id,x,y):
  return p.evaluate("""([id,x,y])=>{const q=new DOMPoint(x,y).matrixTransform($(id).getScreenCTM());return [q.x,q.y]}""",[id,x,y])
 def pick(x,y):
  pt=xy('vectors',x,y)
  p.mouse.move(*pt)
  assert p.locator('#facePreview line').count()==1
  p.mouse.click(*pt)
  p.wait_for_selector('#elevation')
 pick(2200,3840)
 assert p.evaluate('currentFace().side===-1 && currentFace().w.id===6')
 assert p.evaluate("saveSurfacePoint(69,null,[3000,1800])")
 p.click('#sectionCount button:nth-child(3)')
 def verify(w,h):
  scale=p.evaluate("$('elevation').getScreenCTM().a")
  box=p.locator('.faceFrame').bounding_box()
  assert abs(box['width']-w*scale)<.1 and abs(box['height']-h*scale)<.1,box
  for slot in p.locator('.faceFrame span').all():
   rect=slot.bounding_box()
   assert abs(rect['width']-80*scale)<.1 and abs(rect['height']-80*scale)<.1,rect
 def gaps():
  return p.evaluate("Array.from(document.querySelectorAll('.faceGap'),el=>Math.round(Number(el.textContent.split(' ')[0].replace(',','.'))*unitScale()))")
 verify(240,80)
 assert gaps()[2:]==[1760,860],gaps()
 p.click('#plus')
 verify(240,80)
 p.click('#direction button:last-child')
 verify(80,240)
 assert gaps()[2:]==[1680,780],gaps()
 field=p.locator('.faceGap').last
 field.click();field=p.locator('#inlineSize input');field.fill('50');field.press('Enter')
 assert gaps()[3]==500 and p.evaluate('s.items[16][4].height')==620
 assert not p.is_visible('#quickMenu')
 left=gaps()[0]
 field=p.locator('.faceGap').first
 field.click();field=p.locator('#inlineSize input');field.fill(str((left+20)/10));field.press('Enter')
 assert gaps()[0]==left+20,gaps()
 p.click('[data-pane="1"]')
 assert p.input_value('#fromFloor')=='50'
 p.fill('#fromFloor','30');p.dispatch_event('#fromFloor','change')
 assert gaps()[3]==300 and p.evaluate('s.items[16][4].height')==420
 assert not p.evaluate('saveSurfacePoint(69,16,[15,2200])')
 p.click('#cancel')
 p.click('[data-kind="Потолок"]')
 assert p.evaluate("saveSurfacePoint(69,null,roomList[currentRoom().index].center)")
 verify(80,80)
 assert len(gaps())==4
 assert not errors,errors
 print('frames OK')
