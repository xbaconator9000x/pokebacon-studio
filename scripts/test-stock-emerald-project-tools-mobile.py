#!/usr/bin/env python3
"""Mobile UI acceptance on user's exact stock Emerald ROM. All ROM I/O stays private."""
from playwright.sync_api import sync_playwright
import argparse, hashlib
from pathlib import Path
from struct import unpack_from
parser=argparse.ArgumentParser()
parser.add_argument("rom",type=Path); parser.add_argument("--url",default="http://127.0.0.1:17892")
parser.add_argument("--out",type=Path,required=True); parser.add_argument("--chromium",default="/tmp/chromium")
args=parser.parse_args();data=args.rom.read_bytes()
hash="a9dec84dfe7f62ab2220bafaef7479da0929d066ece16a6885f6226db19085af"
assert hashlib.sha256(data).hexdigest()==hash;args.out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=args.chromium,headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--single-process','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 c=b.new_context(viewport={'width':412,'height':915},is_mobile=True,has_touch=True,service_workers='block',accept_downloads=True)
 page=c.new_page();page.set_default_timeout(30000);errors=[]
 page.on('pageerror',lambda e: errors.append(str(e)))
 page.goto(args.url);page.locator('#loading').wait_for(state='hidden',timeout=60000)
 page.locator('#romInput').set_input_files(str(args.rom.resolve()))
 page.locator('#romSearch').wait_for();page.locator('#romClear').click();page.locator('#romSearch').fill('Littleroot Town')
 page.get_by_label('Select LITTLEROOT TOWN · 0.9',exact=True).check()
 page.locator('#submitDialog').click();page.locator('#romSearch').wait_for(state='hidden',timeout=150000)
 def tool(id):
  page.locator('#menuButton').click();page.locator('#'+id).click()
 tool('engineTextMenu');page.get_by_role('heading',name='Native menu text').wait_for()
 assert page.locator('[data-engine-text]').count()==20
 page.locator('[data-engine-text="0:2"]').click();page.locator('#engineTextValue').fill('PACK')
 page.locator('#submitDialog').click();page.get_by_role('heading',name='Native menu text').wait_for()
 assert 'PACK' in page.locator('[data-engine-text="0:2"]').inner_text()
 page.screenshot(path=str(args.out/'emerald-menu.png'));page.locator('#closeDialog').click()
 tool('gameRulesMenu');page.get_by_role('heading',name='Global game rules').wait_for()
 for i,n in enumerate([20,40,60,80]):page.locator('#obeyLevel'+str(i)).fill(str(n))
 page.screenshot(path=str(args.out/'emerald-rules.png'));page.locator('#submitDialog').click()
 page.get_by_role('heading',name='Global game rules').wait_for(state='hidden')
 tool('tilesetAnimationMenu');page.get_by_role('heading',name='Hoenn tile animations').wait_for()
 assert page.locator('#hnsJohtoLoop option').count()==5
 page.locator('#hnsFlowerFrom').select_option('11');page.locator('#hnsFlowerTo').select_option('10');page.locator('#hnsFlowerReplace').click()
 page.locator('#hnsFlowerFrame').click();assert 'Frame 2 of 4' in page.locator('#hnsFlowerStatus').inner_text()
 page.screenshot(path=str(args.out/'emerald-tiles.png'));page.locator('#submitDialog').click()
 page.get_by_role('heading',name='Hoenn tile animations').wait_for(state='hidden')
 tool('gameRulesMenu');assert [page.locator('#obeyLevel'+str(i)).input_value() for i in range(4)]==['20','40','60','80'];page.locator('#closeDialog').click()
 tool('engineTextMenu');assert 'PACK' in page.locator('[data-engine-text="0:2"]').inner_text();page.locator('#closeDialog').click()
 (page.locator('#exportButton') if page.locator('#exportButton').is_visible() else page.locator('#shellExport')).click()
 page.locator('#exportROM').click();assert not page.locator('#staticRomArt').is_checked()
 page.locator('#submitDialog').click();page.get_by_role('heading',name='Review your playable ROM').wait_for(timeout=180000)
 with page.expect_download(timeout=30000) as dl:page.locator('#saveCompiledRom').click()
 target=args.out/'emerald-project-tools.private.gba';dl.value.save_as(str(target));out=target.read_bytes()
 assert [out[i] for i in [0x45d4a,0x45d58,0x45d66,0x45d74]]==[20,40,60,80]
 ptr=lambda r,a:unpack_from('<I',r,a)[0]-0x08000000
 pack=ptr(out,0x510550);assert out[pack:pack+5]==bytes([0xca,0xbb,0xbd,0xc5,0xff])
 assert ptr(out,0x5105a0)==ptr(data,0x5105a0)
 for i in range(4):
  orig=data[ptr(data,0x510764+i*4):ptr(data,0x510764+i*4)+128]
  expected=bytes(((10 if n&15==11 else n&15)|((10 if n>>4==11 else n>>4)<<4)) for n in orig)
  actual=out[ptr(out,0x510764+i*4):ptr(out,0x510764+i*4)+128]
  assert actual==expected
 assert not errors,errors
 assert hashlib.sha256(args.rom.read_bytes()).hexdigest()==hash
 print('PASS actual mobile import/edit/save/reopen/export: 20 labels, four obedience thresholds, five native loop choices, exact flower recolour')
 b.close()
