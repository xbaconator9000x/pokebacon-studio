#!/usr/bin/env python3
"""Exercise the real mobile palette warning, manual repair and project roundtrip.
Uses only synthetic pixels; no user project or ROM is required."""
import argparse
import base64
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import struct
import tempfile
import threading
import uuid
import zlib
from playwright.sync_api import sync_playwright

cli = argparse.ArgumentParser()
cli.add_argument("--chromium", default=os.getenv("MAP_STUDIO_CHROMIUM", "/usr/bin/chromium"))
cli.add_argument("--dist", type=Path, default=Path("dist"))
cli.add_argument("--single-process", action="store_true")
args = cli.parse_args()

class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

def chunk(kind, data):
    return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))

def png(pixels, w, h):
    rows = b"".join(b"\0" + bytes(pixels[y*w*4:(y+1)*w*4]) for y in range(h))
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w,h,8,6,0,0,0))
            + chunk(b"IDAT", zlib.compress(rows)) + chunk(b"IEND", b""))

def fixture():
    w, h = 48, 16
    pixels = bytearray()
    for y in range(h):
        for x in range(w):
            color = (132,173,90) if x < 16 or x >= 32 else (223,202,140)
            if 32 <= x < 40 and y < 8:
                i = (y//2)*4 + (x-32)//2
                color = tuple(round(v*255/31) for v in (10+i, 15+i, 8+i))
            pixels += bytes((*color,255))
    a = {"id":"map-tutorial-art", "name":"Synthetic tutorial tiles", "width":w,"height":h,
         "tileSize":16,"data":"data:image/png;base64,"+base64.b64encode(png(pixels,w,h)).decode()}
    mid = str(uuid.uuid4())
    def tile(sx,role): return {"a":a["id"],"sx":sx,"sy":0,"size":16,"renderRole":role}
    ground = [tile(16 if i//12==3 else 0,"ground") for i in range(96)]
    details = [None]*96
    details[4*12+6] = tile(32,"behind")
    m = {"id":mid,"name":"Example map","width":12,"height":8,"renderIntentVersion":1,"background":"#aacb85",
         "layers":{"ground":ground,"details":details,"objects":[None]*96,"overhead":[None]*96},
         "objects":[],"markers":[],"reference":None,"notes":"","world":{"x":0,"y":0}}
    return {"format":"pokebacon-map-studio","version":1,"id":str(uuid.uuid4()),"name":"Palette regression",
            "tileSize":16,"activeMapId":mid,"maps":[m],"assets":[a],"links":[]}

server = ThreadingHTTPServer(("127.0.0.1",0),partial(QuietHandler,directory=str(args.dist.resolve())))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f"http://127.0.0.1:{server.server_port}"
try:
    with tempfile.TemporaryDirectory() as td, sync_playwright() as pw:
        path=Path(td)/"test.pokebacon.json"
        original=fixture(); path.write_text(json.dumps(original))
        flags=["--no-sandbox","--disable-dev-shm-usage"] + (["--single-process","--no-zygote"] if args.single_process else [])
        browser=pw.chromium.launch(executable_path=args.chromium,args=flags)
        context=browser.new_context(viewport={"width":412,"height":915},is_mobile=True,has_touch=True,accept_downloads=True,service_workers="block")
        page=context.new_page()
        errors=[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.route("**/*",lambda route:route.continue_() if route.request.url.startswith(url) else route.abort())
        page.goto(url)
        page.locator("#homeImport").wait_for()
        page.locator("#projectInput").set_input_files(path)
        page.wait_for_function("document.querySelector('#paletteMeter')?.textContent.includes('1 tile over 15 colours')")
        page.locator("#paletteMeter").click()
        page.locator("#paletteRepairTile").select_option("12,8")
        swatches=page.locator("#paletteRepairSwatches button")
        assert swatches.count()==16
        usage=swatches.evaluate_all("bs=>bs.map(b=>[Number(b.dataset.mapPixels),Number(b.dataset.tilePixels),b.innerText])")
        assert [x[0] for x in usage]==sorted(x[0] for x in usage)
        assert sum(x[1] for x in usage)==64
        assert all("Tile " in x[2] and "Map " in x[2] for x in usage)
        swatches.nth(14).click(); swatches.nth(15).click()
        page.locator("#paletteRepairMerge").click()
        assert "1 colour replacement" in page.locator("#paletteRepairStatus").inner_text()
        assert "over 15" not in page.locator("#paletteRepairStatus").inner_text()
        page.locator("#paletteRepairUndo").click()
        assert "1 tile over 15 colours" in page.locator("#paletteRepairStatus").inner_text()
        page.locator("#paletteRepairTile").select_option("12,8")
        swatches.nth(14).click(); swatches.nth(15).click()
        page.locator("#paletteRepairMerge").click()
        page.locator("#submitDialog").click()
        page.wait_for_function("!document.querySelector('#paletteMeter')?.textContent.includes('over 15 colours')")
        page.locator("#undoButton").click()
        page.wait_for_function("document.querySelector('#paletteMeter')?.textContent.includes('1 tile over 15 colours')")
        page.locator("#redoButton").click()
        page.wait_for_function("!document.querySelector('#paletteMeter')?.textContent.includes('over 15 colours')")
        page.locator("#paletteMeter").click()
        page.locator("#paletteRepairReset").click()
        assert "1 tile over 15 colours" in page.locator("#paletteRepairStatus").inner_text()
        page.locator("#cancelDialog").click()
        page.locator("#exportButton").click()
        page.locator("#exportProject").click()
        with page.expect_download() as dl:
            page.locator("#readySave").click()
        out=Path(td)/"export.json"; dl.value.save_as(out)
        saved=json.loads(out.read_text())
        assert len(saved["maps"][0]["paletteMerges"])==1
        assert saved["maps"][0]["layers"]==original["maps"][0]["layers"]
        assert saved["assets"][0]["data"]==original["assets"][0]["data"]
        page.reload()
        if page.locator("#homeResume").is_visible():
            page.locator("#homeResume").click()
        page.wait_for_function("document.querySelector('#paletteMeter')?.textContent.includes('Palettes') && !document.querySelector('#paletteMeter')?.textContent.includes('over 15 colours')")
        assert not errors, errors
        browser.close()
        print("PASS actual mobile palette: warning, swatches, manual merge, undo/redo, cancellation, portable JSON and reload")
finally:
    server.shutdown()
