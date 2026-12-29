#!/usr/bin/env python3
"""Actual mobile palette pending status regression, using synthetic project artwork and touch input.

Run from the repo root with Playwright and Chromium installed:
  python scripts/test-map-layer-controls-mobile.py --chromium /path/to/chromium
The served app adds a read-only inspection hook solely for this test.
"""
import argparse
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import threading

from playwright.sync_api import sync_playwright

cli = argparse.ArgumentParser()
cli.add_argument("--chromium", default=os.getenv("MAP_STUDIO_CHROMIUM", "/usr/bin/chromium"))
cli.add_argument("--dist", type=Path, default=Path("dist"))
cli.add_argument("--app-overlay", type=Path, help="Optional uncommitted app.js for isolated local tests")
cli.add_argument("--screens", type=Path, help="Optional synthetic screenshot directory")
cli.add_argument("--single-process", action="store_true")
args = cli.parse_args()
root = args.dist.resolve()
source = (args.app_overlay or root / "app.js").read_text()
debug = """\nwindow.__paletteProbe=()=>({map:structuredClone(m()),assets:project.assets.map(a=>a.id),cam:{...cam},activeTool,history:history.length});"""

class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def do_GET(self):
        if self.path.split("?")[0] == "/app.js":
            body = (source + debug).encode()
            self.send_response(200)
            self.send_header("Content-Type", "text/javascript")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
        else:
            super().do_GET()

server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=str(root)))
threading.Thread(target=server.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{server.server_port}/"
chrome_args = ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu-shader-disk-cache",
               "--disk-cache-size=1000000"]
if args.single_process:
    chrome_args += ["--single-process", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]
if args.screens:
    args.screens.mkdir(parents=True, exist_ok=True)

try:
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=args.chromium, headless=True, args=chrome_args)
        context = browser.new_context(viewport={"width": 412, "height": 915}, is_mobile=True, has_touch=True,
                                      device_scale_factor=1, service_workers="block")
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(url, wait_until="domcontentloaded")
        page.wait_for_function("document.querySelector('#loading').hidden && !!document.querySelector('#home')",
                               timeout=60000)
        fixture = page.evaluate("""async()=>{const {newProject}=await import('/model.js'); const p=newProject('Synthetic palette undo test'); const m=p.maps[0]; m.background='#000000';for(const layer of Object.values(m.layers))layer.fill(null);m.objects=[];return JSON.stringify(p)}""")
        page.locator('#projectInput').set_input_files({'name':'synthetic.pokebacon.json','mimeType':'application/json','buffer':fixture.encode()})
        page.wait_for_function("document.querySelector('#paletteMeter').getAttribute('aria-label').includes('Palettes 1/13')")
        page.evaluate("""async()=>{const c=document.createElement('canvas');c.width=c.height=16;const g=c.getContext('2d');for(let y=0;y<16;y++)for(let x=0;x<16;x++){let i=((x%8)+(y%8)*8)%15+1;g.fillStyle='rgb('+Math.round(i*255/31)+',255,0)';g.fillRect(x,y,1,1);}const blob=await new Promise(r=>c.toBlob(r));const dt=new DataTransfer();dt.items.add(new File([blob],'Unique palette.png',{type:'image/png'}));document.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true}));}""")
        page.wait_for_function("window.__paletteProbe().activeTool==='stamp' && window.__paletteProbe().assets.length===1")
        page.wait_for_function("document.querySelector('#paletteMeter').getAttribute('aria-label').includes('Palettes 1/13')")
        base=page.evaluate('window.__paletteProbe()')
        for i in range(3):
            page.locator('#fitButton').click()
            box=page.locator('#canvas').bounding_box(); cam=page.evaluate('window.__paletteProbe().cam')
            page.touchscreen.tap(box['x']+cam['x']+4.5*16*cam['scale'],box['y']+cam['y']+4.5*16*cam['scale'])
            page.wait_for_function("window.__paletteProbe().map.objects.length===1")
            page.wait_for_function("document.querySelector('#paletteMeter').getAttribute('aria-label').includes('Palettes 2/13')")
            page.locator('#undoButton').click()
            page.wait_for_function("document.querySelector('#paletteMeter').getAttribute('aria-busy')==='true' && document.querySelector('#paletteMeter').textContent==='Recalculating…'")
            if args.screens and i==0:page.screenshot(path=str(args.screens/'palette-pending.png'))
            page.wait_for_function("document.querySelector('#paletteMeter').getAttribute('aria-busy')==='false' && document.querySelector('#paletteMeter').getAttribute('aria-label').includes('Palettes 1/13')")
            state=page.evaluate('window.__paletteProbe()');assert state['map']==base['map'] and len(state['assets'])==1
        page.locator('#paletteMeter').click();page.locator('#paletteRepairTile').wait_for()
        page.wait_for_function("document.querySelector('#paletteRepairTile option')?.textContent.includes('visible GBA map colours')")
        assert 'Unused library assets do not count' in page.locator('#dialog').inner_text()
        if args.screens:page.screenshot(path=str(args.screens/'palette-help.png'))
        print('Three actual mobile stamp/undo cycles pending and settled, asset count unchanged; repair help verified')
        assert not errors,errors
        browser.close()
finally:
    server.shutdown()
