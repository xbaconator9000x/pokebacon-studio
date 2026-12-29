#!/usr/bin/env python3
"""Actual mobile tile inspector guidance regression, using synthetic project artwork and touch input.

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
debug = """\nwindow.__tileProbe=()=>({map:structuredClone(m()),assets:project.assets.map(a=>a.id),cam:{...cam},activeTool,history:history.length});"""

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
        fixture=page.evaluate("""async()=>{const {newProject}=await import('/model.js');const {setMovement}=await import('/world-model.js');const p=newProject('Tile inspector practice'),m=p.maps[0];setMovement(m,4,4,{mode:'behind',collision:0,elevation:3,behavior:0,overrideObjects:true});return JSON.stringify(p)}""")
        page.locator('#projectInput').set_input_files({'name':'synthetic.pokebacon.json','mimeType':'application/json','buffer':fixture.encode()});page.wait_for_function("document.querySelector('#projectTitle').textContent==='Tile inspector practice'")
        baseline=page.evaluate('window.__tileProbe()');page.locator('#moreMapTools').click();page.locator('[data-map-action="rules"]').click();page.locator('#movementInspect').click();page.locator('#fitButton').click()
        box=page.locator('#canvas').bounding_box();cam=page.evaluate('window.__tileProbe().cam');page.touchscreen.tap(box['x']+cam['x']+4.5*16*cam['scale'],box['y']+cam['y']+4.5*16*cam['scale']);page.locator('#tileRule').wait_for();assert page.locator('#tileRule').input_value()=='behind';assert page.locator('#tileCollision').input_value()=='0';assert page.locator('#tileHeight').input_value()=='3';assert page.locator('#tileBehavior').input_value()=='0'
        summary=page.get_by_text('What do these tile values mean?',exact=True);summary.click();assert page.get_by_text('Raised paths need a compatible native bridge or crossing:',exact=False).is_visible();assert page.get_by_text('For a tree canopy, use Walk behind',exact=False).is_visible();assert page.locator('#tileRule').input_value()=='behind';assert page.locator('#tileCollision').input_value()=='0'
        if args.screens:summary.scroll_into_view_if_needed();page.screenshot(path=str(args.screens/'inspector-help.png'))
        page.locator('#closeDialog').click();state=page.evaluate('window.__tileProbe()');assert state['map']==baseline['map'];print('PASS actual mobile inspector values, expandable canopy and elevated crossing help, no map mutation')
        assert not errors,errors;browser.close()
finally:server.shutdown()
