from playwright.sync_api import sync_playwright
from pathlib import Path
import json,hashlib,os
p=Path(os.environ['PB_EVENT_OUT'])
r=Path(os.environ['PB_EVENT_ROM']); assert hashlib.sha256(r.read_bytes()).hexdigest()=='2f978f635b9593f6ca26ec42481c53a6b39f6cddd894ad5c062c1419fac58825'
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=os.environ.get('PB_EVENT_CHROMIUM','/tmp/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--single-process','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 c=b.new_context(viewport={'width':412,'height':915},is_mobile=True,has_touch=True,service_workers='block',accept_downloads=True)
 c.route('**/*',lambda route:route.continue_() if route.request.url.startswith('http://127.0.0.1:17913/') else route.abort());t=c.new_page();errors=[];t.on('pageerror',lambda err:errors.append(str(err)));t.set_default_timeout(30000)
 t.goto('http://127.0.0.1:17913');t.locator('#loading').wait_for(state='hidden',timeout=60000)
 t.locator('#romInput').set_input_files(str(r));t.locator('#romSearch').wait_for();t.locator('#romClear').click();t.locator('#romSearch').fill('Pallet Town')
 t.get_by_label('Select PALLET TOWN · 4.1',exact=True).check();t.locator('#submitDialog').click();t.locator('#romSearch').wait_for(state='hidden',timeout=150000)
 def manager():
  if t.locator('#dialog').is_visible(): t.locator('#closeDialog').click()
  t.locator('[data-tool="event"]').click()
  if not t.locator('[data-subtool="eventManager"]').is_visible(): t.locator('[data-tool="event"]').click()
  t.locator('[data-subtool="eventManager"]').click()
 manager();t.locator('#eventJsonImport').click();t.locator('#eventJsonFile').set_input_files(str(Path(__file__).with_name('leafgreen-fixture.json')))
 t.locator('#eventJsonFileStatus').wait_for();t.wait_for_function("document.querySelector('#eventJsonFileStatus')?.textContent.includes('Parcel desk')")
 assert t.locator('#eventJsonX').input_value()=='7' and t.locator('#eventJsonY').input_value()=='6'
 t.locator('#submitDialog').click();t.get_by_role('heading',name='Review event import').wait_for()
 t.screenshot(path=str(p/'browser-event-review.png'));t.locator('#submitDialog').click();t.get_by_role('heading',name='Review event import').wait_for(state='hidden')
 manager();row=t.locator('[data-export-event]');assert row.count()==1
 with t.expect_download() as d: row.click()
 d.value.save_as(str(p/'browser-roundtrip-event.json'));obj=json.loads((p/'browser-roundtrip-event.json').read_text())
 assert obj['event']['runtime']['steps'][0]['type']=='if' and obj['flags'][0]['name']=='Parcel delivered'
 t.screenshot(path=str(p/'browser-event-added.png'))
 t.locator('#closeDialog').click()
 (t.locator('#exportButton') if t.locator('#exportButton').is_visible() else t.locator('#shellExport')).click()
 t.locator('#exportROM').click();t.locator('#submitDialog').click();t.get_by_role('heading',name='Review your playable ROM').wait_for(timeout=180000)
 with t.expect_download(timeout=30000) as dl:t.locator('#saveCompiledRom').click()
 target=p/'browser-event-native.private.gba';dl.value.save_as(str(target))
 assert target.stat().st_size>=r.stat().st_size;assert not errors,errors
 print('PASS actual mobile browser import event JSON → select native ROM map → preview → add → export reusable event JSON → compile native LeafGreen ROM, '+hashlib.sha256(target.read_bytes()).hexdigest())
 b.close()
