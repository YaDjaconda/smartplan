from demo import open_demo
from playwright.sync_api import sync_playwright
import sys
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page(ignore_https_errors=True,viewport={'width':1366,'height':820})
 errors=[]
 p.on('pageerror',lambda e: (errors.append(str(e)),print(e.stack[:300])))
 p.set_default_timeout(10000)
 p.goto(sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8087/')
 open_demo(p)
 p.wait_for_timeout(300)
 p.screenshot(path='/tmp/st.png')
 def go(i):p.click('[data-page="'+str(i)+'"]:is(button)')
 go(0)
 p.evaluate("s.vector.names[roomList[0].id].purpose='Отдых'")
 p.click('[data-space="0"]')
 assert not p.locator('#purpose').count() and p.inner_text('#modal h2').endswith('м²')
 p.fill('#ceiling','280');p.keyboard.press('Enter')
 assert p.evaluate("Object.values(s.vector.names).some(v=>v.purpose==='Отдых')")
 go(1);p.click('.pin[data-j="0"]');p.fill('#nickname','Ночник');p.click('[data-pane="2"]');p.click('#addLink');p.click('.pin[data-j="2"]');p.click('#linkApply');p.click('#cancel')
 go(2);p.select_option("#layer","physical")
 assert p.locator('#links line').count()==1
 go(2);p.click('#createRule');p.fill('#ruleName','Ночной свет');p.select_option('#trigger','7');p.fill('#condition','23:00–07:00')
 p.select_option('#target0','0');p.click('#addAction');p.select_option('#act1','Выключить');p.fill('#wait1','120');p.click('#saveRule')
 assert p.locator('#links line').count()==1
 p.click('#simulate');assert p.locator('.pin.pulse').count()==1
 p.screenshot(path='/tmp/auto.png')
 p.click('#files')
 with p.expect_download() as dl:p.click('#saveFile')
 path=dl.value.path()
 p.click('#cancel');p.click('#undo')
 p.click('#files');p.set_input_files('#importFile',path);p.click('#ok')
 assert p.evaluate("s.rules.at(-1).actions[1].delay===120 && s.wires[0][1]===2 && deviceName(0)==='Ночник'")
 go(3)
 with p.expect_download() as dl:p.click('#excel')
 dl.value.save_as('/tmp/smart.xlsx')
 import openpyxl
 book=openpyxl.load_workbook('/tmp/smart.xlsx')
 assert book['Оборудование']['B2'].value=='Ночник'
 assert book['Сценарии']['A'+str(book['Сценарии'].max_row)].value=='Ночной свет'
 p.evaluate("window.print=()=>{}")
 p.click('#fullPDF');assert 'Ночной свет' in p.inner_text('#print')
 assert p.locator('#print .layerPage').count()==5
 p.pdf(path='/tmp/studio.pdf',format='A4')
 p.evaluate('window.onafterprint()')
 p.click('[data-doc="2"]');assert p.locator('#pins .pin:visible').count()==2
 p.click('#printSheet');p.pdf(path='/tmp/sockets.pdf',format='A4')
 p.evaluate('window.onafterprint()')
 go(1);p.click('.pin[data-j="0"]');p.click('#deviceMore');p.click('#removeObject')
 assert p.evaluate("!s.wires.length && !s.rules.some(r=>r.name==='Ночной свет')")
 p.click('#undo');assert p.evaluate('s.wires.length===1')
 assert not errors,errors
 print('studio OK')
