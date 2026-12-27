"""Browser XSS test. Runs the frontend sanitizer AND the backend sanitizer output
through headless Chrome and fails if any payload executes script.
Usage (from frontend/): python3 tests/xss/run.py
Needs: tsc, php, google-chrome, python playwright."""
import json, subprocess, sys, tempfile, pathlib, re
from playwright.sync_api import sync_playwright

root = pathlib.Path(__file__).resolve().parents[2]
payloads = json.load(open(root.parent / 'backend/tests/fixtures/xss-payloads.json'))
tmp = pathlib.Path(tempfile.mkdtemp(prefix='xss-'))

# compile the real source files
subprocess.run(['tsc', '--target', 'es2020', '--module', 'es2020', '--lib', 'es2020,dom,dom.iterable', '--skipLibCheck', '--ignoreConfig',
                '--outDir', str(tmp / 'js'), str(root / 'src/lib/safeUrl.ts'), str(root / 'src/lib/sanitizeHtml.ts')], check=False)
safe = (tmp / 'js/safeUrl.js').read_text()
san = (tmp / 'js/sanitizeHtml.js').read_text()
san = re.sub(r"import .*?;\n", "", san)
bundle = re.sub(r"export ", "", safe) + "\n" + re.sub(r"export ", "", san) + "\nwindow.sanitizeHtml = %s; window.safeHref = safeHref;" % ('sanitizeHtml' if not __import__('os').environ.get('MUTATE') else '(h)=>h')

# backend sanitizer output for each payload
php = tmp / 'be.php'
php.write_text("<?php require '%s/backend/app/Services/HtmlSanitizer.php'; $p=json_decode(file_get_contents('%s'),true);"
               "echo json_encode(array_map(fn($x)=>App\\Services\\HtmlSanitizer::clean($x),$p));" % (root.parent, root.parent / 'backend/tests/fixtures/xss-payloads.json'))
backend_out = json.loads(subprocess.run(['php', str(php)], capture_output=True, text=True, check=True).stdout)

page = tmp / 'page.html'
page.write_text("<!doctype html><meta charset=utf-8><body><div id=o></div><script>window.__x=[];window.alert=window.confirm=window.prompt=function(){window.__x.push('dialog')};"
                "window.eval0=0;</script><script>%s</script>" % bundle)

fails = []
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    pg = b.new_page()
    pg.on('dialog', lambda d: (fails.append(('dialog', d.message)), d.dismiss()))
    pg.goto(page.as_uri())
    for name, outs in (('frontend', [pg.evaluate('(h)=>window.sanitizeHtml(h)', p) for p in payloads]), ('backend', backend_out)):
        for p, out in zip(payloads, outs):
            pg.evaluate('()=>{window.__x.length=0}')
            pg.evaluate("(h)=>{const d=document.getElementById('o');d.innerHTML=h;}", out)
            pg.wait_for_timeout(60)
            ran = pg.evaluate('()=>window.__x.length')
            bad = pg.evaluate("""()=>{const o=document.getElementById('o');const r=[];
              o.querySelectorAll('*').forEach(e=>{[...e.attributes].forEach(a=>{if(/^on/i.test(a.name))r.push('attr '+a.name);
                if(/^(href|src)$/i.test(a.name)&&/^\\s*(javascript|data|vbscript):/i.test(a.value.replace(/[\\s\\x00-\\x1f]/g,'')))r.push('url '+a.value)});
                if(/^(script|iframe|object|embed|svg|math|style|form)$/i.test(e.tagName))r.push('tag '+e.tagName)});return r}""")
            if ran or bad:
                fails.append((name, p, ran, bad))
    # frontend: safeHref table
    for u, ok in [('javascript:alert(1)', False), (' JaVa\tScRiPt:alert(1)', False), ('data:text/html,x', False),
                  ('https://a.test/x', True), ('/relative', True), ('vbscript:x', False), ('\u0001javascript:x', False)]:
        got = bool(pg.evaluate('(u)=>window.safeHref(u)', u))
        if got != ok: fails.append(('safeHref', u, got))
    b.close()
print(f'{len(payloads)} payloads x 2 sanitizers (frontend + backend)')
for f in fails: print('FAIL', f)
print('XSS BROWSER TEST', 'FAILED' if fails else 'PASSED')
sys.exit(1 if fails else 0)
