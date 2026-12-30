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
 p.click('button[data-page="0"]')
 def coords(sel):
  return p.evaluate("""sel=>{const m=$('modal').getBoundingClientRect()
   return sel.map(s=>{const b=document.querySelector(s).getBoundingClientRect();return [Math.round(b.x-m.x),Math.round(b.y-m.y),Math.round(b.width),Math.round(b.height)]})}""",sel)
 def group(t,a,b):
  p.evaluate('([type,i,j])=>showGroup([{type,id:i},{type,id:j}])',[t,a,b])
 def check(t,i,j,single,keys):
  p.evaluate('([t,i])=>t==="device"?inspectDevice(i):selectPlan(t,i)',[t,i])
  first=coords(single)
  assert p.evaluate("()=>{const m=$('modal');return m.scrollWidth<=m.clientWidth+1}"),(t,i,single)
  group(t,i,j)
  other=coords(['.groupLook summary' if key=='color' else '[data-property="'+key+'"]' for key in keys])
  assert first==other,(t,first,other)
  assert p.evaluate("()=>{const m=$('modal');return m.scrollWidth<=m.clientWidth+1}")
  return first
 for width in [1366,1000]:
  p.set_viewport_size({'width':width,'height':820})
  p.click('button[data-page="0"]')
  p.evaluate("""()=>commit(()=>{
   const v=vplan()
   v.walls=[wall(1,[1500,3200],[10500,3200]),wall(2,[1500,6000],[10500,6000])]
   v.holes=[3,4].map(id=>({id,wid:1,d:id===3?2000:6200,size:1000,h:1300,sill:850,kind:"Окно"}))
   v.next=5
  })""")
  wallFields=['#thick','#nature','#material']
  walls=check('wall',1,2,wallFields,['t','type','material'])
  assert walls[1][1]==walls[2][1] and walls[1][0]<walls[2][0]
  holes=check('hole',3,4,['#wide','#high'],['size','h'])
  p.evaluate('()=>commit(()=>{openingBy(4).kind="Дверь";openingBy(4).sill=0})')
  assert holes==check('hole',4,3,['#wide','#high'],['size','h'])
  p.evaluate("""()=>commit(()=>{
   const v=vplan()
   for(const x of [1500,6000,10500])v.walls.push(wall(v.next++,[x,3200],[x,6000]))
  })""")
  assert walls==check('wall',1,2,wallFields,['t','type','material'])
  check('room',0,1,['#ceiling'],['height'])
  p.click('button[data-page="1"]')
  for g in range(6):
   p.evaluate('g=>commit(()=>{s.items=[makeDevice(64+g,30,50),makeDevice(64+g,60,50)];for(const a of s.items)a[5].smart=true})',g)
   positions=check('device',0,1,['#appearance']+(['#protocol'] if g!=5 else []),['color']+(['protocol'] if g!=5 else []))
   if g==2:
    p.evaluate('()=>commit(()=>{for(const a of s.items)a[5].lamp=lamps[0]})')
    assert positions==check('device',0,1,['#appearance','#protocol'],['color','protocol'])
  print('layout OK',width)
 assert not errors
