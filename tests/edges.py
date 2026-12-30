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
 press('w')
 p.click('#edgeMode button:nth-child(2)')
 p.fill('#drawThickness','30')
 press('Tab')
 p.evaluate('()=>{for(const pt of [[1000,1000],[9000,1000],[9000,5000],[1000,5000],[1000,1000]])pointClick(null,pt);selectPlan("wall",1)}')
 def lengths():
  return p.evaluate('edgeFields(wallBy(1)).map(r=>Math.round(r.b-r.a))')
 assert lengths()==[7400,8000]
 p.locator('.measureEdit').last.click()
 p.fill('#measureValue','810');press('Enter')
 assert lengths()==[7500,8100]
 p.fill('#thick','40')
 p.keyboard.press('Enter')
 assert p.evaluate('wallBy(1).a[1]')==1200
 p.evaluate('selectPlan("wall",1)')
 p.fill('#len','740')
 p.keyboard.press('Enter')
 assert lengths()==[7400,8000]
 p.evaluate('()=>{choose("wall");pointClick(null,[5000,1200]);pointClick(null,typedEdgeEnd(origin,[5000,4000],3300))}')
 assert p.evaluate('roomList.length')==2
 assert lengths()==[3500,3500,8000]
 assert p.evaluate('edgeFields(wallBy(1))[0].label!==edgeFields(wallBy(1))[1].label')
 p.evaluate('selectPlan("wall",1)')
 p.fill('#len','300')
 p.keyboard.press('Enter')
 assert lengths()==[3000,4000,8000]
 p.evaluate('()=>{commit(()=>{vplan().walls=[wall(1,[1000,1000],[9000,1000],300),wall(2,[1000,1000],[1000,5000],300),wall(3,[9000,1000],[9000,5000],300)];for(const w of vplan().walls)delete w.flush})}')
 assert lengths()==[7700,8300]
 p.reload()
 p.click('button[data-page="0"]')
 assert lengths()==[7700,8300]
 p.evaluate('''()=>{
  commit(()=>{s.vector=drawing()})
  vplan().lastThickness=300
  edgeMode="outer"
  for(const x of [[[1000,1000],[9000,1000]],[[9000,1000],[9000,5000]],[[1000,1000],[1000,5000]]]){
   choose("wall");for(const pt of x)pointClick(null,pt);mode(false)
  }
 }''')
 assert lengths()==[7400,8000]
 for mode in ['inner','outer']:
  p.evaluate('''modeName=>{
   commit(()=>{s.vector=drawing()})
   edgeMode=modeName
   vplan().lastThickness=300
   choose('wall')
   for(const pt of [[10000,2000],[2000,2000],[2000,6000]])pointClick(null,pt)
   mode(false)
   choose('wall')
   pointClick(null,wallBy(2).b)
  }''',mode)
  def point(expr):
   return p.evaluate('()=>{const q='+expr+',r=$("plan").getBoundingClientRect();return [r.left+q[0]*r.width/vplan().width,r.top+q[1]*r.height/vplan().height]}')
  x,y=point('[wallBy(1).a[0],wallBy(2).b[1]]')
  p.mouse.move(x+2,y)
  assert p.evaluate('aim[0]===wallBy(1).a[0]')
  assert p.locator('#trace text').text_content()=='800'
  p.mouse.click(x+2,y)
  assert p.evaluate('wallBy(3).b[0]===wallBy(1).a[0]')
  assert p.evaluate('edgeFields(wallBy(3)).map(r=>r.b-r.a)')==lengths()
  p.mouse.click(*point('wallBy(1).a'))
  assert p.evaluate('roomList.length===1 && wallBy(3).b[0]===wallBy(1).a[0]')
  assert lengths()==([8000,8600] if mode=='inner' else [7400,8000])
 assert not errors
 print('edges OK')
