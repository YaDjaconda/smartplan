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
 for section, tree in [(0,'#objects'),(1,'#catalog')]:
  p.click(f'button[data-page="{section}"]')
  node=p.locator(tree+' details').first
  icon=node.locator(':scope > summary > svg.lucide-chevron-down')
  for state in [True,False]:
   if node.evaluate('d=>d.open')!=state:
    icon.click()
   style=icon.evaluate('e=>{const s=getComputedStyle(e);return [s.width,s.height,s.transform]}')
   assert style==['15px','15px','none' if state else 'matrix(0, -1, 1, 0, 0, 0)'],style
 assert not errors,errors
 print('tree icons OK')
