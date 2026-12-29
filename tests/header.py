from playwright.sync_api import sync_playwright
import sys
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page(ignore_https_errors=True,viewport={'width':1366,'height':820})
 errors=[]
 p.on('pageerror',lambda e: (errors.append(str(e)),print(e.stack[:300])))
 p.set_default_timeout(2500)
 p.goto(sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8087/')
 p.wait_for_timeout(300)
 p.screenshot(path='/tmp/st.png')
 def go(i):p.click('[data-page="'+str(i)+'"]:is(button)')
 for section in [0,1,2,3,0]:
  go(section)
  assert p.is_visible("#steps label:has(#layer)")==(section>=2)
 assert p.locator("#steps button").evaluate_all("bs=>bs.every(b=>getComputedStyle(b,'::before').content==='none')")
 for width in [1680,820,390,320]:
  p.set_viewport_size({'width':width,'height':840})
  box=p.locator('header #projects').bounding_box()
  assert box['x']+box['width']>=width-26 and box['y']<25,box
  assert not p.locator('header #upload,header #pdf').count()
 go(3)
 with p.expect_file_chooser() as chooser:p.click('#upload')
 chooser.value.set_files('/tmp/st.png')
 p.wait_for_selector('#modal[open]');p.click('#cancel')
 p.evaluate('window.print=()=>window.printed=true')
 p.click('#fullPDF')
 assert p.evaluate('window.printed') and not errors,errors
 print('header OK')
