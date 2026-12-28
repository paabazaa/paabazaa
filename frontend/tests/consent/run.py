"""Cookie-consent test in headless Chrome (real cookies, real localStorage, served over http://localhost).
Run from frontend/:  python3 tests/consent/run.py"""
import http.server, pathlib, re, subprocess, sys, tempfile, threading
from playwright.sync_api import sync_playwright

root = pathlib.Path(__file__).resolve().parents[2]
tmp = pathlib.Path(tempfile.mkdtemp(prefix='consent-'))
subprocess.run(['tsc', '--target', 'es2020', '--module', 'es2020', '--lib', 'es2020,dom', '--skipLibCheck', '--ignoreConfig', '--outDir', str(tmp), str(root / 'src/lib/consent.ts')], check=False)
js = re.sub(r'export ', '', (tmp / 'consent.js').read_text()) + "\nwindow.C={readConsent,analyticsAllowed,withdrawAnalytics,giveConsent,clearAnalyticsCookies,CONSENT_KEY};"
(tmp / 'index.html').write_text('<!doctype html><meta charset=utf-8><body>ok<script>' + js + '</script>')

class Q(http.server.SimpleHTTPRequestHandler):
    def __init__(s, *a, **k): super().__init__(*a, directory=str(tmp), **k)
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Q)
threading.Thread(target=srv.serve_forever, daemon=True).start()
url = f'http://localhost:{srv.server_address[1]}/'

fails = []
def check(label, cond):
    print(('PASS  ' if cond else 'FAIL  ') + label)
    if not cond: fails.append(label)

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    pg = b.new_page(); pg.goto(url)
    check('no stored choice -> analytics NOT allowed even with an id', pg.evaluate("C.analyticsAllowed(C.readConsent(),'G-TEST')") is False)
    check('no analytics id -> not allowed even after accepting', pg.evaluate("(C.giveConsent(), C.analyticsAllowed(C.readConsent(),''))") is False)
    check('accepted + id -> allowed', pg.evaluate("C.analyticsAllowed(C.readConsent(),'G-TEST')") is True)
    check('garbage stored value is treated as no choice', pg.evaluate("(localStorage.setItem(C.CONSENT_KEY,'yes'), C.readConsent())") is None)
    pg.evaluate("C.giveConsent()")
    pg.evaluate("document.cookie='_ga=GA1.1.1; path=/'; document.cookie='_ga_ABC123=GS1; path=/'; document.cookie='_gid=x; path=/'; document.cookie='session_pref=keep; path=/'")
    check('setup: analytics cookies exist', pg.evaluate("document.cookie").count('_ga') >= 2)
    pg.evaluate("C.withdrawAnalytics('G-TEST')")
    left = pg.evaluate("document.cookie")
    check('withdrawing deletes _ga, _ga_*, _gid cookies', '_ga' not in left and '_gid' not in left)
    check('withdrawing leaves unrelated cookies alone', 'session_pref=keep' in left)
    check('withdrawing stores "declined"', pg.evaluate("C.readConsent()") == 'declined')
    check('withdrawing disables the Google tag for this page', pg.evaluate("window['ga-disable-G-TEST']") is True)
    check('after withdrawal analytics is not allowed', pg.evaluate("C.analyticsAllowed(C.readConsent(),'G-TEST')") is False)
    pg.reload()
    check('choice survives a reload', pg.evaluate("C.readConsent()") == 'declined')
    b.close()
srv.shutdown()
print('COOKIE CONSENT TEST', 'FAILED' if fails else 'PASSED')
sys.exit(1 if fails else 0)
