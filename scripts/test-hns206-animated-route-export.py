#!/usr/bin/env python3
# Requires Playwright and a built Chromium. Serve dist/ over localhost first.
# Follow with scripts/verify-hns206-animated-route-export.mjs on the private download.
from playwright.sync_api import sync_playwright
from pathlib import Path
import argparse
from hashlib import sha256
cli=argparse.ArgumentParser(description="Animated Route 39 export phone acceptance on a private exact H&S ROM.")
cli.add_argument("rom",type=Path)
cli.add_argument("--url",default="http://127.0.0.1:8771/")
cli.add_argument("--out",type=Path,required=True,help="Private output folder, outside the source checkout")
cli.add_argument("--chromium",help="Optional executable override for Playwright")
args=cli.parse_args()
assert sha256(args.rom.read_bytes()).hexdigest()=="cdfb9e1f83f72c05cb47af40fdf5635567b1973bcb759e070ad0971f67a49191", "Supply your own exact retail H&S 2.0.6 ROM."
args.out.mkdir(parents=True,exist_ok=True)
def click_tile(page,x,y):
 page.locator('#fitButton').click()
 pos=page.evaluate("""([x,y])=>{const v=document.querySelector('#viewport').getBoundingClientRect(),c=document.querySelector('#canvas').getBoundingClientRect(),q=s=>document.querySelector(s).getBoundingClientRect(),r=q('.toolrow'),b=q('.mapbar'),p=q('#panel');const L=r.width?Math.max(0,r.right-v.left):0,T=b.height?Math.max(0,b.bottom-v.top):0;const side=p.width&&p.width<=v.width*.9&&p.left>v.left+v.width/2&&p.height>v.height*.6;const R=side?Math.max(0,v.right-p.left):0,B=p.height&&(p.width>v.width*.9||document.querySelector('#panel.closed'))?Math.max(0,Math.min(v.height*.8,v.bottom-p.top)):0,e=document.querySelector('#viewport'),w=Math.max(80,e.clientWidth-L-R),h=Math.max(80,e.clientHeight-T-B),pad=L?10:34,s=Math.max(.15,Math.min(3,(w-pad*2)/640,(h-pad*2)/864));return {x:c.left+L+(w-640*s)/2+(x+.5)*16*s,y:c.top+T+(h-864*s)/2+(y+.5)*16*s};}""",[x,y])
 page.touchscreen.tap(pos['x'],pos['y'])
with sync_playwright() as p:
 c=p.chromium.launch(executable_path=args.chromium,headless=True,args=['--no-sandbox'])
 page=c.new_page(accept_downloads=True,viewport={'width':412,'height':915},is_mobile=True,has_touch=True,device_scale_factor=1)
 page.set_default_timeout(20000);page.on('pageerror',lambda err:print(err,flush=True))
 page.goto(args.url)
 page.locator('#romInput').set_input_files(str(args.rom.resolve()))
 page.locator('#romSearch').wait_for();page.locator('#romClear').click();page.locator('#romSearch').fill('Route 39')
 page.get_by_label('Select ROUTE 39 · 0.21',exact=True).check();page.locator('#submitDialog').click()
 page.locator('#romSearch').wait_for(state='hidden',timeout=150000)
 move=page.locator('[data-tool="move"]')
 if move.is_visible():move.click()
 click_tile(page,25,17)
 page.locator('#pinWorkbench').wait_for()
 if not page.locator('#panel').evaluate("e=>e.classList.contains('closed')") and page.locator('#panelCollapse').is_visible():page.locator('#panelCollapse').click()
 page.locator('#pinWorkbenchScript').tap()
 page.get_by_role('heading',name='Write original dialogue').wait_for()

 original=page.locator('#dialogueWriterPart').input_value()
 assert original.strip(),repr(original)
 page.locator('#dialogueWriterPart').fill('Farm notice')
 page.locator('#submitDialog').tap()
 page.get_by_role('heading',name='Write original dialogue').wait_for(state='hidden')
 (page.locator('#exportButton') if page.locator('#exportButton').is_visible() else page.locator('#shellExport')).tap()
 page.locator('#exportROM').tap()
 assert page.locator('#convertRomPalettes').is_disabled()
 assert not page.locator('#convertRomPalettes').is_checked()
 assert not page.locator('#staticRomArt').is_checked()
 assert 'ROUTE 39' in page.locator('#animatedPaletteHint').inner_text()
 page.screenshot(path=str(args.out/'Route-39-export-options.png'))
 page.locator('#submitDialog').tap()
 page.get_by_role('heading',name='Review your playable ROM').wait_for(timeout=180000)
 page.screenshot(path=str(args.out/'Route-39-export-review.png'))
 with page.expect_download(timeout=20000) as download:page.locator('#saveCompiledRom').click()
 download.value.save_as(str(args.out/'route39-edit.private.gba'))
 print('Animated Route 39: mobile dialogue edited, original tiles selected, ROM exported',flush=True)
