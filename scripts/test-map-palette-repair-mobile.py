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

def hidden_fixture():
    """One visible source pixel and a whole covered source-colour subtile."""
    project = fixture()
    a = project["assets"][0]
    source, retained, cover = 31, 31 << 5, (31 << 10) | 31
    rgb = lambda c: tuple(round((c >> s & 31)*255/31) for s in (0,5,10))
    palette = [source, retained] + [i << 10 for i in range(1,15)]
    pixels = bytearray()
    for y in range(16):
        for x in range(48):
            if x >= 32:
                c = cover
            elif x >= 16:
                c = source if x < 24 and y < 8 else retained
            elif x < 8 and y < 8 and y*8+x < len(palette):
                c = palette[y*8+x]
            else:
                c = retained
            pixels.extend((*rgb(c),255))
    a["data"] = "data:image/png;base64,"+base64.b64encode(png(pixels,48,16)).decode()
    m = project["maps"][0]
    m["name"] = "Covered artwork"
    m["layers"]["ground"] = [None]*96
    m["layers"]["details"] = [None]*96
    def tile(sx, role):
        return {"a":a["id"],"sx":sx,"sy":0,"size":16,"renderRole":role}
    m["layers"]["ground"][4*12+6] = tile(0,"ground")
    m["layers"]["ground"][4*12+7] = tile(16,"ground")
    m["layers"]["details"][4*12+7] = tile(32,"behind")
    second = json.loads(json.dumps(m))
    second.update(id=str(uuid.uuid4()),name="Other map",world={"x":300,"y":0})
    second["layers"]["ground"][4*12+6] = None
    second["layers"]["details"][4*12+7] = None
    project["maps"].append(second)
    project["name"] = "Covered palette regression"
    return project, source, retained, rgb(source), rgb(retained), rgb(cover)


def check_hidden_art(page, td):
    project, source, target, original_rgb, merged_rgb, covered_rgb = hidden_fixture()
    path = Path(td)/"hidden.pokebacon.json"
    path.write_text(json.dumps(project))
    page.locator("#projectInput").set_input_files(path)
    page.wait_for_function("document.querySelector('#projectTitle')?.textContent==='Covered palette regression'")
    page.wait_for_function("document.querySelector('#saveState')?.textContent==='Saved on device'")
    page.wait_for_function("document.querySelector('#paletteMeter')?.textContent.includes('1 tile over 15 colours')")
    page.locator("#paletteMeter").click()
    page.locator("#paletteRepairTile").select_option("12,8")
    rare=page.locator(f'#paletteRepairSwatches [data-colour="{source}"]')
    kept=page.locator(f'#paletteRepairSwatches [data-colour="{target}"]')
    assert rare.get_attribute("data-map-pixels")=="1"
    assert rare.get_attribute("data-tile-pixels")=="1"
    assert "visible map pixels" in rare.get_attribute("aria-label")
    assert "Counts show visible pixels; covered artwork with the same colour also changes." in page.locator("#paletteRepairUsage").inner_text()
    def pixels(x,y,w=1,h=1):
        return page.locator("#paletteRepairMap").evaluate(
            "(c, box) => Array.from(c.getContext('2d').getImageData(...box).data)",[x,y,w,h])
    def open_palette():
        page.locator("#paletteMeter").click()
        canvas=page.locator("#paletteRepairMap")
        canvas.wait_for()
        assert canvas.get_attribute("width")=="192" and canvas.get_attribute("height")=="128"
    def close_palette():
        page.locator("#cancelDialog").click()
    def check_patch(rgb):
        assert pixels(112,64,8,8)==list((*rgb,255))*64
    rare.click()
    kept.click()
    page.locator("#paletteRepairMerge").click()
    assert "over 15" not in page.locator("#paletteRepairStatus").inner_text()
    check_patch(covered_rgb)
    page.locator("#submitDialog").click()
    page.wait_for_function("!document.querySelector('#paletteMeter')?.textContent.includes('over 15 colours')")
    page.locator("#undoButton").click()
    page.wait_for_function("document.querySelector('#paletteMeter')?.textContent.includes('1 tile over 15 colours')")
    page.locator("#redoButton").click()
    page.wait_for_function("!document.querySelector('#paletteMeter')?.textContent.includes('over 15 colours')")
    # Reveal the affected source patch by actually erasing the Details covering
    # tile; no mutation through test hooks or source data.
    page.locator('[data-panel="layers"]').click()
    page.locator('[data-layer="details"]').click()
    page.locator('[data-layer-action="erase"]').click()
    page.locator("#fitButton").click()
    page.wait_for_timeout(150)
    # Find the centre of the single magenta cover in the real displayed map.
    # Canvas-space pixels include device scaling, so map to client coordinates.
    location=page.locator("#canvas").evaluate("""(c, rgb)=>{
        const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
        let minX=c.width,minY=c.height,maxX=-1,maxY=-1;
        for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){
            const i=(y*c.width+x)*4;
            if(d[i]===rgb[0]&&d[i+1]===rgb[1]&&d[i+2]===rgb[2]&&d[i+3]===255){
                minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);
            }
        }
        if(maxX<0||maxY<0)throw Error('Synthetic cover not visible on map');
        const r=c.getBoundingClientRect();
        return [r.left+(minX+maxX+1)/2*r.width/c.width,r.top+(minY+maxY+1)/2*r.height/c.height];
    }""",list(covered_rgb))
    page.touchscreen.tap(*location)
    page.wait_for_timeout(1000)
    open_palette()
    check_patch(merged_rgb)
    close_palette()
    page.locator("#undoButton").click()
    open_palette()
    check_patch(covered_rgb)
    close_palette()
    page.locator("#redoButton").click()
    open_palette()
    check_patch(merged_rgb)
    close_palette()
    # Same shared asset on the other map never receives the current map's merge.
    def choose_map(name):
        page.locator('[data-panel="maps"]').click()
        page.locator('#mapCards button').filter(has_text=name).click()
        page.locator("#mapTitle").get_by_text(name,exact=True).wait_for()
    choose_map("Other map")
    open_palette()
    check_patch(original_rgb)
    close_palette()
    choose_map("Covered artwork")
    open_palette()
    check_patch(merged_rgb)
    close_palette()
    # Prove the editable portable result retained source pixels, map-local
    # mapping and the actual erased Details placement before cold reopen.
    page.locator("#exportButton").click()
    page.locator("#exportProject").click()
    with page.expect_download() as dl:
        page.locator("#readySave").click()
    output=Path(td)/"hidden-export.json";dl.value.save_as(output)
    saved=json.loads(output.read_text())
    assert saved["maps"][0]["paletteMerges"]==[[source,target]]
    assert "paletteMerges" not in saved["maps"][1]
    assert saved["assets"][0]["data"]==project["assets"][0]["data"]
    assert saved["maps"][0]["layers"]["details"][4*12+7] is None
    assert saved["maps"][0]["layers"]["ground"]==project["maps"][0]["layers"]["ground"]
    assert saved["maps"][1]["layers"]==project["maps"][1]["layers"]
    page.reload()
    page.locator("#homeResume").wait_for()
    page.locator("#homeResume").click()
    open_palette()
    check_patch(merged_rgb)
    close_palette()
    choose_map("Other map")
    open_palette()
    check_patch(original_rgb)
    close_palette()
    print("PASS hidden palette: 1 visible pixel counted; covered 64-pixel patch merges on reveal; other map and source unchanged; undo/redo, export and cold reopen")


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
        check_hidden_art(page,td)
        assert not errors, errors
        browser.close()
        print("PASS actual mobile palette: warning, swatches, manual merge, undo/redo, cancellation, portable JSON and reload")
finally:
    server.shutdown()
