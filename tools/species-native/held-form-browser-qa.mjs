import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readSourceZip,sourceText} from '../../dist/source-archive.js';
const fixture=process.env.PB_SPECIES_UI_ZIP,pack=process.env.PB_SPECIES_UI_PACK,out=process.env.PB_HELD_UI_OUTPUT;
if(!fixture||!pack||!out)throw Error('Set private source ZIP, fictional form JSON and output directory.');
const runtime=process.env.MAP_STUDIO_QA_RUNTIME||'/opt/codex/runtimes/codex-primary-runtime/dependencies/node';
const {chromium}=createRequire(path.resolve(runtime,'package.json'))('playwright');
const root=path.resolve('dist'),hook='\nglobalThis.__hnsQA={project:()=>project,persist,openWorkspace};';
const server=http.createServer((req,res)=>{
 const name=new URL(req.url,'http://localhost').pathname==='/'?'index.html':decodeURIComponent(new URL(req.url,'http://localhost').pathname.slice(1));
 if(name==='assets/private-sprite-library.json'){res.setHeader('Content-Type','application/json');res.end('null');return;}
 const f=path.resolve(root,name);if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);res.end();return;}
 res.setHeader('Content-Type',({'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.png':'image/png','.wasm':'application/wasm'})[path.extname(f)]||'application/octet-stream');
 res.end(name==='app.js'?fs.readFileSync(f,'utf8')+hook:fs.readFileSync(f));
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.MAP_STUDIO_CHROMIUM||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-background-networking','--disable-sync','--disable-component-update','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--single-process']});
const ctx=await browser.newContext({viewport:{width:412,height:915},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block',acceptDownloads:true});await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort('blockedbyclient'));const page=await ctx.newPage();page.setDefaultTimeout(120000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
const open=async tab=>{await page.waitForFunction(()=>globalThis.__hnsQA&&document.querySelector('#loading')?.hidden);if(await page.locator('#home').isVisible())await page.locator('#closeDialog').click();await page.evaluate(tab=>__hnsQA.openWorkspace(tab),tab);};
try{
 await page.goto(origin);await open('creatures');
 const fc=page.waitForEvent('filechooser');await page.locator('#creaturePackImport').click();await(await fc).setFiles(pack);await page.locator('#portableApply').click();
 await open('source');await page.locator('#sourceZipInput').setInputFiles(fixture);await page.locator('[data-source-tab=species]').click();
 await page.locator('[data-native-species-key]').first().check();await page.locator('[data-native-species-key]').nth(1).check();await page.locator('#nativeSpeciesHeldItem').selectOption('ITEM_PB_SNAG');await page.locator('#nativeSpeciesFresh').check();await page.locator('#nativeSpeciesReview').click();
 await page.getByText('Review native species allocation').waitFor();let body=await page.locator('#dialogBody').innerText();assert.match(body,/fixture:pbseed.*National Dex #1026/);assert.match(body,/fixture:pbsnag.*National Dex #1026/);assert.match(body,/If fixture:pbseed holds Snag/);assert.match(body,/Remove it to revert/);await page.screenshot({path:out+'/held-review.png'});
 await page.locator('#submitDialog').click();await page.getByText(/Native Pokémon:/).waitFor();await page.evaluate(()=>__hnsQA.persist());await page.reload();await open('source');await page.locator('[data-source-tab=heldForms]').click();
 assert.equal(await page.locator('#customHeldFormItem').inputValue(),'ITEM_PB_SNAG');
 await page.screenshot({path:out+'/held-rule.png'});
 await page.setViewportSize({width:915,height:412});await page.locator('#customHeldFormItem').scrollIntoViewIfNeeded();await page.screenshot({path:out+'/held-landscape.png'});
 await page.setViewportSize({width:412,height:915});await page.locator('#customHeldFormItem').scrollIntoViewIfNeeded();assert.equal(await page.locator('#customHeldFormItem').inputValue(),'ITEM_PB_SNAG');assert.equal(await page.locator('#heldFormSave').isVisible(),true);const fits=await page.locator('#customHeldFormItem').evaluate(e=>e.getBoundingClientRect().left>=0&&e.getBoundingClientRect().right<=innerWidth);assert.equal(fits,true);await page.screenshot({path:out+'/held-portrait-return.png'});
 await page.locator('#customHeldFormItem').selectOption('ITEM_LEFTOVERS');await page.locator('#heldFormSave').click();await page.waitForFunction(()=>__hnsQA.project().sourceEngine.nativeSpecies.heldFormItem==='ITEM_LEFTOVERS');
 await page.locator('#customHeldFormItem').selectOption('ITEM_PB_SNAG');await page.locator('#heldFormSave').click();await page.waitForFunction(()=>__hnsQA.project().sourceEngine.nativeSpecies.heldFormItem==='ITEM_PB_SNAG');
 await page.locator('[data-source-tab=build]').click();const dl=page.waitForEvent('download');await page.locator('#sourceExport').click();const downloaded=await dl;const entries=await readSourceZip(new Uint8Array(fs.readFileSync(await downloaded.path())));const report=JSON.parse(sourceText(entries.get('studio/source-report.json')));assert.equal(report.nativeSpecies.heldForm.item,'ITEM_PB_SNAG');assert.equal(report.nativeSpecies.heldForm.sharedDex,1026);assert.match(sourceText(entries.get('src/pokemon.c')),/FORM_CHANGE_ITEM_HOLD, SPECIES_PB_FIXTURE_PBSNAG, ITEM_PB_SNAG/);assert.ok(entries.has('graphics/items/icons/pb_snag.png'));
 await page.locator('[data-source-tab=rom]').click();assert.match(await page.locator('#sourceContent').innerText(),/external native source build/);assert.equal(await page.locator('#romBuildStart').count(),0);
 assert.deepEqual(errors,[]);console.log('PASS ordinary 412px mobile import custom alternate, choose Snag, review shared dex, save/reopen, landscape and portrait return, change item and revert rule, source ZIP export, guarded in-app compiler.');
}catch(e){console.error('UI failure',await page.locator('#dialogBody').innerText().catch(()=>''),errors);throw e;}finally{await browser.close();await new Promise(r=>server.close(r));}
