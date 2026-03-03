
from playwright.sync_api import sync_playwright
import time

def run():
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page()
        print('Navigating to login...')
        page.goto('http://localhost:3000/login', timeout=60000)

        # Take pre-login screenshot
        page.screenshot(path='verification/pre_login.png')

        # Login using keyboard navigation if selectors fail
        print('Filling login form...')

        # Try to focus input
        page.keyboard.press('Tab')
        page.keyboard.press('Tab') # Assuming email is first input

        page.keyboard.type('admin@av.lk')
        page.keyboard.press('Tab')
        page.keyboard.type('AVR&D490')
        page.keyboard.press('Enter')

        print('Waiting for navigation...')
        time.sleep(5)

        print('Navigating to circuit...')
        page.goto('http://localhost:3000/circuit')

        # Take a screenshot
        time.sleep(10) # Give it plenty of time to render
        page.screenshot(path='verification/sld_overview.png')
        print('Screenshot taken.')

        browser.close()

if __name__ == '__main__':
    run()
