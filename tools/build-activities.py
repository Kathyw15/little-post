"""Run at repository root to regenerate the static print activities."""
from playwright.sync_api import sync_playwright
from pathlib import Path
from base64 import b64decode
with sync_playwright() as pl:
    browser=pl.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    page=browser.new_page()
    page.add_script_tag(path='tools/activity-art.js')
    for i in range(12):
        for side in ('left','right'):
            jpeg=page.evaluate(f"activity({i},{int(side=='right')})")
            Path(f'public/activities/{i}-{side}.jpg').write_bytes(b64decode(jpeg))
