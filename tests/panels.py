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
 for section in [1,0,2,3]:
  p.click(f'button[data-page="{section}"]')
  for w in [1676,1366,1000,821]:
   p.set_viewport_size({'width':w,'height':820})
   centers=p.evaluate('''()=>['.catalogHead h2','#fold','.bar.controls','#inspector h2','#collapse'].map(s=>{
    const r=document.querySelector(s).getBoundingClientRect()
    return r.top+r.height/2
   })''')
   print(section,w,centers)
   assert max(centers)-min(centers)<1
   before=[p.locator(s).bounding_box() for s in ["#fold","#collapse"]]
   p.click('#fold')
   p.click('#collapse')
   a,b,t=[p.locator(s).bounding_box() for s in ['#fold','#collapse','.bar.controls']]
   assert before==[a,b],(before,a,b)
   assert a["y"]+a["height"]/2==t["y"]+t["height"]/2
   assert a['y']==b['y'] and a['x']==w-b['x']-b['width']
   assert t['x']+t['width']<b['x'] and a['x']+a['width']<t['x']
   p.click('#collapse')
   p.click('#fold')
 assert not errors,errors
