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
 await page.evaluate(()=>__releaseQA.projectMenu());await page.locator('#worldMapWorkshopMenu').click();await page.locator('#wmNew').click();await page.locator('#wmPageName').fill('Kanto overlay');await page.locator('#submitDialog').click();await page.locator('#wmCanvas').waitFor();
 if(!process.env.PB_WM_FIRERED_ROM)throw Error('Set the exact authorized FireRed ROM.');
 await page.evaluate(async()=>{const bytes=new Uint8Array(await(await fetch('/__wm_native')).arrayBuffer());const{GbaMaps}=await import('/rom.js');const{STOCK_FIRE_RED_SHA}=await import('/verified-frlg.js');const r=new GbaMaps(bytes);await r.discover();__releaseQA.attachROM(r,STOCK_FIRE_RED_SHA);});
 const tap=async(x,y)=>{const el=page.locator('#wmCanvas');await el.scrollIntoViewIfNeeded();const r=await el.boundingBox();await el.tap({position:{x:(x+.5)*r.width/30,y:(y+.5)*r.height/20}});};
 await tap(4,11);await page.locator('#wmMarkerName').fill('Pallet Town');await page.locator('#submitDialog').click();await page.locator('#wmCanvas').waitFor();
 await page.locator('#wmBindNative').click();await page.locator('#wmNativeQuery').fill('3.0');await page.locator('[data-wm-native-map="3.0"]').check();await page.locator('#wmNativeAcknowledge').check();await page.locator('#submitDialog').click();await page.locator('#wmCanvas').waitFor();
 await tap(4,8);await page.locator('#wmMarkerName').fill('Viridian City');await page.locator('#wmKind').selectOption('city');await page.locator('#submitDialog').click();await page.locator('#wmCanvas').waitFor();
 await page.locator('#wmBindNative').click();await page.locator('#wmNativeQuery').fill('VIRIDIAN CITY');await page.locator('[data-wm-native-map]').first().check();await page.locator('#wmNativeAcknowledge').check();await page.locator('#submitDialog').click();await page.locator('#wmCanvas').waitFor();
 await page.locator('#wmAddLink').click();await page.locator('#wmPath').selectOption('straight');await page.locator('#submitDialog').click();await page.locator('#wmCanvas').waitFor();await page.locator('#wmMode').selectOption('terrain');await page.locator('#wmTerrain').selectOption('forest');await tap(3,9);await tap(3,10);await page.locator('#wmTerrain').selectOption('land');await tap(5,9);await tap(5,10);
 await page.locator('#wmArtNative').click();await page.locator('#wmArtReview').click();await page.locator('#wmArtStage').waitFor();assert(await page.locator('#wmArtStage').isEnabled());assert.match(await page.locator('#wmArtStatus').textContent(),/exact native tile word/);const before=await page.locator('#wmArtBefore').evaluate(c=>c.toDataURL()),after=await page.locator('#wmArtAfter').evaluate(c=>c.toDataURL());assert.notEqual(before,after);
 await page.locator('#wmArtBefore').scrollIntoViewIfNeeded();await page.evaluate(()=>{const d=document.querySelector('#dialogBody'),c=document.querySelector('#wmArtBefore');d.scrollTop+=c.getBoundingClientRect().top-d.getBoundingClientRect().top-30;});await page.screenshot({path:path.join(screens,'r80-native-review-mobile.png')});await page.locator('#wmArtBefore').screenshot({path:path.join(screens,'r80-stock-map-preview.png')});await page.locator('#wmArtAfter').screenshot({path:path.join(screens,'r80-native-overlay-preview.png')});
 await page.locator('#wmArtStage').click();await page.locator('#wmCanvas').waitFor();const saved=await page.evaluate(()=>Object.values(__releaseQA.project().regionMaps)[0]);assert.equal(saved.pages[0].length,600);assert.equal(saved.pages[0][13*30+8],8);assert.deepEqual(saved.locations,{});
 await page.locator('#wmUndo').click();assert.equal(await page.evaluate(()=>__releaseQA.project().regionMaps),undefined);await page.locator('#wmRedo').click();assert.deepEqual(await page.evaluate(()=>Object.values(__releaseQA.project().regionMaps)[0]),saved);
 await warmSaveWorker();await page.reload();await page.waitForFunction(()=>globalThis.__releaseQA&&document.querySelector('#loading')?.hidden,{},{timeout:30000});if(await page.locator('#home').isVisible())await leaveHome();assert.deepEqual(await page.evaluate(()=>Object.values(__releaseQA.project().regionMaps)[0]),saved);
 assert.deepEqual(errors,[]);console.log('PASS actual 412×915 manual Kanto design, actual native marker bindings, strict native tile preview, stage, undo/redo and cold reopen. No ROM or native location table modified by staging.');
}finally{await browser.close();await new Promise(r=>server.close(r));}
