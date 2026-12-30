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
  for w in [1366,821]:
   p.set_viewport_size({'width':w,'height':820})
   p.click('#fold')
   p.click('#collapse')
   a,b,t=[p.locator(s).bounding_box() for s in ['#fold','#collapse','.bar.controls']]
   print(section,w,a,b,t)
   assert a['y']==b['y'] and a['x']==w-b['x']-b['width']
   assert t['x']+t['width']<b['x'] and a['x']+a['width']<t['x']
   p.click('#collapse')
   p.click('#fold')
 assert not errors,errors
