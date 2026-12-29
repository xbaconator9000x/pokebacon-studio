#!/usr/bin/env python3
"""Actual mobile map editor regression, using synthetic project artwork and touch input.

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
debug = """\nwindow.__layerProof=()=>({map:structuredClone(m()),cam:{...cam},
 activeTool,activeLayer,activePanel,visible:{...visible},pickLayerOnly,brush:{...brush},
 wallErase:world?.state.erase,history:history.length});"""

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
        fixture = page.evaluate("""async () => {
          const {newProject}=await import('/model.js'), p=newProject('Layer controls regression'), m=p.maps[0];
          const a='ekat-s-public-tiles-the-basics',
                tile=(sx,sy)=>({a,sx,sy,size:16});
          m.layers.ground.fill(tile(16,624));
          const first=6*m.width+4, covered=6*m.width+17;
          m.layers.details[first]=tile(0,112);
          m.layers.details[covered]=tile(32,112);
          m.layers.details[17*m.width+4]=tile(0,144);
          m.layers.details[17*m.width+17]=tile(32,144);
          m.layers.overhead[covered]=tile(16,608);
          m.layers.objects[18*m.width+1]=tile(0,112);
          m.objects.push({id:'fixture-object',assetId:a,x:3,y:3,w:1,h:1,sx:16,sy:624,sw:16,sh:16,
             collisionChoice:'keep'});
          const {walls}=await (await fetch('/assets/smart-catalog.json')).json(), style=walls[0];
          p.wallStyles=[style];m.wallCells=Array(m.width*m.height).fill(null);
          for(const [x,y]of [[19,8],[20,8],[21,8],[4,6]])m.wallCells[y*m.width+x]={styleId:style.id};
          return JSON.stringify(p);
        }""")
        page.locator("#projectInput").set_input_files(
            {"name": "synthetic.pokebacon.json", "mimeType": "application/json", "buffer": fixture.encode()})
        page.wait_for_function("""document.querySelector('#projectTitle').textContent==='Layer controls regression'
            && !document.querySelector('#dialog').open
            && document.querySelector('#saveState').textContent==='Saved on device'""", timeout=60000)

        def state():
            return page.evaluate("window.__layerProof()")

        def open_layers():
            if "closed" in page.locator("#panel").get_attribute("class"):
                page.locator("#activeLayerButton").click()
            page.locator("#layerEditHeading").wait_for()

        def tap(x, y):
            page.locator("#fitButton").click()
            page.wait_for_timeout(80)
            c = state()["cam"]
            box = page.locator("#canvas").bounding_box()
            page.touchscreen.tap(box["x"] + c["x"] + (x + .5) * 16 * c["scale"],
                                 box["y"] + c["y"] + (y + .5) * 16 * c["scale"])
            page.wait_for_timeout(120)
            return state()

        def unchanged(st, keys):
            for key in keys:
                assert st["map"][key] == original[key], key

        original = state()["map"]
        open_layers()
        page.locator('[data-layer="details"]').click()
        assert state()["activeLayer"] == "details"
        assert "4 tiles" in page.locator('[data-layer="details"]').inner_text()
        page.locator('[data-visible="details"]').uncheck()
        assert not state()["visible"]["details"]
        if args.screens:
            page.wait_for_timeout(4500)
            page.screenshot(path=str(args.screens / "layer-controls.png"))
        page.locator('[data-layer-action="erase"]').click()
        assert state()["activeLayer"] == "details" and state()["activeTool"] == "erase"
        assert state()["visible"]["details"], "Editing a hidden layer reveals it"
        assert "closed" in page.locator("#panel").get_attribute("class")
        erased = tap(4, 6)
        assert erased["map"]["layers"]["details"][6 * 32 + 4] is None
        for key in ["ground", "objects", "overhead"]:
            assert erased["map"]["layers"][key] == original["layers"][key]
        unchanged(erased, ["objects", "wallCells"])
        page.locator("#undoButton").click()
        assert state()["map"]["layers"] == original["layers"]
        page.locator("#redoButton").click()
        assert state()["map"]["layers"]["details"][6 * 32 + 4] is None
        page.locator("#undoButton").click()

        open_layers()
        page.locator('[data-layer-action="pick"]').click()
        assert state()["pickLayerOnly"]
        empty = tap(2, 2)
        assert empty["activeTool"] == "pick"
        unchanged(empty, ["layers", "wallCells", "objects"])
        picked = tap(17, 6)
        expected = original["layers"]["details"][6 * 32 + 17]
        assert picked["activeLayer"] == "details" and picked["activeTool"] == "brush"
        assert picked["brush"]["assetId"] == expected["a"]
        assert [picked["brush"][key] for key in ["sx", "sy"]] == [expected["sx"], expected["sy"]]
        painted = tap(4, 6)
        assert painted["map"]["layers"]["details"][6 * 32 + 4]["sx"] == expected["sx"]
        for key in ["ground", "objects", "overhead"]:
            assert painted["map"]["layers"][key] == original["layers"][key]
        unchanged(painted, ["objects", "wallCells"])
        page.locator("#undoButton").click()
        assert state()["map"]["layers"] == original["layers"]

        open_layers()
        assert "4 tiles" in page.locator("#layerWallCount").inner_text()
        page.locator("#layerEraseWalls").scroll_into_view_if_needed()
        if args.screens:
            page.wait_for_timeout(4500)
            page.screenshot(path=str(args.screens / "wall-controls.png"))
        collision = lambda x, y: page.evaluate("""async ([x,y]) => {
          const {movementAt}=await import('/world-model.js');
          return movementAt(window.__layerProof().map,x,y).collision;
        }""", [x, y])
        assert collision(20, 8) == 1
        page.locator("#layerEraseWalls").click()
        assert state()["activeTool"] == "wall" and state()["wallErase"]
        after = tap(20, 8)
        assert after["map"]["wallCells"][8 * 32 + 20] is None
        assert sum(v is not None for v in after["map"]["wallCells"]) == 3
        unchanged(after, ["layers", "objects"])
        assert collision(20, 8) == 0, "Deleting a wall releases its automatic collision"
        page.locator("#undoButton").click()
        assert state()["map"]["wallCells"] == original["wallCells"]
        page.locator("#redoButton").click()
        assert state()["map"]["wallCells"][8 * 32 + 20] is None
        page.wait_for_function("document.querySelector('#saveState').textContent==='Saved on device'",
                               timeout=30000)
        page.reload(wait_until="domcontentloaded")
        page.wait_for_function("document.querySelector('#loading').hidden && !!document.querySelector('#home')",
                               timeout=60000)
        page.locator("#closeDialog").click()
        page.wait_for_function("document.querySelector('#projectTitle').textContent==='Layer controls regression'")
        cold = state()
        assert cold["map"]["wallCells"][8 * 32 + 20] is None
        unchanged(cold, ["layers", "objects"])
        assert not errors, errors
        browser.close()
finally:
    server.shutdown()

print("PASS actual mobile layer controls: hidden-layer reveal, isolated erasure, covered/empty layer picker,"
      " isolated paint, separate fences/walls and automatic collision, undo/redo, cold reopen.")
