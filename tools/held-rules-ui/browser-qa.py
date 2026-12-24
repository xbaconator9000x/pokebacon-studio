"""Actual browser UI module QA with stub option/profile helpers; not native proof."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path(os.environ['PB_UI_OUT']);out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=os.environ.get('PB_EVENT_CHROMIUM','/tmp/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--single-process','--use-gl=angle','--use-angle=swiftshader'])
 p=b.new_page(viewport={'width':412,'height':915},is_mobile=True,has_touch=True);errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto('http://127.0.0.1:17896/tools/held-rules-ui/fixture.html');p.locator('#heldRulesAdd').wait_for()
 def click(q):p.locator(q).click()
 def select(q,v):p.locator(q).select_option(v)
 def pick(key,v):select('[data-held-pick="'+key+'"]',v)
 def fits():assert p.evaluate('document.documentElement.scrollWidth <= innerWidth'),p.evaluate('({w:innerWidth,sw:document.documentElement.scrollWidth})')
 click('#heldRulesAdd');click('#heldRulesReview');assert p.evaluate('window.errorText')=='Complete every rule'
 pick('0:selector','SPECIES_BIDOOF');p.locator('[data-held-search="0:item"]').fill('leaf');pick('0:item','ITEM_LEAF_STONE')
 select('[data-held-slot="0:0"]','both');select('[data-held-type="0:0"]','TYPE_GRASS')
 click('[data-held-effect-add="0"]');select('[data-held-effect="0:1"]','species');pick('0:1:target','portable:olliwat-snag')
 click('[data-held-effect-up="0:1"]');click('[data-held-effect-down="0:0"]')
 click('#heldRulesAdd');select('[data-held-selector="1"]','line');pick('1:selector','SPECIES_BIBAREL');pick('1:item','ITEM_PB_SNAG');select('[data-held-type="1:0"]','TYPE_STEEL')
 click('#heldRulesAdd');select('[data-held-selector="2"]','all');pick('2:item','item:stable-custom');select('[data-held-type="2:0"]','TYPE_WATER')
 click('[data-held-rule-up="2"]');click('[data-held-rule-down="1"]')
 fits();p.screenshot(path=str(out/'held-rules-portrait.png'),full_page=True)
 p.set_viewport_size({'width':915,'height':412});fits();p.locator('#heldRulesReview').scroll_into_view_if_needed();p.screenshot(path=str(out/'held-rules-landscape.png'))
 p.set_viewport_size({'width':412,'height':915});fits();click('#heldRulesReview')
 assert p.locator('#heldRulesConfirm').inner_text()=='Save draft only';assert p.evaluate('window.saved().length')==0
 p.locator('#heldRulesConfirm').scroll_into_view_if_needed();p.screenshot(path=str(out/'held-rules-draft-review.png'))
 click('#heldRulesBack');click('[data-held-rule-remove="2"]');click('#heldRulesReview');assert p.locator('#heldRulesConfirm').inner_text()=='Save custom rules';click('#heldRulesConfirm')
 saved=p.evaluate('window.saved()');assert len(saved)==2 and saved[0]['selector']['kind']=='species' and saved[0]['effects'][1]['ref']=='portable:olliwat-snag' and saved[1]['selector']['kind']=='line'
 p.evaluate('window.reviewFailure=true');click('#heldRulesReview');assert p.locator('#heldRulesConfirm').inner_text()=='Save draft only';click('#heldRulesConfirm')
 assert 'draft only' in p.evaluate('window.statusText')
 p.evaluate('window.nativeSupported=false;window.renderRules()');click('#heldRulesReview');assert 'Draft only' in p.locator('#sourceHeldRules').inner_text()
 assert not errors,errors
 print('PASS held-rule browser UI: 3 selectors, searched item, portable target, ordered type/form effects, add/delete/move, review/cancel, explicit draft save, source refusal and orientation overflow checks')
 b.close()
