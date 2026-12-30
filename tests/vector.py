from demo import open_demo
from playwright.sync_api import sync_playwright
import sys
with sync_playwright() as w:
 b=w.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page(viewport={'width':1366,'height':840},ignore_https_errors=True);p.on('pageerror',lambda e:print('ERROR',e,e.stack[:320]));p.set_default_timeout(10000)
 p.goto(sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8000/')
 open_demo(p)
 p.wait_for_timeout(350);p.screenshot(path='/tmp/vector.png')
 print(p.locator('.pin').count(),p.locator('[data-room]').count())
 assert p.locator('#three,#pointer,#hand,[data-tool=rect],[data-tool=cable]').count()==0
 partition=p.locator('[data-wall="5"] polygon')
 assert partition.evaluate('el=>el.getBBox().y')==225
 p.locator('[data-wall="5"]').hover()
 assert partition.evaluate('el=>getComputedStyle(el).fill')=='rgb(112, 78, 230)'
 assert p.evaluate('''()=>{const svg=document.querySelector('#vectors')
 const pt=new DOMPoint(5100,120).matrixTransform(svg.getScreenCTM())
 return document.elementFromPoint(pt.x,pt.y).closest('[data-wall]').dataset.wall}''')=='1'
 r=p.locator("#plan").bounding_box();p.mouse.move(r["x"]+60,r["y"]+145);p.mouse.down();p.mouse.move(r["x"]+90,r["y"]+155,steps=5);p.mouse.up()
 assert abs(p.locator("#plan").bounding_box()["x"]-r["x"]-30)<1
 p.click("#fit")
 p.click('#undo')
 def click(x,y):
  r=p.locator('#plan').bounding_box();p.mouse.click(r['x']+x*r['width'],r['y']+y*r['height'])
 def tool(t):p.click('[data-tool="'+t+'"]')
 tool('wall');click(.1,.1);click(.9,.1);click(.9,.9);click(.1,.9);click(.1,.1)
 assert '67,12' in p.inner_text('#rooms')
 tool('wall');click(.5,.1);click(.5,.9)
 assert p.locator('[data-room]').count()==2
 p.click('#dims')
 assert p.locator('[data-runs="1"] [data-length="4680"]').count()==2
 p.screenshot(path='/tmp/measure.png')
 p.click('#dims')
 r=p.locator('#plan').bounding_box()
 def hover(x,y):p.mouse.move(r['x']+r['width']*x,r['y']+r['height']*y,steps=6)
 p.locator('[data-tool=window]').hover();p.mouse.down();hover(.3,.1)
 assert p.locator('#trace [data-hole]').count()==1
 p.mouse.up()
 assert p.is_visible('#vectors [data-hole="6"].picked') and p.input_value('#wide')=='140'
 p.click('#ok')
 assert p.evaluate('s.vector.holes[0].kind')=='Окно'
 p.click('#undo')
 assert p.evaluate('!s.vector.holes.length')
 p.click('button[data-page="0"]');r=p.locator("#plan").bounding_box()
 p.keyboard.press('d');hover(.5,.4)
 assert p.locator('#trace [data-hole]').count()==1
 click(.5,.4);p.keyboard.press('ArrowRight');p.click('#reverse');p.click('#mirror')
 assert p.evaluate('s.vector.holes[0].d')==2710 and p.locator('#modal button:is(#reverse,#mirror) svg').count()==2
 p.locator('#modal').screenshot(path='/tmp/door.png')
 p.click('#ok')
 assert p.evaluate('s.vector.holes[0].mirror && s.vector.holes[0].reverse')
 hover(.5,.4);p.mouse.down();hover(.5,.48);p.keyboard.press('Escape');p.mouse.up()
 assert p.evaluate('s.vector.holes[0].d')==2710
 hover(.5,.4);p.mouse.down();hover(.5,.48);p.mouse.up()
 assert p.evaluate('s.vector.holes[0].d')>3200
 p.click('#undo');click(.5,.4);p.keyboard.press('ArrowLeft');p.click('h2 #cancel')
 assert p.evaluate('s.vector.holes[0].d')==2700
 print(p.evaluate('s.vector.holes'))
 p.click('button[data-page="1"]')
 p.fill('#query','розетка');p.locator('[data-t="6"]').click();p.click('#ok');click(.5,.7)
 p.locator('.pin').first.click();print(p.input_value('#mount'))
 p.fill('#offset','460');p.fill('#height','34');p.fill('#comment','У двери');p.click('#ok')
 x=p.locator('.pin').first.bounding_box()['x']
 r=p.locator('#plan').bounding_box()
 p.mouse.move(r['x']+.5*r['width'],r['y']+.2*r['height']);p.mouse.down();p.mouse.move(r['x']+.6*r['width'],r['y']+.2*r['height'],steps=5);p.mouse.up()
 print('move',x,p.locator('.pin').first.bounding_box()['x'],p.evaluate('rooms(s.vector.walls).length'))
 tool('dimension');click(.1,.1);click(.9,.1)
 p.click('#files')
 with p.expect_download() as dl:p.click('#saveFile')
 path=dl.value.path()
 p.click('#cancel');p.click('#undo')
 p.click('#files');p.set_input_files('#importFile',path);p.click('#ok')
 assert p.evaluate('s.vector.lines.length')==1
 assert p.evaluate('s.vector.holes[0].mirror && s.vector.holes[0].reverse')
 p.click('#files');p.click('#report');assert 'У двери' in p.inner_text('#modal') and 'Участки стен по граням' in p.inner_text('#modal') and p.locator('#modal [data-runs]').count();p.click('#cancel')
 p.evaluate('window.print=()=>{}');p.click('button[data-page="3"]');p.click('#fullPDF');p.pdf(path='/tmp/vector.pdf',format='A4')
 p.evaluate("document.getElementById('print').replaceChildren()")
 p.set_input_files('#file','/tmp/vector.png');p.click('#ok')
 click(.15,.2);click(.65,.2)
 p.fill('#known','450');p.click('#ok')
 print('width',p.evaluate('s.vector.width'))
 assert abs(p.evaluate('s.vector.width')-9000)<60
 p.click('[data-use=wall]');click(.1,.2);click(.6,.2);p.keyboard.press('Escape')
 click(.3,.2);before=p.evaluate("s.vector.walls[0]");p.fill("#len","340");p.fill("#thick","17");p.keyboard.press("Enter")
 assert all(p.evaluate("s.vector.walls[0]")[k]==before[k] for k in ("a","h"))
 print('wall',p.evaluate('s.vector.walls'))
 p.click('#undo');p.click('#redo');assert p.evaluate('s.vector.walls[0].t')==170
 p.set_viewport_size({'width':390,'height':844})
 p.screenshot(path='/tmp/vector-mobile.png')
