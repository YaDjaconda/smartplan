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
 assert p.evaluate('faceOpenings(currentFace())[0].x<currentFace().width/2')
 p.click('[data-t="64"]')
 p.mouse.click(*xy('elevation',3000,2100))
 p.wait_for_selector('#deviceForm')
 assert p.evaluate('s.items[16][4].height===600 && s.items[16][4].side===-1')
 p.click('#cancel')
 p.click('#exitRoom')
 pick(1200,4080)
 assert p.evaluate('currentFace().side===1 && faceOpenings(currentFace())[0].x>currentFace().width/2')
 assert not p.locator('.facePin[data-index="16"]').count()
 p.keyboard.press('ArrowRight')
 assert p.evaluate('currentFace().w.id===5')
 p.click('[data-kind="Потолок"]')
 p.click('[data-t="66"]')
 p.mouse.click(*xy('elevation',7600,3300))
 p.wait_for_selector('#deviceForm')
 assert p.evaluate("s.items[17][4].kind==='Потолок'")
 p.click('#cancel')
 p.mouse.click(*p.locator('#roomMini [data-face="0"]').evaluate('(el)=>{const r=el.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}'))
 assert p.evaluate('currentFace().w.id===6')
 p.keyboard.press('Escape')
 assert not p.is_visible('#roomView')
 p.mouse.click(*xy('vectors',2450,2230))
 assert p.evaluate('surfaceView.kind==="Потолок"')
 assert p.locator("#surfaceTabs button").all_text_contents()==["Потолок","Стены"]
 assert not errors, errors
 print('surfaces OK')
 p.click('#exitRoom')
 p.click('button[data-page="0"]')
 p.evaluate("commit(()=>{wallBy(5).t+=100})")
 p.click('button[data-page="1"]')
 assert p.evaluate('Math.abs(faceX(deviceFace(s.items[16]),s.items[16][4].offset)-3000)<1')
 p.evaluate("""()=>{
  const v=drawing()
  const poly=[[500,500],[4500,500],[6500,2500],[6500,5000],[500,5000]]
  v.walls=poly.map((a,i)=>wall(i+1,a,poly[(i+1)%poly.length],120))
  v.next=6
  s={name:'Тест',img:blank,vector:v,items:[]}
  render()
 }""")
 assert p.evaluate("""()=>{
  const r=roomSurfaces[0],f=r.faces.find(f=>f.w.id===2)
  return r.faces.length===5&&f.a[0]<f.b[0]&&f.a[1]<f.b[1]&&Math.abs(faceX(f,faceD(f,567))-567)<.01
 }""")
 p.evaluate("""()=>{
  const v=drawing()
  const poly=[[500,500],[8500,500],[8500,6500],[500,6500]]
  v.walls=poly.map((a,i)=>wall(i+1,a,poly[(i+1)%4],100))
  v.walls.push(wall(5,[4500,500],[4500,6500],120),wall(6,[500,3000],[4500,3000],150))
  v.next=7
  s={name:'Тест',img:blank,vector:v,items:[]}
  render()
 }""")
 assert p.evaluate('roomSurfaces.flatMap(r=>r.faces).filter(f=>f.w.id===5).map(f=>f.width).sort()')==[2375,3375,5900]
 assert not errors,errors
 print('diagonal, T-junction, reanchor OK')
