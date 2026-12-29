import sys
from playwright.sync_api import sync_playwright

with sync_playwright() as w:
    b=w.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    p=b.new_page(viewport={'width':1440,'height':860})
    p.set_default_timeout(12000)
    p.goto(sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8087/')
    p.click('button[data-page="1"]')
    width=lambda selector:p.locator(selector).bounding_box()['width']
    assert p.inner_text('#sidebar h2')=='Устройства'
    assert 'Выберите группу' not in p.inner_text('#sidebar')
    initial=width('#sidebar')
    p.mouse.move(initial,440)
    p.mouse.down()
    p.mouse.move(initial+92,440,steps=8)
    p.mouse.up()
    new=width('#sidebar')
    print(initial,new)
    assert abs(new-initial-92)<1
    stage=width('#stage')
    p.fill('#query','диммер')
    p.click('#fold')
    assert p.locator('#stage').bounding_box()['x']==0
    assert p.locator('#fold').evaluate("el=>getComputedStyle(el).borderRadius==='50%' && el.offsetWidth===el.offsetHeight")
    assert width('#stage')>stage and not p.is_visible('#catalogBody')
    p.click('#fold')
    assert p.input_value('#query')=='диммер'
    p.reload()
    assert width('#sidebar')==new
    p.press('#splitter','ArrowLeft')
    assert width('#sidebar')==new-10
    p.set_viewport_size({'width':390,'height':844})
    assert not p.is_visible('#splitter')
    p.click('#fold')
    assert not p.is_visible('#catalogBody')
    p.click('#fold')
    assert p.is_visible('#catalogBody')
    print('OK')
