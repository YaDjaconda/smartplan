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
 assert p.locator('#overview').is_hidden()
 assert p.locator('#deviceSummary b').all_text_contents()[:4]==['16','2','0','0']
 p.locator('#inspector').screenshot(path='/tmp/summary.png')
 p.click('.pin[data-j="0"]')
 assert not p.is_visible('#deviceSummary')
 p.click('#cancel')
 p.wait_for_selector('#deviceSummary')
 p.click('button[data-page="3"]')
 p.click('#estimate')
 p.click('#budgetToggle')
 p.locator('[data-price]').first.fill('250')
 p.click('#backToDocs')
 p.click('#shopping')
 assert '250' in p.inner_text('#modal')
 p.click('#cancel')
 p.click('button[data-page="1"]')
 assert p.is_visible('#deviceSummary') and not errors
 print('summary OK')
