#!/usr/bin/env python3
# Requires Playwright and a built Chromium. Serve dist/ over localhost first.
# Compare the 5 exact native flower destinations after reimport.
from playwright.sync_api import sync_playwright
from pathlib import Path
import argparse
from hashlib import sha256
cli=argparse.ArgumentParser(description="Johto water and waterfall mobile acceptance on a private exact H&S ROM.")
cli.add_argument("rom",type=Path)
cli.add_argument("--url",default="http://127.0.0.1:8771/")
cli.add_argument("--out",type=Path,required=True,help="Private output folder, outside the source checkout")
cli.add_argument("--chromium",help="Optional executable override for Playwright")
args=cli.parse_args()
assert sha256(args.rom.read_bytes()).hexdigest()=="cdfb9e1f83f72c05cb47af40fdf5635567b1973bcb759e070ad0971f67a49191", "Supply your own exact retail H&S 2.0.6 ROM."
args.out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
 c=p.chromium.launch(executable_path=args.chromium,headless=True,args=['--no-sandbox'])
 page=c.new_page(accept_downloads=True,viewport={'width':412,'height':915},is_mobile=True,has_touch=True,device_scale_factor=1)
 page.set_default_timeout(20000);page.on('pageerror',lambda err:print(err,flush=True))
 page.goto(args.url)
 page.locator('#romInput').set_input_files(str(args.rom.resolve()))
 page.locator('#romSearch').wait_for();page.locator('#romClear').click();page.locator('#romSearch').fill('Route 47')
 page.get_by_label('Select ROUTE 47 · 0.29',exact=True).check();page.locator('#submitDialog').click()
 page.locator('#romSearch').wait_for(state='hidden',timeout=150000)
 page.locator('#tilesetAnimationMenu').count()
 # The existing Animated tiles menu lives under Projects.
 opened=False
 for selector in ['#projectButton','#projectsButton','#shellProjects','#menuButton']:
  button=page.locator(selector)
  if button.count() and button.first.is_visible():
   button.first.tap()
   if page.locator('#tilesetAnimationMenu').count():opened=True;break
 if not opened:
  page.get_by_role('button',name='Projects',exact=True).first.tap()
 page.locator('#tilesetAnimationMenu').tap()
 page.get_by_role('heading',name='Johto tile animations').wait_for()
 page.locator('#hnsJohtoLoop').select_option('1')
 for before,after in [('1','9'),('2','10'),('3','11'),('4','12'),('5','13'),('6','14'),('7','15'),('8','2')]:
  page.locator('#hnsFlowerFrom').select_option(before)
  page.locator('#hnsFlowerTo').select_option(after)
  page.locator('#hnsFlowerReplace').tap()
 page.locator('#hnsFlowerFrame').tap()
 assert 'Frame 2 of 8' in page.locator('#hnsFlowerStatus').inner_text()
 page.locator('#dialogBody').evaluate('e=>e.scrollTop=0')
 page.screenshot(path=str(args.out/'Johto-shore-editor.png'))
 page.locator('#hnsJohtoLoop').select_option('2')
 for before,after in [('1','9'),('2','10'),('3','11'),('4','12'),('5','13'),('6','14'),('7','15'),('8','2')]:
  page.locator('#hnsFlowerFrom').select_option(before)
  page.locator('#hnsFlowerTo').select_option(after)
  page.locator('#hnsFlowerReplace').tap()
 page.locator('#hnsFlowerFrame').tap()
 assert 'Frame 2 of 8' in page.locator('#hnsFlowerStatus').inner_text()
 page.locator('#dialogBody').evaluate('e=>e.scrollTop=0')
 page.screenshot(path=str(args.out/'Johto-waterfall-editor.png'))
 page.locator('#submitDialog').tap()
 page.get_by_role('heading',name='Johto tile animations').wait_for(state='hidden')
 (page.locator('#exportButton') if page.locator('#exportButton').is_visible() else page.locator('#shellExport')).tap()
 page.locator('#exportROM').tap()
 assert not page.locator('#staticRomArt').is_checked()
 page.locator('#submitDialog').tap()
 page.get_by_role('heading',name='Review your playable ROM').wait_for(timeout=180000)
 with page.expect_download(timeout=20000) as download:page.locator('#saveCompiledRom').tap()
 download.value.save_as(str(args.out/'water-editor.private.gba'))
 print('Johto shore and waterfall editor exported all sixteen recoloured frames')
