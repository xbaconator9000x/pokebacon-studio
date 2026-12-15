import sys,json,time,base64
from playwright.sync_api import sync_playwright
def save(pg,path):
    for _ in range(90):
        if pg.evaluate('!!window.romB64'):break
        time.sleep(2)
    open(path,'wb').write(base64.b64decode(pg.evaluate('window.romB64')));pg.evaluate('window.romB64=null')
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page();pg.on('pageerror',lambda e:print('E',e,flush=True))
    pg.goto('http://localhost:9141/app/index.html');pg.evaluate('start(0)')
    while not pg.evaluate('window.final||null'): time.sleep(10)
    f=pg.evaluate('window.final');print('FULL',f['ok'],round(f['ms']/1000),'s',flush=True)
    save(pg,'out_full.gba')
    def edit(files):
        pg.evaluate('window.rebuilt=null');pg.evaluate('e=>window.W.postMessage({edit:e})',files)
        while not pg.evaluate('window.rebuilt||null'): time.sleep(2)
        r=pg.evaluate('window.rebuilt');print('REBUILD',json.dumps(r)[:1500],flush=True);return r
    # 1: no-op change (same bytes)
    orig=open('proj/data/text/birch_speech.inc').read()
    edit({'data/text/birch_speech.inc':orig})
    # 2: real text change
    edit({'data/text/birch_speech.inc':orig.replace("That's why I study","That's why I LOVE")}); save(pg,'out_edit.gba')
    # 3: C change
    c=open('proj/src/field_control_avatar.c').read()
    edit({'src/field_control_avatar.c':c+'\n// edited in browser\n'}); save(pg,'out_edit2.gba')
    edit({'data/text/birch_speech.inc':orig,'src/field_control_avatar.c':c}); save(pg,'out_revert.gba')
    b.close()
