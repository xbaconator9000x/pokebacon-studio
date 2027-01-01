import {studioQAContext} from './qa-browser-fixture.mjs';
// Runs the actual editor modules/CSS with synthetic, non-game fixtures.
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
const hook='\nglobalThis.__releaseQA={project:()=>project,sprites:()=>spriteTools,abilities:()=>abilityTools,events:()=>eventsUI,story:()=>storyTools,presentation:()=>presentationTools,source:()=>sourceTools,projectMenu,workspaceMenu,openWorkspace,persist,brush:()=>brush,map:()=>m(),paintAt,activeLayer:()=>activeLayer,change,undo,redo,modal,esc,exportDialog,attachROM(reader,id){romSession={reader,id};},romBrowser};';
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost'),name=url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1));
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
 await page.evaluate(async()=>{const {newMap}=await import('/model.js');__releaseQA.change(()=>__releaseQA.project().maps.push(newMap('Town interior')));__releaseQA.projectMenu();});await page.locator('#worldMapWorkshopMenu').click();
 await page.locator('#wmNew').click();await page.locator('#wmPageName').fill('Gondara');await page.locator('#submitDialog').click();await page.locator('#wmCanvas').waitFor();await page.locator('#wmBaseTerrain').selectOption('land');
 const tap=async(x,y)=>{const el=page.locator('#wmCanvas');await el.scrollIntoViewIfNeeded();const r=await el.boundingBox();await el.tap({position:{x:(x+.5)*r.width/30,y:(y+.5)*r.height/20}});};
 await tap(3,4);await page.locator('#wmMarkerName').fill('Town');await page.locator('[data-wm-map]').first().check();await page.locator('[data-wm-map]').last().check();await page.locator('#submitDialog').click();await page.locator('#wmCanvas').waitFor();
 await tap(12,10);await page.locator('#wmMarkerName').fill('Cave');await page.locator('#wmKind').selectOption('cave');await page.locator('#submitDialog').click();await page.locator('#wmCanvas').waitFor();
 await page.locator('#wmMode').selectOption('move');const cdp=await context.newCDPSession(page);const canvas=page.locator('#wmCanvas');await canvas.scrollIntoViewIfNeeded();const r=await canvas.boundingBox();const pos=(x,y)=>({x:r.x+(x+.5)*r.width/30,y:r.y+(y+.5)*r.height/20,id:1});await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[pos(12,10)]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[pos(13,10)]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForFunction(()=>__releaseQA.project().worldMapStudio.pages[0].markers[1].x===13,{},{timeout:3000});await page.locator('#wmMarker').selectOption(await page.evaluate(()=>__releaseQA.project().worldMapStudio.pages[0].markers[1].id));await page.locator('#wmEdit').click();await page.locator('#wmY').fill('11');await page.locator('#submitDialog').click();await page.waitForFunction(()=>__releaseQA.project().worldMapStudio.pages[0].markers[1].y===11);await page.locator('#wmAddLink').click();await page.locator('#wmPath').selectOption('curved');await page.locator('#wmDashed').check();await page.locator('#submitDialog').click();await page.locator('#wmCanvas').waitFor();
 await page.locator('#wmMode').selectOption('terrain');await page.locator('#wmTerrain').selectOption('forest');await tap(4,4);await page.waitForFunction(()=>__releaseQA.project().worldMapStudio.pages[0].terrain.length===1);
 await page.locator('#wmUndo').click();assert.equal(await page.evaluate(()=>__releaseQA.project().worldMapStudio.pages[0].terrain.length),0);
 await page.locator('#wmRedo').click();assert.equal(await page.evaluate(()=>__releaseQA.project().worldMapStudio.pages[0].terrain.length),1);
 await page.locator('#wmNew').click();await page.locator('#wmPageName').fill('Islands');await page.locator('#wmStyle').selectOption('diagonal');await page.locator('#submitDialog').click();
 const saved=await page.evaluate(()=>__releaseQA.project().worldMapStudio);assert.equal(saved.pages.length,2);assert.equal(saved.pages[0].markers.length,2);assert.equal(saved.pages[0].markers[0].mapIds.length,2);assert.equal(saved.pages[0].links[0].path,'curved');assert(saved.pages[0].links[0].dashed);assert.equal(saved.pages[1].style,'diagonal');
 await warmSaveWorker();await page.reload();await page.waitForFunction(()=>globalThis.__releaseQA&&document.querySelector('#loading')?.hidden,{},{timeout:30000});if(await page.locator('#home').isVisible())await leaveHome();assert.deepEqual(await page.evaluate(()=>__releaseQA.project().worldMapStudio),saved);
 await page.evaluate(()=>__releaseQA.projectMenu());await page.locator('#worldMapWorkshopMenu').click();await page.locator('#wmPage').selectOption(saved.pages[0].id);await page.locator('#wmMarker').selectOption(saved.pages[0].markers[0].id);await page.locator('#wmCanvas').scrollIntoViewIfNeeded();await page.evaluate(()=>{const d=document.querySelector('#dialogBody'),c=document.querySelector('#wmCanvas');d.scrollTop+=c.getBoundingClientRect().top-d.getBoundingClientRect().top-16;});await page.screenshot({path:path.join(screens,'world-map-marker-assignments.png')});await page.locator('#wmCanvas').screenshot({path:path.join(screens,'world-map-artwork.png')});const download=page.waitForEvent('download');await page.locator('#wmPNG').click();assert.match((await download).suggestedFilename(),/Gondara_world_map.png/);
 if(process.env.PB_WM_FIRERED_ROM){
 await page.evaluate(async()=>{const bytes=new Uint8Array(await(await fetch('/__wm_native')).arrayBuffer());const{STOCK_FIRE_RED_SHA}=await import('/verified-frlg.js');__releaseQA.attachROM({bytes},STOCK_FIRE_RED_SHA);});
 await page.locator('#wmMarker').selectOption(saved.pages[0].markers[0].id);await page.locator('#wmNative').click();await page.locator('#wmNativeId').selectOption('0');await page.locator('#wmNativeName').fill('QA TOWN');await page.locator('#wmNative_x').fill('1');await page.locator('#submitDialog').click();await page.locator('#wmCanvas').waitFor();
 const loc=await page.evaluate(()=>Object.values(__releaseQA.project().regionMaps)[0].locations[0]);assert.equal(loc.name,'QA TOWN');assert.equal(loc.x,1);console.log('PASS actual private FireRed ROM native location staging dialog.');
 }
 assert.deepEqual(errors,[]);console.log('PASS actual 412×915 World Map Workshop: place, assign, drag and keyboard-edit markers, curve link, terrain, undo/redo, two pages, cold reopen and PNG export.');
}finally{await browser.close();await new Promise(r=>server.close(r));}
