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
 const ids=await page.evaluate(async()=>{const {newMap}=await import('/model.js');const a=newMap('Town interior'),b=newMap('Independent exit');__releaseQA.change(()=>__releaseQA.project().maps.push(a,b));return __releaseQA.project().maps.map(m=>m.id);});
 await page.evaluate(()=>__releaseQA.projectMenu());await page.locator('#worldMapWorkshopMenu').click();await page.locator('#wmNew').click();await page.locator('#wmPageName').fill('Kanto');await page.locator('#submitDialog').click();await page.locator('#wmCanvas').waitFor();
 await page.locator('#wmFolders').click();await page.locator('#wmNewFolder').click();await page.locator('#wmFolderName').fill('Town parent');await page.locator('[data-wm-child-map="'+ids[0]+'"]').check();await page.locator('#submitDialog').click();
 const parent=await page.evaluate(()=>__releaseQA.project().worldMapStudio.folders[0].id);
 await page.locator('#wmNewFolder').click();await page.locator('#wmFolderName').fill('Town interiors');await page.locator('#wmFolderParent').selectOption(parent);await page.locator('[data-wm-child-map="'+ids[1]+'"]').check();await page.locator('[data-wm-child-map="'+ids[2]+'"]').check();await page.locator('#submitDialog').click();await page.locator('#wmFolderBack').click();
 await page.locator('#wmBaseTerrain').selectOption('land');
 const tap=async(x,y)=>{const el=page.locator('#wmCanvas');await el.scrollIntoViewIfNeeded();const r=await el.boundingBox();await el.tap({position:{x:(x+.5)*r.width/30,y:(y+.5)*r.height/20}});};
 await tap(3,4);await page.locator('#wmMarkerName').fill('Pallet geography');await page.locator('[data-wm-folder="'+parent+'"]').check();await page.locator('#submitDialog').click();await page.locator('#wmCanvas').waitFor();
 const first=await page.evaluate(()=>__releaseQA.project().worldMapStudio.pages[0].markers[0].id);
 assert.equal(await page.evaluate(async()=>{const{effectiveMarkerMaps}=await import('/world-map-geography.js');return effectiveMarkerMaps(__releaseQA.project().worldMapStudio, __releaseQA.project().worldMapStudio.pages[0].markers[0].id,__releaseQA.project().maps).length;}),3);
 await tap(8,6);await page.locator('#wmMarkerName').fill('Override');await page.locator('[data-wm-map="'+ids[2]+'"]').check();await page.locator('#submitDialog').click();await page.locator('#wmCanvas').waitFor();
 assert.equal(await page.evaluate(async id=>{const{effectiveWorldGeography}=await import('/world-map-geography.js');return effectiveWorldGeography(__releaseQA.project().worldMapStudio,id).marker.name;},ids[2]),'Override');
 await page.locator('#wmAssetBank').click();await page.locator('#wmGenericAsset').selectOption('Town marker');await page.locator('#wmUseGeneric').click();await page.locator('#wmBankSave').click();await page.locator('#wmBankBack').click();
 await page.locator('#wmMarker').selectOption(first);await page.locator('#wmEdit').click();const artId=await page.evaluate(()=>__releaseQA.project().assets.find(a=>a.name==='Town marker').id);await page.locator('#wmMarkerAsset').selectOption(artId);await page.locator('#submitDialog').click();await page.locator('#wmCanvas').waitFor();
 if(!process.env.PB_WM_FIRERED_ROM)throw Error('Exact authorized FireRed is required for R77 mobile native binding test.');
 await page.evaluate(async()=>{const bytes=new Uint8Array(await(await fetch('/__wm_native')).arrayBuffer());const{GbaMaps}=await import('/rom.js');const{STOCK_FIRE_RED_SHA}=await import('/verified-frlg.js');const reader=new GbaMaps(bytes);await reader.discover();__releaseQA.attachROM(reader,STOCK_FIRE_RED_SHA);});
 await page.locator('#wmMarker').selectOption(first);await page.locator('#wmBindNative').click();await page.locator('#wmNativeQuery').fill('3.0');await page.locator('[data-wm-native-map="3.0"]').check();assert.match(await page.locator('#wmNativeGroup').textContent(),/5 map\(s\), 1 native section/);await page.locator('#wmNativeAcknowledge').check();await page.locator('#submitDialog').click();await page.locator('#wmCanvas').waitFor();
 let group=await page.evaluate(()=>__releaseQA.project().worldMapStudio.pages[0].markers[0].nativeBinding);assert.equal(group.maps.length,5);assert(group.maps.some(m=>m.key==='4.0'&&m.section===88));
 await page.locator('#wmAssetBank').click();await page.locator('[data-wm-sample="0"]').click();await page.locator('#wmBankSave').click();await page.locator('[data-wm-sample="0"]').scrollIntoViewIfNeeded();await page.screenshot({path:path.join(screens,'r77-curated-native-assets.png')});await page.locator('#wmBankSprite').selectOption('0');await page.locator('#wmBankFrame').selectOption('1');await page.locator('#wmPreviewSprite').click();await page.locator('#wmBankSave').click();await page.locator('#wmBankPreview').scrollIntoViewIfNeeded();await page.screenshot({path:path.join(screens,'r77-native-cursor-preview.png')});
 await page.locator('#wmBankSprite').selectOption('1');await page.locator('#wmBankFrame').selectOption('0');await page.locator('#wmPreviewSprite').click();await page.locator('#wmBankSave').click();await page.locator('#wmBankPreview').scrollIntoViewIfNeeded();await page.screenshot({path:path.join(screens,'r77-native-player-preview.png')});
 await page.locator('#wmBankBack').click();const assets=await page.evaluate(()=>__releaseQA.project().assets.filter(a=>a.name.startsWith('Private')).map(a=>[a.name,a.id]));await page.locator('#wmCursorAsset').selectOption(assets.find(a=>a[0].includes('cursor'))[1]);await page.locator('#wmPlayerAsset').selectOption(assets.find(a=>a[0].includes('Red'))[1]);await page.locator('#wmPreviewPlayer').check();
 await page.locator('#wmMarker').selectOption(first);await page.locator('#wmCanvas').scrollIntoViewIfNeeded();await page.evaluate(()=>{const d=document.querySelector('#dialogBody'),c=document.querySelector('#wmCanvas');d.scrollTop+=c.getBoundingClientRect().top-d.getBoundingClientRect().top-16;});await page.screenshot({path:path.join(screens,'r77-bound-geography.png')});
 const saved=await page.evaluate(()=>__releaseQA.project().worldMapStudio);await warmSaveWorker();await page.reload();await page.waitForFunction(()=>globalThis.__releaseQA&&document.querySelector('#loading')?.hidden,{},{timeout:30000});if(await page.locator('#home').isVisible())await leaveHome();assert.deepEqual(await page.evaluate(()=>__releaseQA.project().worldMapStudio),saved);
 assert.deepEqual(errors,[]);console.log('PASS actual 412×915 R77: nested map folders + direct override, original artwork, exact private FireRed native section grouping, private source curated marker, cursor/player extraction and design selection, cold reopen.');
}finally{await browser.close();await new Promise(r=>server.close(r));}
