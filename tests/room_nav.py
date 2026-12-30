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
 p.evaluate("""()=>{
  const r=roomSurfaces[0]
  vplan().names[r.id]={name:'Гостиная с очень длинным названием помещения'}
  openSurface(r)
 }""")
 for width in [1412,1100,1000,821]:
  p.set_viewport_size({'width':width,'height':820})
  for folded in [True,False]:
   p.click('#fold')
   p.wait_for_function('f=>document.querySelector("main").classList.contains("folded")===f',arg=folded)
   for kind in ['Стены','Потолок']:
    p.click('[data-kind="'+kind+'"]')
    assert p.evaluate("""()=>{
     const [bar,fold,tools]=['.roomHeader','#fold','.controls'].map(s=>document.querySelector(s).getBoundingClientRect())
     return [fold,tools].every(r=>bar.left>=r.right+4||bar.right+4<=r.left||bar.top>=r.bottom+2)
    }"""),(width,folded,kind)
 p.click('#fold')
 p.click('#exitRoom')
 assert p.evaluate('!surfaceView') and not errors
 print('room navigation OK')
