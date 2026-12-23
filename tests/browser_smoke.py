"""Check the actual static site at phone and desktop widths."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def exercise(page):
    get = page.locator
    page.set_default_timeout(6500)
    get('#app').wait_for()
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    page.screenshot(path=ROOT / 'browser-checks' / f"{page.viewport_size['width']}.png")
    assert '2,791' in get('#lists').inner_text()
    assert 'Tesla Model Y' in get('.pane').first.locator('button').first.inner_text()
    assert 'Toyota Prius PHEV' in get('.pane').last.locator('button').first.inner_text()
    get('#abs').click()
    get('#a').select_option('Canada')
    assert '12,009' in get('#lists').inner_text()
    get('#more').click()
    assert get('.pane').first.locator('button').count() > 5
    get('.pick').first.click()
    assert 'Chevrolet Bolt' in get('#name').inner_text()
    get('summary').first.click()
    get('#focus details small').first.wait_for()
    assert get('#csv').get_attribute('href').endswith('.csv')
    get('#kind').select_option('Lease')
    get('#power').select_option('BEV')
    get('#period').select_option('2026-11')
    page.reload()
    get('#app').wait_for()
    assert get('#kind').input_value()=='Lease'
    assert get('#period').input_value()=='2026-11'
    assert get('#timeline .selected').count()==1
    get('#reset').click()
    assert get('#choose').input_value()=='Tesla Model Y'
    previous = page.url
    get('#how').click()
    assert get('#method').evaluate("d => d.open")
    assert page.url == previous
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")


def main():
    (ROOT / 'browser-checks').mkdir(exist_ok=True)
    handler = partial(SimpleHTTPRequestHandler, directory=str(ROOT / 'dist'))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pl:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pl.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
        try:
            for width in (375, 1280):
                errors = []
                page = browser.new_page(viewport={'width': width, 'height': 850})
                page.on('pageerror', lambda error: errors.append(str(error)))
                page.route('**/assets/tool-metrics.js', lambda r: r.fulfill(body=''))
                page.goto(f'http://127.0.0.1:{server.server_port}/')
                exercise(page)
                assert not errors, errors
                page.close()
        finally:
            browser.close()
            server.shutdown()


if __name__ == '__main__':
    main()
