"""Run against a local static server with Playwright and Chromium."""
import sys
from playwright.sync_api import sync_playwright

url = sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8000/'
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    for mode in ('normal', 'blocked'):
        page = browser.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        if mode == 'blocked':
            page.route('**/supabase.js*', lambda route: route.abort())
            page.add_init_script("Object.defineProperty(window,'sessionStorage',{get(){throw Error('denied')}})")
        page.goto(url)
        page.wait_for_selector('[data-use=wall]', timeout=10000)
        assert page.locator('.pin').count() == 0
        assert page.locator('.item').count() == 64
        assert not errors, errors
        page.click('#projects')
        page.wait_for_selector('#field' if mode=='normal' else '#account a[href="./"]')
        if mode=='blocked':
            page.get_by_text('Открыть холст без входа').click(timeout=5000)
            page.wait_for_selector('[data-use=wall]')
        print(mode, 'OK')
        page.close()
