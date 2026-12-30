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
 assert p.evaluate("""()=>{
  const copy=structuredClone(s)
  checkProject(copy)
  copy.vector.walls.forEach(w=>{w.h=1234;w.height=4444})
  checkProject(copy)
  return [...s.vector.walls,...copy.vector.walls].every(w=>!('h' in w||'height' in w))
 }""")
 p.click('button[data-page="0"]')
 indices=p.evaluate('roomSurfaces.filter(r=>r.faces.some(f=>f.w.id===6)).map(r=>r.index)')
 assert len(indices)==2
 for i,h in zip(indices,[240,320]):
  p.click(f'[data-space="{i}"]')
  p.fill('#ceiling',str(h))
  p.keyboard.press('Enter')
 assert p.evaluate("""()=>{
  const w=wallBy(6),hole=openings(w)[0],d=hole.d
  if(!allowedHole(w,{...hole,h:2400})||allowedHole(w,{...hole,h:2401}))return false
  const faces=roomSurfaces.flatMap(r=>r.faces.filter(f=>f.w===w))
  const old=s.items
  s.items=faces.map(f=>[64,0,0,false,{kind:'Стена',wid:6,side:f.side,height:2800,offset:d,hole:0,orientation:0}])
  const issues=problems(),html=report()
  s.items=old
  return issues.some(t=>t.includes('Устройство 1 за пределами'))&&!issues.some(t=>t.includes('Устройство 2 за пределами'))&&
   html.includes(' × 240 см')&&html.includes(' × 320 см')&&!html.includes('толщина × высота')
 }""")
 p.click('button[data-page="1"]')
 for i,h in zip(indices,[2400,3200]):
  p.evaluate("i=>{const r=roomSurfaces[i];openSurface(r,r.faces.find(f=>f.w.id===6))}",i)
  assert p.evaluate('surfaceBounds()[3]')==h
  p.click('#exitRoom')
 p.reload();p.wait_for_selector('#stage')
 assert p.evaluate('roomSurfaces.filter(r=>r.faces.some(f=>f.w.id===6)).map(r=>r.ceiling)')==[2400,3200]
 assert p.evaluate("""()=>{
  const w=wallBy(1),[left,right]=openings(w)
  const [a,b]=roomSurfaces.filter(r=>r.faces.some(f=>f.w===w))
  vplan().names[a.id].height=2450
  vplan().names[b.id].height=3150
  return openingCeiling(w,left)===2450&&openingCeiling(w,right)===3150&&
   !allowedHole(w,{...left,h:1800})&&allowedHole(w,{...right,h:1800})
 }""")
 p.add_script_tag(url='three-view.js?v=faces1')
 assert p.evaluate("""()=>{
  const el=document.createElement('div')
  Plan3D.show(vplan(),[],el)
  return !!el.querySelector('svg path')
 }""")
 assert not errors,errors
 print('room heights OK')
