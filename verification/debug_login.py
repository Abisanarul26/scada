
from playwright.sync_api import sync_playwright

def run():
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page()
        page.goto('http://localhost:3000/login')
        page.screenshot(path='verification/login_page.png')
        print(page.content())
        browser.close()

if __name__ == '__main__':
    run()
