import {studioQAContext} from './qa-browser-fixture.mjs';
// Runs actual mobile editor with user-authorized stock FireRed fixture.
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
const hook='\nglobalThis.__releaseQA={project:()=>project,sprites:()=>spriteTools,abilities:()=>abilityTools,events:()=>eventsUI,story:()=>storyTools,presentation:()=>presentationTools,source:()=>sourceTools,projectMenu,workspaceMenu,openWorkspace,persist,brush:()=>brush,map:()=>m(),paintAt,activeLayer:()=>activeLayer,change,undo,redo,modal,esc,exportDialog,attachROM(reader,id){romSession={reader,id};},romBrowser,compileROM(options={}){return buildRom(project,romSession.reader,{sourceId:romSession.id,renderMap:renderForRom,allowUnboundMaps:true,...options});}};';
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost'),name=url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1));
 if(name==='__wm_native'&&process.env.PB_WM_EMERALD_ROM){res.setHeader('Content-Type','application/octet-stream');return res.end(fs.readFileSync(process.env.PB_WM_EMERALD_ROM));}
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




try {
 await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>globalThis.__releaseQA&&document.querySelector('#loading')?.hidden,{},{timeout:30000});await leaveHome();
 await page.evaluate(async()=>{const bytes=new Uint8Array(await(await fetch('/__wm_native')).arrayBuffer());const{GbaMaps}=await import('/rom.js');const{STOCK_EMERALD_REGION_SHA:STOCK_FIRE_RED_SHA}=await import('/region-custom-tiles.js');const{readRegionMap}=await import('/region-map.js');const{regionTilePalette}=await import('/region-custom-tiles.js');const{makeTileWorkshopGroup}=await import('/tile-workshop.js');const{studioData}=await import('/sprite-workbench.js');const r=new GbaMaps(bytes);await r.discover();__releaseQA.attachROM(r,STOCK_FIRE_RED_SHA);const native=readRegionMap(r,STOCK_FIRE_RED_SHA),palette=regionTilePalette(native,0).slice(112,128).map(c=>'#'+c.map(n=>n.toString(16).padStart(2,'0')).join('')),g=makeTileWorkshopGroup(__releaseQA.project(),{name:'Diagonal source tile',kind:'tile',width:8,height:8,frames:1,palette});g.views.tile.frames[0]=Array.from({length:64},(_,i)=>i%8===7-Math.floor(i/8)?8:0);__releaseQA.change(()=>studioData(__releaseQA.project()).groups.push(g));});
 await page.evaluate(()=>__releaseQA.projectMenu());await page.locator('#worldMapWorkshopMenu').click();await page.locator('#wmNew').click();await page.locator('#wmPageName').fill('Hoenn original art');await page.locator('#submitDialog').click();await page.locator('#wmCanvas').waitFor();await page.locator('#wmCustomArt').click();
 await page.locator('#wmCustomName').fill('Gold diagonal');await page.locator('[data-wm-custom-ink="132"]').click();await page.locator('#wmCustomDiagDown').click();const cv=page.locator('#wmCustomPixel');await cv.scrollIntoViewIfNeeded();const box=await cv.boundingBox();await cv.tap({position:{x:box.width*3.5/8,y:box.height*3.5/8}});await page.locator('#wmCustomArtConfirm').check();await page.locator('#wmCustomSave').click();assert.match(await page.locator('#wmCustomStatus').textContent(),/Saved native custom tile 233/);
 await page.locator('#wmCustomX').fill('13');await page.locator('#wmCustomY').fill('4');await page.locator('#wmCustomReview').click();assert(await page.locator('#wmCustomStage').isEnabled());await page.locator('#wmCustomAfter').scrollIntoViewIfNeeded();await page.screenshot({path:path.join(screens,'r90-mobile-hoenn-placement.png')});await page.locator('#wmCustomStage').click();
 await page.locator('#wmCustomNew').click();await page.locator('#wmCustomName').fill('Imported reverse diagonal');await page.locator('#wmCustomGroup').selectOption({index:1});await page.locator('#wmCustomImportGroup').click();assert.match(await page.locator('#wmCustomArtInfo').textContent(),/56 transparent pixels filled/);await page.locator('#wmCustomPixel').scrollIntoViewIfNeeded();await page.screenshot({path:path.join(screens,'r90-mobile-affine-import.png')});await page.locator('#wmCustomArtConfirm').check();await page.locator('#wmCustomSave').click();await page.locator('#wmCustomX').fill('21');await page.locator('#wmCustomY').fill('5');await page.locator('#wmCustomReview').click();assert(await page.locator('#wmCustomStage').isEnabled());await page.locator('#wmCustomStage').click();
 await page.locator('#wmCustomBack').click();await page.locator('#wmNativeEditor').click();assert.equal(await page.locator('#regionTile').getAttribute('max'),'234');await page.locator('#regionTile').fill('233');const map=page.locator('#regionCanvas');await map.scrollIntoViewIfNeeded();const r=await map.boundingBox();await map.tap({position:{x:r.width*22.5/32,y:r.height*5.5/32}});await page.locator('#regionSave').click();await page.locator('#closeDialog').click();
 let state=await page.evaluate(()=>__releaseQA.project().regionMaps);const e=Object.values(state)[0];assert.equal(e.customTiles.length,2);assert.equal(e.pages[0][4*32+13],233);assert.equal(e.pages[0][5*32+21],234);assert.equal(e.pages[0][5*32+22],233);assert.deepEqual(e.locations,{});
 const result=await page.evaluate(async()=>{const{readRegionMap}=await import('/region-map.js');const{GbaMaps}=await import('/rom.js');const out=await __releaseQA.compileROM();const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',out.bytes)),b=>b.toString(16).padStart(2,'0')).join('');const r=new GbaMaps(out.bytes);await r.discover();const n=readRegionMap(r,hash);return{count:n.tiles.length/64,words:[n.pages[0][4*32+13],n.pages[0][5*32+21],n.pages[0][5*32+22]],hash};});assert.equal(result.count,235);assert.deepEqual(result.words,[233,234,233]);console.log('Actual mobile Emerald affine tile compile',JSON.stringify(result));
 await warmSaveWorker();await page.reload();await page.waitForFunction(()=>globalThis.__releaseQA&&document.querySelector('#loading')?.hidden,{},{timeout:30000});if(await page.locator('#home').isVisible())await leaveHome();assert.deepEqual(await page.evaluate(()=>__releaseQA.project().regionMaps),state);assert.deepEqual(errors,[]);console.log('PASS actual 412×915 Emerald affine custom tile bank: native absolute palette, editable diagonal, Tile Workshop frame import, direct editor reuse, compile/readback and cold reopen.');
}finally{await browser.close();await new Promise(r=>server.close(r));}
