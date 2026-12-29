from playwright.sync_api import sync_playwright
import sys
with sync_playwright() as w:
    browser=w.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    page=browser.new_page()
    page.set_default_timeout(6000)
    page.goto(sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8087/')
    page.click('button[data-page="1"]')
    assert page.locator('#clearAll,.bar.bottom').count()==0
    assert page.locator('.controls button').count()==8
    assert page.locator('.tools button').count()==4
    for width in [1366,821,390,320]:
        page.set_viewport_size(dict(width=width,height=840))
        box=page.locator('.controls').bounding_box()
        stage=page.locator('#stage').bounding_box()
        print(width,box['width'])
        assert box['x']>=stage['x'] and 0<=stage['x']+stage['width']-box['x']-box['width']<=17
        assert 0<=box['y']-stage['y']<=17
    page.click('#plus')
    assert page.inner_text('#scale')=='120%'
    page.click('#fit')
    assert page.inner_text('#scale')=='100%'
    page.click('#dims')
    page.click('#sheet')
    page.click('#cancel')
    page.click('[data-tool=calibrate]')
    assert page.is_visible('#hint')
