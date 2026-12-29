from demo import open_demo
from playwright.sync_api import sync_playwright
import sys,json,zipfile
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page(ignore_https_errors=True,viewport={'width':1366,'height':820})
 errors=[]
 p.on('pageerror',lambda e: (errors.append(str(e)),print(e.stack[:300])))
 p.set_default_timeout(12000)
 p.goto(sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8087/')
 open_demo(p)
 p.wait_for_timeout(300)
 p.set_default_timeout(6000)
 p.click('button[data-page="0"]')
 geometry='JSON.stringify([s.vector,s.items])'
 original=p.evaluate(geometry)
 p.click('#dims')
 for unit,k,suffix in [('cm',10,'см'),('mm',1,'мм'),('cm',10,'см'),('mm',1,'мм')]:
  p.click('[data-unit='+unit+']')
  assert p.get_attribute('[data-unit='+unit+']','aria-pressed')=='true'
  assert p.evaluate(geometry)==original
  assert str(2700//k)+' '+suffix in p.inner_text('#planSummary')
  assert p.evaluate('tables()[0][2][0][3]')==2700//k
  assert 'Размеры в '+suffix in p.evaluate('report()')
  assert p.evaluate("""[...document.querySelectorAll('[data-length]')].every(g=>Number(g.querySelector('text').textContent.replace(',','.'))===Number(g.dataset.length)/unitScale())""")
  p.locator('#vectors [data-wall="5"]').click()
  assert float(p.input_value('#thick'))==135/k
  assert suffix in p.inner_text('#modal')
  p.click('#cancel')
  p.click('[data-space="0"]')
  assert float(p.input_value('#ceiling'))==2700/k
  p.click('#cancel')
 p.locator('#planSummary').screenshot(path='/tmp/units.png')
 p.reload();p.click('button[data-page="0"]')
 assert p.get_attribute('[data-unit=mm]','aria-pressed')=='true'
 p.click('#group-windows summary')
 p.locator('#group-windows button').first.click()
 p.locator('.measureEdit').nth(1).click()
 assert p.inner_text('#inlineSize span')=='мм'
 p.fill('#inlineSize input','1123');p.keyboard.press('Enter')
 assert p.input_value('#wide')=='1123'
 p.click('#cancel')
 p.click('[data-unit=cm]')
 p.locator('#group-windows button').first.click()
 assert p.input_value('#wide')=='112.3'
 p.click('#cancel')
 p.click('[data-unit=mm]')
 p.click('#files')
 with p.expect_download() as download:p.click('#saveFile')
 assert json.loads(download.value.path().read_text())['lengthUnit']=='mm'
 p.click('#cancel')
 p.click('button[data-page="3"]')
 with p.expect_download() as download:p.click('#excel')
 with zipfile.ZipFile(download.value.path()) as file:
  sheet=file.read('xl/worksheets/s0.xml').decode()
  assert "Высота, мм" in file.read("xl/worksheets/s1.xml").decode()
  assert 'Потолок, мм' in sheet and '<v>2700</v>' in sheet
 p.evaluate('window.print=()=>{}')
 p.click('#printSheet')
 assert 'Размеры в мм' in p.text_content('#print h2')
 assert not errors
 print('units OK')
