import {studioQAPage} from './qa-browser-fixture.mjs';
import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import http from 'node:http';import {createRequire} from 'node:module';import {readSourceZip} from '../dist/source-archive.js';import {sourceArtworkFixture} from './synthetic-source-metatile-banks.mjs';
const files=new Map([...sourceArtworkFixture()].map(([p,b])=>[p,Buffer.from(b)])),runtime=process.env.MAP_STUDIO_QA_RUNTIME;const {chromium}=createRequire(path.resolve(runtime,'package.json'))('playwright');
// Reviewed synthetic native walking attribute envelope; no private game data.
const enc=v=>Buffer.from(v),append=(p,v)=>files.set(p,Buffer.concat([files.get(p),enc(v)]));
append('include/global.fieldmap.h','\n#define METATILE_ATTR_BEHAVIOR_MASK_FRLG 0x1ff\n#define METATILE_ATTR_LAYER_MASK_FRLG 0x60000000\n#define METATILE_ATTR_BEHAVIOR_MASK 0xff\n#define METATILE_ATTR_LAYER_MASK 0xf000\n');
append('src/fieldmap.c','\nstatic const u32 attrs[] = { [METATILE_ATTRIBUTE_ENCOUNTER_TYPE] = 0x07000000 };\nu32 GetAttributeByMetatileIdAndMapLayout(u16 metatile,u8 attributeType,u8 layoutVersion){if (layoutVersion == LAYOUT_VERSION_FRLG) return GetAttributeByMetatileIdAndMapLayoutFrlg(metatile,attributeType);return 0;}\n');
files.set('include/constants/metatile_behaviors_frlg.h',enc('#define MB_FRLG_NORMAL 0\n#define MB_FRLG_TALL_GRASS 2\n'));
const sourceAttrs=files.get('data/tilesets/primary/synthetic/metatile_attributes.bin');sourceAttrs.writeUInt32LE(0x01000202,13*4);sourceAttrs.writeUInt32LE(0x01000002,15*4);
const root=path.resolve('dist');
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost'),name=url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1));
 if(name==='fixture.json'){res.setHeader('Content-Type','application/json');return res.end(JSON.stringify([...files].map(([k,v])=>[k,v.toString('base64')])));}
 if(name==='assets/private-sprite-library.json'){res.setHeader('Content-Type','application/json');return res.end('null');}
 const file=path.resolve(root,name);
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end();}
 res.setHeader('Content-Type',({'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.png':'image/png','.wasm':'application/wasm'})[path.extname(file)]||'application/octet-stream');
 const bytes=fs.readFileSync(file);res.end(name==='app.js'?bytes.toString()+'\nglobalThis.__warpQA={source:()=>sourceTools,project:()=>project,persist,undo,redo};':bytes);
});
const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'pb-warp-'));
let browser;
try{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 browser=await chromium.launch({executablePath:process.env.MAP_STUDIO_CHROMIUM||'/usr/bin/chromium',headless:true,args:[...(process.env.MAP_STUDIO_SINGLE_PROCESS==='1'||process.env.MAP_STUDIO_CHROMIUM==='/tmp/chromium'?['--single-process']:[]),'--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await studioQAPage(browser,{viewport:{width:412,height:915},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'});
 page.on('pageerror',e=>console.error(e));
 page.on("requestfailed",r=>console.log("request failed",r.url(),r.failure()));page.on("console",m=>{if(m.type()==="error")console.log(m.text());});
 console.log("Browser launched.");
 await page.goto('http://127.0.0.1:'+server.address().port);
 try{await page.waitForFunction(()=>globalThis.__warpQA&&document.querySelector('#loading')?.hidden,{},{timeout:18000});}catch(e){console.log((await page.locator("body").innerText()).slice(0,1200));throw e;}
 await page.locator('#closeDialog').click();
 await page.evaluate(async()=>{
   const entries=await (await fetch('/fixture.json')).json();
   await __warpQA.source().attach(new Map(entries.map(([p,b])=>[p,Uint8Array.from(atob(b),c=>c.charCodeAt(0))])),'Synthetic assigned metatile banks');
   await __warpQA.source().open('maps');
 });

 await page.locator('#sourceMapPick').selectOption('EarlyTown');
 assert.match(await page.locator('#sourceMetatileAvailability').innerText(),/secondary starts at 640/);
 await page.locator('#sourceMapArtwork').click();await page.waitForFunction(()=>document.querySelector('#sourceMapArtworkStatus')?.textContent.startsWith('Source graphics'));
 await page.locator('#sourceMapTile').selectOption('13');assert(await page.locator('#sourceChosenMetatile').isVisible());assert.deepEqual(await page.locator('#sourceChosenMetatile').evaluate(c=>[...c.getContext('2d').getImageData(8,8,1,1).data]),[0,255,0,255]);
 assert.match(await page.locator('#sourceMapTile option:checked').innerText(),/unused/);
 await page.locator('#sourceMapCellApply').click();assert.deepEqual(await page.locator('#sourceMapGrid').evaluate(c=>[...c.getContext('2d').getImageData(12,12,1,1).data]),[0,255,0,255]);
 await page.locator('#sourceMapGrid').click({position:{x:36,y:12}});assert.equal(await page.locator('#sourceMapX').inputValue(),'1');
 await page.locator('#sourceMapTile').selectOption('642');await page.locator('#sourceMapCellApply').click();
 fs.mkdirSync(process.env.MAP_STUDIO_SCREENSHOTS||scratch,{recursive:true});await page.screenshot({path:path.join(process.env.MAP_STUDIO_SCREENSHOTS||scratch,'source-mixed-metatile-art-mobile.png')});
 await page.locator('#sourceMapQueue').click();
 const cells=()=>page.evaluate(()=>__warpQA.project().sourceEngine.mapEdits?.[0]?.cells??[]);
 assert.deepEqual(await cells(),[{at:0,before:0x3001,after:0x300d},{at:1,before:0x3002,after:0x3282}]);
 await page.evaluate(()=>__warpQA.undo());assert.deepEqual(await cells(),[]);
 await page.evaluate(()=>__warpQA.redo());assert.equal((await cells()).length,2);
 await page.evaluate(()=>__warpQA.persist());await page.reload();await page.waitForFunction(()=>globalThis.__warpQA&&document.querySelector('#loading')?.hidden,{},{timeout:18000});
 assert.equal((await cells()).length,2);
 await page.evaluate(()=>__warpQA.source().open('maps'));await page.locator('#sourceMapPick').selectOption('EarlyTown');
 await page.locator('#sourceMapArtwork').click();await page.waitForFunction(()=>document.querySelector('#sourceMapArtworkStatus')?.textContent.startsWith('Source graphics'));
 await page.locator('#sourcePaintSample').click();await page.locator('#sourceMapGrid').tap({position:{x:12,y:12}});
 assert.equal(await page.locator('#sourcePaintBrush').getAttribute('aria-pressed'),'true');
 await page.locator('#sourceMapGrid').tap({position:{x:12,y:36}});
 assert.deepEqual(await page.locator('#sourceMapGrid').evaluate(c=>[...c.getContext('2d').getImageData(12,36,1,1).data]),[0,255,0,255]);
 await page.locator('#sourcePaintBank').selectOption('all');
 const palette=page.locator('#sourcePaintPalette'),size=await palette.boundingBox();
 await palette.tap({position:{x:size.width*(2.5/8),y:size.width*(0.5/8)}});
 await page.locator('#sourceMapGrid').tap({position:{x:36,y:36}});
 assert.equal(await page.locator('#sourceMapTile').inputValue(),'2');
 await page.locator('#sourcePaintRules').click();await page.locator('[data-source-walking-rule="grass"]').click();
 await page.locator('#sourceMapGrid').tap({position:{x:36,y:36}});
 assert.equal(await page.locator('#sourceMapTile').inputValue(),'15');assert.match(await page.locator('#sourceNativeRuleStatus').innerText(),/Encounter grass · MB_FRLG_TALL_GRASS/);
 await page.locator('[data-source-walking-rule="block"]').click();await page.locator('#sourceMapGrid').tap({position:{x:36,y:36}});assert.equal(await page.locator('#sourceMapCollision').inputValue(),'1');
 await page.locator('[data-source-walking-rule="walk"]').click();await page.locator('#sourceMapGrid').tap({position:{x:36,y:36}});assert.equal(await page.locator('#sourceMapCollision').inputValue(),'0');
 await page.locator('#sourceWalkingOverlay').check();
 await page.screenshot({path:path.join(process.env.MAP_STUDIO_SCREENSHOTS||scratch,'source-walking-rules-mobile.png')});
 await page.locator('#sourceWalkingOverlay').uncheck();
 await page.screenshot({path:path.join(process.env.MAP_STUDIO_SCREENSHOTS||scratch,'source-visual-paint-mobile.png')});
 await page.locator('#sourceMapQueue').click();assert.equal((await cells()).length,4);
 await page.evaluate(()=>__warpQA.source().open('maps'));await page.locator('#sourceMapPick').selectOption('EmeraldTown');await page.locator('#sourceMapArtwork').click();await page.waitForFunction(()=>document.querySelector('#sourceMapArtworkStatus')?.textContent.startsWith('Source graphics'));
 await page.locator('#sourceMapTile').selectOption('14');assert.deepEqual(await page.locator('#sourceChosenMetatile').evaluate(c=>[...c.getContext('2d').getImageData(8,8,1,1).data]),[0,0,255,255]);
 assert.match(await page.locator('#sourceMetatileAvailability').innerText(),/secondary starts at 512/);assert(await page.locator('#sourcePaintBrush').isDisabled());
 assert.equal(await page.locator('#sourceMapTile option[value="640"]').count(),0);
 assert.equal(await page.locator('#sourceMapTile option[value="514"]').count(),1);
 await page.evaluate(()=>__warpQA.source().open('build'));const download=page.waitForEvent('download');await page.locator('#sourceExport').click();
 const zip=await download,result=await readSourceZip(new Uint8Array(fs.readFileSync(await zip.path())));
 const p='data/layouts/EarlyTown/map.bin';assert.deepEqual([...files].filter(([p,b])=>!b.equals(result.get(p))).map(([p])=>p),[p]);
 assert.deepEqual([...result.get(p)],[13,0x30,130,0x32,13,0x30,15,0x30]);
 console.log('PASS 412x915 actual Source map picker: unused metatile 13 and secondary 642, mixed-layout 640/512 split, invalid ID excluded, undo/redo/cold reopen/source ZIP precise cell words, actual graphical eyedropper and palette paint persisted, mixed 640/512 graphics and palette 7/6 rendered in picker and map canvas.');
}finally{await browser?.close();server.close();fs.rmSync(scratch,{recursive:true,force:true});}
