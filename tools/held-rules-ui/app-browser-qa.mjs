// Real app UI and integrated source adapter, using private code-only source
// profile fixture (not a complete game build). No user ROM or save required.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readSourceZip,sourceText} from '../../dist/source-archive.js';
const fixture=process.env.PB_HELD_PROFILE_ZIP,out=process.env.PB_HELD_UI_OUTPUT;
if(!fixture||!out)throw Error('Set private code-only source ZIP and output directory.');
const runtime=process.env.MAP_STUDIO_QA_RUNTIME||'/tmp/pb-feedback-root/browser-runtime';
const {chromium}=createRequire(path.resolve(runtime,'package.json'))('playwright');
const root=path.resolve('dist'),hook='\nglobalThis.__heldQA={project:()=>project,persist,openWorkspace};';
const server=http.createServer((req,res)=>{
 const name=new URL(req.url,'http://localhost').pathname==='/'?'index.html':decodeURIComponent(new URL(req.url,'http://localhost').pathname.slice(1));
 if(name==='assets/private-sprite-library.json'){res.setHeader('Content-Type','application/json');res.end('null');return;}
 const f=path.resolve(root,name);if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);res.end();return;}
 res.setHeader('Content-Type',({'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.png':'image/png'})[path.extname(f)]||'application/octet-stream');
 res.end(name==='app.js'?fs.readFileSync(f,'utf8')+hook:fs.readFileSync(f));
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.MAP_STUDIO_CHROMIUM||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-background-networking','--disable-sync','--disable-component-update','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--single-process']});
const ctx=await browser.newContext({viewport:{width:412,height:915},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block',acceptDownloads:true});await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort('blockedbyclient'));
const page=await ctx.newPage();page.setDefaultTimeout(30000);const errors=[];page.on('pageerror',e=>errors.push(e.message));fs.mkdirSync(out,{recursive:true});
const open=async tab=>{await page.waitForFunction(()=>globalThis.__heldQA&&document.querySelector('#loading')?.hidden);if(await page.locator('#home').isVisible())await page.locator('#closeDialog').click();await page.evaluate(tab=>__heldQA.openWorkspace(tab),tab);};
const select=async(q,value)=>page.locator(q).selectOption(value);
const click=async(q)=>page.locator(q).click();
const pick=async(k,q,v)=>{await page.locator('[data-held-search="'+k+'"]').fill(q);await select('[data-held-pick="'+k+'"]',v);};
const fits=async(q)=>{await page.locator(q).scrollIntoViewIfNeeded();assert.equal(await page.locator(q).evaluate(e=>e.getBoundingClientRect().left>=0&&e.getBoundingClientRect().right<=innerWidth),true);};
try{
 await page.goto(origin);await open('source');await page.locator('#sourceZipInput').setInputFiles(fixture);
 await click('[data-source-tab=heldForms]');await page.locator('#heldRulesAdd').waitFor();assert.match(await page.locator('#sourceHeldRules').innerText(),/matches a reviewed native adapter/);
 // Rule 1: Bidoof + Leaf Stone becomes Grass type (both slots). Rule 2:
 // Bidoof evolutionary line + a different native item becomes Steel type.
 await click('#heldRulesAdd');await pick('0:selector','Bidoof','SPECIES_BIDOOF');await pick('0:item','Leaf Stone','ITEM_LEAF_STONE');await select('[data-held-slot="0:0"]','both');await select('[data-held-type="0:0"]','TYPE_GRASS');
 await click('#heldRulesAdd');await select('[data-held-selector="1"]','line');await pick('1:selector','Bibarel','SPECIES_BIBAREL');await pick('1:item','Leftovers','ITEM_LEFTOVERS');await select('[data-held-type="1:0"]','TYPE_STEEL');
 await click('#heldRulesAdd');await select('[data-held-selector="2"]','all');await pick('2:item','Oran Berry','ITEM_ORAN_BERRY');await select('[data-held-type="2:0"]','TYPE_WATER');
 await click('[data-held-effect-add="2"]');await select('[data-held-slot="2:1"]','secondary');await select('[data-held-type="2:1"]','TYPE_ICE');await click('[data-held-effect-up="2:1"]');
 await fits('#heldRulesReview');await page.screenshot({path:out+'/app-held-rules-portrait.png'});
 await page.setViewportSize({width:915,height:412});await fits('#heldRulesReview');await page.screenshot({path:out+'/app-held-rules-landscape.png'});
 await page.setViewportSize({width:412,height:915});await fits('#heldRulesReview');await click('#heldRulesReview');
 assert.equal(await page.locator('#heldRulesConfirm').innerText(),'Save custom rules',await page.locator('#sourceHeldRules').innerText());
 await page.screenshot({path:out+'/app-held-rules-review-top.png'});await fits('#heldRulesConfirm');await page.screenshot({path:out+'/app-held-rules-review.png'});await click('#heldRulesConfirm');
 await page.waitForFunction(()=>__heldQA.project().sourceEngine.heldRules.length===3);await page.evaluate(()=>__heldQA.persist());await page.reload();await open('source');await click('[data-source-tab=heldForms]');
 assert.equal(await page.locator('[data-held-pick="0:selector"]').inputValue(),'SPECIES_BIDOOF');assert.equal(await page.locator('[data-held-type="2:0"]').inputValue(),'TYPE_ICE');
 await click('[data-source-tab=build]');const dl=page.waitForEvent('download');await click('#sourceExport');const result=await dl;const entries=await readSourceZip(new Uint8Array(fs.readFileSync(await result.path())));
 assert.match(sourceText(entries.get('src/pokemon.c')),/PbHeldRuleFor/);
 assert.match(sourceText(entries.get('src/pokemon.c')),/SPECIES_BIDOOF, ITEM_LEAF_STONE, TYPE_GRASS, TYPE_GRASS/);
 const report=JSON.parse(sourceText(entries.get('studio/source-report.json')));assert.equal(report.heldRules.rules.length,3);
 await click('[data-source-tab=rom]');assert.match(await page.locator('#sourceContent').innerText(),/external source build/);assert.equal(await page.locator('#romBuildStart').count(),0);
 // A line-wide form substitution must retain a visible draft and block export.
 await click('[data-source-tab=heldForms]');await click('[data-held-effect-add="1"]');await select('[data-held-effect="1:1"]','species');await pick('1:1:target','Bibarel','SPECIES_BIBAREL');await click('#heldRulesReview');assert.equal(await page.locator('#heldRulesConfirm').innerText(),'Save draft only');await click('#heldRulesConfirm');
 await click('[data-source-tab=build]');assert.equal(await page.locator('#sourceExport').isDisabled(),true);
 assert.deepEqual(errors,[]);console.log('PASS actual app mobile source import, 3 held rules, ordered effects, phone rotate, source review/save/reopen, export exact source C+report, external build guard and draft-only refusal.');
}catch(e){console.error('UI failure',await page.locator('#dialogBody').innerText().catch(()=>''),errors);throw e;}finally{await browser.close();await new Promise(r=>server.close(r));}
