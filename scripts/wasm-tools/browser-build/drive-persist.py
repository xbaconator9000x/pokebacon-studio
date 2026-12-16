import sys,json,time,base64,shutil
from playwright.sync_api import sync_playwright
PROF='browser-profile'
def save(pg,path):
    for _ in range(120):
        if pg.evaluate('!!window.romB64'):break
        time.sleep(2)
    open(path,'wb').write(base64.b64decode(pg.evaluate('window.romB64')));pg.evaluate('window.romB64=null')
def wait(pg,expr):
    while not pg.evaluate(expr): time.sleep(3)
    return pg.evaluate(expr)
shutil.rmtree(PROF,ignore_errors=True)
with sync_playwright() as p:
    ctx=p.chromium.launch_persistent_context(PROF,headless=True);pg=ctx.new_page();pg.on('pageerror',lambda e:print('E',e,flush=True))
    pg.goto('http://localhost:9141/app/index.html');pg.evaluate('start(0)')
    f=wait(pg,'window.final||null');print('FULL',json.dumps({k:f.get(k) for k in ['ok','error','parseMs','ms','recipes','makeLog','save','romSize']}),flush=True);save(pg,'out_full.gba');ctx.close()
    ctx=p.chromium.launch_persistent_context(PROF,headless=True);pg=ctx.new_page();pg.on('pageerror',lambda e:print('E',e,flush=True))
    pg.goto('http://localhost:9141/app/index.html');pg.evaluate('restore()')
    r=wait(pg,'window.restored||null');print('RESTORE1',json.dumps(r)[:1200],flush=True);save(pg,'out_restore1.gba')
    orig=open('proj/data/text/birch_speech.inc').read()
    pg.evaluate('e=>window.W.postMessage({edit:e})',{'data/text/birch_speech.inc':orig.replace("That's why I study","That's why I LOVE")})
    r=wait(pg,'window.rebuilt||null');print('EDIT',json.dumps(r)[:800],flush=True);save(pg,'out_edit.gba');ctx.close()
    ctx=p.chromium.launch_persistent_context(PROF,headless=True);pg=ctx.new_page()
    pg.goto('http://localhost:9141/app/index.html');pg.evaluate('restore()')
    r=wait(pg,'window.restored||null');print('RESTORE2',json.dumps(r)[:1200],flush=True);save(pg,'out_restore2.gba');ctx.close()
