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
    assert get('#race').is_visible()
    assert get('#explorer').is_hidden()
    assert get('#lanes button').count() == 3
    assert '568' not in get('#race').inner_text()
    page.get_by_role('button',name='Pick Toyota bZ').press('Enter')
    assert 'You got it!' in get('#finish').inner_text()
    assert '568 of 4,100' in get('#finish').inner_text()
    assert get('#lanes .first').count() == 1
    assert page.url.endswith('#race=show&region=British+Columbia&agreement=Lease')
    page.reload()
    get('#lanes button').first.wait_for()
    assert '568 of 4,100' in get('#finish').inner_text()
    assert 'You got it!' not in get('#finish').inner_text()
    get('#purchases').click()
    assert '2,637 of 14,923' in get('#finish').inner_text()
    get('#leases').click()
    get('#race-period').select_option('2026-07')
    assert '2 models tied' in get('#finish').inner_text()
    assert get('#lanes .first').count()==2
    get('#retry-race').click()
    page.get_by_role('button', name='Pick Ford Mach-E').click()
    assert 'You got it!' in get('#finish').inner_text()
    get('#race-period').select_option('')
    get('#next-race').click()
    assert get('#race-region').input_value() == 'Ontario'
    page.get_by_role('button',name='Pick Ford Mach-E').click()
    assert '1,124' in get('#finish').inner_text()
    get('#race-period').select_option('2026-03')
    get('#race-region').select_option('Yukon')
    assert get('#lanes button').count()==0
    assert 'No requests' in get('#finish').inner_text()
    get('#race-region').select_option('British Columbia')
    get('#race-period').select_option('')
    get('#inspect-race').click()
    get('#focus details small').first.wait_for()
    assert get('#choose').input_value()=='Toyota bZ'
    assert '568 of 4,100' in get('#focus').inner_text()
    assert get('#kind').input_value()=='Lease'
    get('#reset').click()
    assert '2,791' in get('#lists').inner_text()
    assert 'Tesla Model Y' in get('#lists .pane').first.locator('button').first.inner_text()
    assert 'Toyota Prius PHEV' in get('#lists .pane').last.locator('button').first.inner_text()
    get('#abs').click()
    get('#a').select_option('Canada')
    assert '12,009' in get('#lists').inner_text()
    get('#more').click()
    assert get('#lists .pane').first.locator('button').count() > 5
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
    get('#toQuota').click()
    get('#qBody').wait_for()
    get('#qEdition').select_option('0')
    assert get('#qFill').inner_text()=='40.3% used'
    assert '29,233' in get('#qLeft').inner_text()
    get('#cumulative').click()
    assert '19,767' in get('#qMonths').inner_text()
    assert '—' in get('#qMonths').inner_text()
    page.screenshot(path=ROOT / 'browser-checks' / f"quota-{page.viewport_size['width']}.png")
    get('#regEdition').select_option('0')
    get('#regPeriod').select_option('2026-07')
    get('#regOrigin').select_option('Asia')
    get('#regFuel').select_option('Zero-emission')
    assert '37,149' in get('#regStats').inner_text()
    get('#regBars button').first.click()
    assert '2017 Q1' in get('#regStats').inner_text()
    with page.expect_download() as info:
        get('#regExport').click()
    assert '37149' in info.value.path().read_text()
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    get('#qReturn').click()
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
            for width in (320, 390, 1280):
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
