import {studioQAContext} from './qa-browser-fixture.mjs';
// Actual editor modules/CSS with authorized stock FireRed and native imported maps.
// Instrumentation exists only in the HTTP test response, never in the APK.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const runtime=process.env.MAP_STUDIO_QA_RUNTIME;
if(!runtime)throw Error('Set MAP_STUDIO_QA_RUNTIME to the installed QA dependencies.');
const require=createRequire(path.resolve(runtime,'package.json')),{chromium}=require('playwright');
const candidateRoot=path.resolve('dist');let root=process.env.PB_UPGRADE_OLD_DIST?path.resolve(process.env.PB_UPGRADE_OLD_DIST):candidateRoot;const screens=path.resolve(process.env.MAP_STUDIO_SCREENSHOTS||'/tmp/pokebacon-release-screens');fs.mkdirSync(screens,{recursive:true});
const hook='\nglobalThis.__releaseQA={project:()=>project,sprites:()=>spriteTools,abilities:()=>abilityTools,events:()=>eventsUI,story:()=>storyTools,presentation:()=>presentationTools,source:()=>sourceTools,projectMenu,workspaceMenu,openWorkspace,persist,brush:()=>brush,map:()=>m(),paintAt,activeLayer:()=>activeLayer,change,undo,redo,modal,esc,exportDialog,attachROM(reader,id){romSession={reader,id};},romBrowser,compileROM(options={}){return buildRom(project,romSession.reader,{sourceId:romSession.id,renderMap:renderForRom,rasterTimeline:renderNativeOpening,wallStyles:world.walls(),...options});}};';
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost'),name=url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1));
 if(name==='__wm_compiled'&&req.method==='POST'&&process.env.PB_WM_PRIVATE_COMPILED){const chunks=[];req.on('data',b=>chunks.push(b));req.on('end',()=>{fs.writeFileSync(process.env.PB_WM_PRIVATE_COMPILED,Buffer.concat(chunks));res.end('ok');});return;}
 if(name==='__wm_native'&&process.env.PB_WM_FIRERED_ROM){res.setHeader('Content-Type','application/octet-stream');return res.end(fs.readFileSync(process.env.PB_WM_FIRERED_ROM));}
 if(name==='assets/private-sprite-library.json'){res.setHeader('Content-Type','application/json');res.end('null');return;}
 if(name==='__fixture.mjs'){res.setHeader('Content-Type','text/javascript');res.end(fs.readFileSync('scripts/synthetic-map-rom.mjs'));return;}
 const file=path.resolve(root,name);if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
 const mime=({'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.png':'image/png','.wasm':'application/wasm'})[path.extname(file)]||'application/octet-stream';
 if(mime==='application/octet-stream'&&req.headers['sec-fetch-dest']==='script')console.log('Unknown script MIME:',name);
 res.setHeader('Content-Type',mime);
 const bytes=fs.readFileSync(file);res.end(name==='app.js'?bytes.toString()+hook:bytes);
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
// The local serverless Chromium needs a single process and bundled SwiftShader.
// Desktop/CI Chrome must use its normal process/GPU configuration instead.
const localBrowser=!process.env.MAP_STUDIO_CHROMIUM;
const browser=await chromium.launch({executablePath:process.env.MAP_STUDIO_CHROMIUM||'/tmp/chromium',headless:true,args:localBrowser?['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--single-process']:['--disable-dev-shm-usage']});
const context=await studioQAContext(browser,{viewport:{width:412,height:915},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'}),page=await context.newPage(),errors=[],pending=new Set();
page.on('request',r=>pending.add(r.url()));page.on('requestfinished',r=>pending.delete(r.url()));page.on('requestfailed',r=>{pending.delete(r.url());errors.push(r.url()+': '+r.failure()?.errorText);});
page.on('pageerror',e=>errors.push(e.message));
page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
page.on('response',r=>{if(r.request().resourceType()==='script'&&!/javascript|json/.test(r.headers()['content-type']||''))console.log('Script response:',r.url(),r.headers()['content-type']);});
// This harness blocks the service worker. Start the real save worker while
// online so its own module graph (separate from the page's) is loaded.
const warmSaveWorker=()=>page.evaluate(async()=>{__releaseQA.change(()=>{});await __releaseQA.persist();});
const leaveHome=async()=>{await page.locator('#home').waitFor({state:'visible'});await page.locator('#closeDialog').click();await page.waitForFunction(()=>!document.querySelector('#dialog').open);};



try{
 await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>globalThis.__releaseQA&&document.querySelector('#loading')?.hidden,{},{timeout:30000});await leaveHome();
 await page.evaluate(async()=>{const bytes=new Uint8Array(await(await fetch('/__wm_native')).arrayBuffer());const{GbaMaps}=await import('/rom.js');const{STOCK_FIRE_RED_SHA}=await import('/verified-frlg.js');const reader=new GbaMaps(bytes);await reader.discover();__releaseQA.attachROM(reader,STOCK_FIRE_RED_SHA);__releaseQA.romBrowser();});
 await page.locator('#romClear').click();
 for(const key of ['3.15','35.1']){await page.locator('#romSearch').fill(key);await page.locator('.rom-map-row').filter({has:page.locator('[data-rom-key="'+key+'"]')}).locator('input[type=checkbox]').check();}
 // The actual original outdoor and interior imported through ROM browser.
 await page.locator('#romEvents').uncheck();await page.locator('#submitDialog').click();await page.waitForFunction(()=>__releaseQA.project().maps.length===2&&__releaseQA.project().maps.every(m=>m.rom),{},{timeout:90000});await page.waitForFunction(()=>!document.querySelector('#dialog').open,{},{timeout:90000});const ids=await page.evaluate(()=>__releaseQA.project().maps.map(m=>[m.rom.key,m.id]));const out=ids.find(r=>r[0]==='3.15')[1],inside=ids.find(r=>r[0]==='35.1')[1];
 await page.evaluate(()=>__releaseQA.projectMenu());await page.locator('#worldMapWorkshopMenu').click();await page.locator('#wmNew').click();await page.locator('#wmPageName').fill('Sevii 4-5');await page.locator('#submitDialog').click();await page.locator('#wmCanvas').waitFor();
 await page.locator('#wmFolders').click();await page.locator('#wmNewFolder').click();await page.locator('#wmFolderName').fill('Four Island parent');await page.locator('[data-wm-child-map="'+out+'"]').check();await page.locator('#submitDialog').click();const parent=await page.evaluate(()=>__releaseQA.project().worldMapStudio.folders[0].id);
 await page.locator('#wmNewFolder').click();await page.locator('#wmFolderName').fill('Interiors');await page.locator('#wmFolderParent').selectOption(parent);await page.locator('[data-wm-child-map="'+inside+'"]').check();await page.locator('#submitDialog').click();await page.locator('#wmFolderBack').click();
 const tap=async(x,y)=>{const el=page.locator('#wmCanvas');await el.scrollIntoViewIfNeeded();const r=await el.boundingBox();await el.tap({position:{x:(x+.5)*r.width/30,y:(y+.5)*r.height/20}});};
 await tap(3,4);await page.locator('#wmMarkerName').fill('Four Island');await page.locator('[data-wm-folder="'+parent+'"]').check();await page.locator('#submitDialog').click();await page.locator('#wmCanvas').waitFor();await page.locator('#wmBindNative').click();await page.locator('#wmNativePage').selectOption('2');await page.locator('#wmNativeQuery').fill('3.15');await page.locator('[data-wm-native-map="3.15"]').check();assert.match(await page.locator('#wmNativeGroup').textContent(),/9 map\(s\), 1 native section/);await page.locator('#wmNativeAcknowledge').check();await page.locator('#submitDialog').click();await page.locator('#wmCanvas').waitFor();
 await page.locator('#wmNativeMove').click();await page.locator('#wmMoveNativeX').fill('8');await page.locator('#wmMoveNativeY').fill('6');await page.locator('#wmMoveNativeReview').click();assert.match(await page.locator('#wmMoveNativeStatus').textContent(),/section 146.*3, 4.*8, 6/);assert.match(await page.locator('#wmMoveNativeGroup').textContent(),/9 actual native maps/);assert.match(await page.locator('#wmMoveNativeGroup').textContent(),/2 imported project maps/);assert.match(await page.locator('#wmMoveNativeGroup').textContent(),/35\.1.*member of Interiors.*inherited from Four Island parent/);assert(await page.locator('#wmMoveNativeStage').isDisabled());
 await page.locator('#wmMoveNativeGroup').scrollIntoViewIfNeeded();await page.screenshot({path:path.join(screens,'r85-mobile-linked-group.png')});await page.locator('#wmMoveNativeBefore').scrollIntoViewIfNeeded();await page.evaluate(()=>{const d=document.querySelector('#dialogBody'),c=document.querySelector('#wmMoveNativeBefore');d.scrollTop+=c.getBoundingClientRect().top-d.getBoundingClientRect().top-16;});await page.screenshot({path:path.join(screens,'r85-mobile-artwork-review.png')});await page.locator('#wmMoveNativeAck').check();assert(await page.locator('#wmMoveNativeStage').isEnabled());await page.locator('#wmMoveNativeStage').click();await page.locator('#wmCanvas').waitFor();
 const saved=await page.evaluate(()=>({studio:__releaseQA.project().worldMapStudio,region:__releaseQA.project().regionMaps}));assert.equal(saved.studio.pages[0].markers[0].x,8);assert.equal(saved.studio.pages[0].markers[0].y,6);assert.equal(Object.values(saved.region)[0].pages[2][10*30+12],0x1001);assert.deepEqual(Object.keys(Object.values(saved.region)[0].locations),[]);
 await page.locator('#wmUndo').click();assert.equal(await page.evaluate(()=>__releaseQA.project().worldMapStudio.pages[0].markers[0].x),3);assert.equal(await page.evaluate(()=>__releaseQA.project().regionMaps),undefined);await page.locator('#wmRedo').click();assert.deepEqual(await page.evaluate(()=>({studio:__releaseQA.project().worldMapStudio,region:__releaseQA.project().regionMaps})),saved);
 if(process.env.PB_WM_PRIVATE_COMPILED){const verification=await page.evaluate(async()=>{const{GbaMaps}=await import('/rom.js');const{readRegionMap}=await import('/region-map.js');const{STOCK_FIRE_RED_SHA}=await import('/verified-frlg.js');const out=await __releaseQA.compileROM();const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',out.bytes)),b=>b.toString(16).padStart(2,'0')).join('');const n=readRegionMap({bytes:out.bytes},hash);const r=new GbaMaps(out.bytes);await r.discover();const res=await fetch('/__wm_compiled',{method:'POST',body:out.bytes});if(!res.ok)throw Error('Private fixture write failed.');return {bounds:n.locations[58],word:n.pages[2][10*30+12],sections:['3.15','35.1'].map(k=>r.byKey(k).section),report:out.reports,hash};});assert.deepEqual(verification.bounds,{id:58,name:'FOUR ISLAND',x:8,y:6,width:1,height:1});assert.equal(verification.word,0x1001);assert.deepEqual(verification.sections,[146,146]);console.log('Actual imported-map mobile ROM compile/readback',JSON.stringify(verification));}
 await warmSaveWorker();await page.reload();await page.waitForFunction(()=>globalThis.__releaseQA&&document.querySelector('#loading')?.hidden,{},{timeout:30000});if(await page.locator('#home').isVisible())await leaveHome();assert.deepEqual(await page.evaluate(()=>({studio:__releaseQA.project().worldMapStudio,region:__releaseQA.project().regionMaps})),saved);assert.deepEqual(errors,[]);console.log('PASS actual mobile 412×915: original Four Island exterior/interior ROM import, nested folder inheritance, linked 9-map section146 relocation review/acknowledgement, stage, undo/redo and cold reopen.');
}finally{await browser.close();await new Promise(r=>server.close(r));}
