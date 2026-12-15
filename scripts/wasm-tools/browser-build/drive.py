import sys,json,time,base64
from playwright.sync_api import sync_playwright
limit=int(sys.argv[1]) if len(sys.argv)>1 else 0
with sync_playwright() as p:
    b=p.chromium.launch(args=['--js-flags=--max-old-space-size=8192']);pg=b.new_page()
    pg.on('pageerror',lambda e:print('E',e,flush=True))
    pg.goto('http://localhost:9141/app/index.html');pg.evaluate(f'start({limit})')
    seen=0
    while True:
        time.sleep(10)
        m=pg.evaluate('window.msgs.length')
        if m>seen:
            print(json.dumps(pg.evaluate(f'window.msgs.slice({seen})'))[:600],flush=True);seen=m
        f=pg.evaluate('window.final||null')
        if f:
            print('FINAL',json.dumps(f)[:3000],flush=True)
            if f.get('ok'):
                for _ in range(60):
                    if pg.evaluate('!!window.romB64'):break
                    time.sleep(2)
                open('out.gba','wb').write(base64.b64decode(pg.evaluate('window.romB64')))
            break
    b.close()
