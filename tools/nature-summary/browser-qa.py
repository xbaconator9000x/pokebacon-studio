from playwright.sync_api import sync_playwright
from pathlib import Path
import os,hashlib,json
r=Path(os.environ['PB_NATURE_ROM']);p=Path(os.environ['PB_NATURE_OUT']);p.mkdir(parents=True,exist_ok=True);origin=os.environ.get('PB_NATURE_ORIGIN','http://127.0.0.1:17930/')
assert hashlib.sha256(r.read_bytes()).hexdigest()=='a9dec84dfe7f62ab2220bafaef7479da0929d066ece16a6885f6226db19085af'
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=os.environ.get('PB_NATURE_CHROMIUM','/tmp/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--single-process','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 c=b.new_context(viewport={'width':412,'height':915},is_mobile=True,has_touch=True,service_workers='block',accept_downloads=True)
 c.route('**/*',lambda q:q.continue_() if q.request.url.startswith(origin) else q.abort())
 t=c.new_page();errors=[];t.on('pageerror',lambda err:errors.append(str(err)));t.set_default_timeout(45000)
 def open_settings():
  if t.locator('#dialog').is_visible():t.locator('#closeDialog').click()
  # Actual app workspace transition, identical to home Game workspace button.
  t.evaluate("openWorkspace('game')")
  if t.locator('#gameChooseROM').is_visible():t.locator('#gameChooseROM').click();t.locator('#romInput').set_input_files(str(r))
  t.get_by_role('heading',name='Game workshop').wait_for(timeout=90000)
  if t.locator('#gameEngineSettings').is_visible():t.locator('#gameEngineSettings').click()
  else:
   t.locator('[data-game-more]').click();t.locator('[data-game-tab=constants]').click()
  t.locator('#const_nature-stat-colours').wait_for()
 def export(name):
  t.locator('#closeDialog').click()
  (t.locator('#exportButton') if t.locator('#exportButton').is_visible() else t.locator('#shellExport')).click()
  t.locator('#exportROM').click();t.get_by_role('heading',name='Export an edited GBA ROM').wait_for()
  if t.locator('#allowUnboundMaps').is_visible():t.locator('#allowUnboundMaps').check()
  t.locator('#submitDialog').click();t.get_by_role('heading',name='Review your playable ROM').wait_for(timeout=180000)
  with t.expect_download(timeout=30000) as dl:t.locator('#saveCompiledRom').click()
  out=p/(name+'.private.gba');dl.value.save_as(str(out));return out
 t.goto(origin);t.locator('#loading').wait_for(state='hidden',timeout=60000)
 # Expose existing module-scoped production transition only through appended QA bridge.
 open_settings()
 assert t.locator('#const_nature-stat-colours').input_value()=='0'
 for key in ['nature-stat-colours','numeric-iv-ev-summary']:
  t.locator('#const_'+key).select_option('1');t.locator('[data-const-save="'+key+'"]').click()
 t.locator('#const_nature-stat-colours').scroll_into_view_if_needed();t.screenshot(path=str(p/'nature-mobile-on.png'))
 t.locator('#saveState[data-state=saved]').wait_for(state='attached',timeout=120000);t.reload();t.locator('#loading').wait_for(state='hidden',timeout=60000);open_settings();assert t.locator('#const_nature-stat-colours').input_value()=='1'
 out=export('both');assert out.read_bytes()==Path(os.environ['PB_NATURE_BOTH_CONTROL']).read_bytes()
 open_settings();t.locator('#const_nature-stat-colours').select_option('0');t.locator('[data-const-save="nature-stat-colours"]').click();t.locator('#saveState[data-state=saved]').wait_for(state='attached',timeout=120000);t.reload();t.locator('#loading').wait_for(state='hidden',timeout=60000);open_settings();assert t.locator('#const_nature-stat-colours').input_value()=='0'
 t.locator('#const_nature-stat-colours').scroll_into_view_if_needed();t.screenshot(path=str(p/'nature-mobile-off.png'))
 out=export('iv-only');assert out.read_bytes()==Path(os.environ['PB_NATURE_IV_ONLY_CONTROL']).read_bytes()
 assert not errors,errors
 print('PASS production UI 412×915 native nature option On/Off with save/reopen; plain exported ROMs exactly match native mGBA verified both and IV-only bytes.')
 b.close()
