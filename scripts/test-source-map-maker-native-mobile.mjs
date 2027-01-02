import {studioQAPage} from './qa-browser-fixture.mjs';
import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import http from 'node:http';import {createRequire} from 'node:module';import {readSourceZip} from '../dist/source-archive.js';import {sourceArtworkFixture} from './synthetic-source-metatile-banks.mjs';
const files=new Map([...sourceArtworkFixture()].map(([p,b])=>[p,Buffer.from(b)])),runtime=process.env.MAP_STUDIO_QA_RUNTIME;const {chromium}=createRequire(path.resolve(runtime,'package.json'))('playwright');
// Larger synthetic artwork map for exact line endpoints and warp protection.
const lpath='data/layouts/layouts.json',mpath='data/maps/EarlyTown/map.json',bpath='data/layouts/EarlyTown/map.bin';
const layouts=JSON.parse(files.get(lpath));Object.assign(layouts.layouts[0],{width:5,height:4});files.set(lpath,Buffer.from(JSON.stringify(layouts)));
const map=JSON.parse(files.get(mpath));map.warp_events=[{x:2,y:1,elevation:3,dest_map:'MAP_EmeraldTown',dest_warp_id:0}];files.set(mpath,Buffer.from(JSON.stringify(map)));
const peerPath='data/maps/EmeraldTown/map.json',peer=JSON.parse(files.get(peerPath));peer.warp_events=[{x:0,y:0,elevation:3,dest_map:'MAP_EarlyTown',dest_warp_id:0}];files.set(peerPath,Buffer.from(JSON.stringify(peer)));
const original=Array.from({length:20},(_,i)=>((i%4+1)<<12)|((i%2)<<10)|(i===0?13:2));const raw=Buffer.alloc(40);original.forEach((v,i)=>raw.writeUInt16LE(v,i*2));files.set(bpath,raw);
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
const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'pb-map-draft-'));
let browser;
try{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 browser=await chromium.launch({executablePath:process.env.MAP_STUDIO_CHROMIUM||'/usr/bin/chromium',headless:true,args:[...(process.env.MAP_STUDIO_SINGLE_PROCESS==='1'||process.env.MAP_STUDIO_CHROMIUM==='/tmp/chromium'?['--single-process']:[]),'--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await studioQAPage(browser,{viewport:{width:412,height:915},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'});
 page.on('pageerror',e=>console.error(e));
 page.on("requestfailed",r=>console.log("request failed",r.url(),r.failure()));page.on("console",m=>{if(m.type()==="error")console.log(m.text());});
 console.log("Browser launched.");
 await page.goto('http://127.0.0.1:'+server.address().port);
 try{await page.waitForFunction(()=>globalThis.__warpQA&&document.querySelector('#loading')?.hidden,{},{timeout:60000});}catch(e){console.log((await page.locator("body").innerText()).slice(0,1200));throw e;}
 await page.locator('#closeDialog').click();
 await page.evaluate(async()=>{
   const entries=await (await fetch('/fixture.json')).json();
   await __warpQA.source().attach(new Map(entries.map(([p,b])=>[p,Uint8Array.from(atob(b),c=>c.charCodeAt(0))])),'Synthetic map draft fixture');
   
 });

 await page.locator('#closeDialog').click();
 await page.locator('button[data-panel="maps"]').click();
 await page.locator('#mapsFromSource').click();
 await page.locator('#nativeMapSearch').fill('EarlyTown');
 await page.locator('#nativeMapList button').filter({hasText:'EarlyTown'}).click();
 await page.locator('#sourceVisualPaint').waitFor({state:'visible'});
 assert.match(await page.locator('#dialogTitle').innerText(),/Map Maker/);
 const tile=page.locator('#sourceMapTile'),queue=page.locator('#sourceMapQueue'),pick=page.locator('#sourceMapPick');
 const changes=()=>page.evaluate(()=>__warpQA.project().sourceEngine.mapEdits??[]);
 const refused=async()=>{await page.locator('#dialogError').filter({hasText:'Queue map changes or tap Discard unqueued before leaving this map.'}).waitFor({state:'visible'});assert.equal(await pick.inputValue(),'EarlyTown');};
 // Start from the original tile, make one local change; map switch, review and
 // close must refuse without queuing it, re-rendering the map or losing it.
 await tile.selectOption('2');await page.locator('#sourceMapCellApply').click();assert.equal(await tile.inputValue(),'2');await pick.selectOption('EmeraldTown');await refused();assert.deepEqual(await changes(),[]);
 await page.locator('#sourceReviewQuick').click();await refused();assert.equal(await tile.inputValue(),'2');
 await page.locator('#closeDialog').click();await refused();assert.equal(await tile.inputValue(),'2');

 // Queue this edit, then make a new local event move. Discard must retain
 // the existing queued cell and restore the original warp position.
 await queue.click();const first=await changes();await page.locator('#sourceMapUndo').click();assert.deepEqual(await changes(),[]);await page.locator('#sourceMapRedo').click();assert.deepEqual(await changes(),first);assert.equal(first[0].cells.length,1);assert.equal(first[0].cells[0].after,(original[0]&0xfc00)|2);
 await page.locator('#sourceEventX').fill('1');await page.locator('#sourceMapEventApply').click();await pick.selectOption('EmeraldTown');await refused();assert.equal(await page.locator('#sourceEventX').inputValue(),'1');
 fs.mkdirSync(process.env.MAP_STUDIO_SCREENSHOTS||scratch,{recursive:true});await page.screenshot({path:path.join(process.env.MAP_STUDIO_SCREENSHOTS||scratch,'source-map-draft-guard-mobile.png')});
 await page.locator('#sourceMapDiscard').click();assert.equal(await page.locator('#dialogError').isVisible(),false);assert.deepEqual(await changes(),first);assert.equal(await page.locator('#sourceEventX').inputValue(),'2');
 await pick.selectOption('EmeraldTown');assert.equal(await pick.inputValue(),'EmeraldTown');await pick.selectOption('EarlyTown');assert.equal(await tile.inputValue(),'2');
 await page.evaluate(()=>__warpQA.persist());await page.reload();await page.waitForFunction(()=>globalThis.__warpQA&&document.querySelector('#loading')?.hidden,{},{timeout:60000});assert.deepEqual(await changes(),first);
 await page.evaluate(()=>__warpQA.source().open('build'));const download=page.waitForEvent('download');await page.locator('#sourceExport').click();const zip=await download,result=await readSourceZip(new Uint8Array(fs.readFileSync(await zip.path())));
 assert.deepEqual([...files].filter(([p,b])=>!b.equals(result.get(p))).map(([p])=>p),[bpath]);const expectedBytes=Buffer.from(raw);expectedBytes.writeUInt16LE(first[0].cells[0].after,0);assert.deepEqual(Buffer.from(result.get(bpath)),expectedBytes);
 console.log('PASS actual mobile Map Maker native source route with graphics, undo/redo: source map change, review, tool switch and close refuse without losing edits; explicit queue and discard preserve queued cell and original warp, cold and exact ZIP.');
}finally{await browser?.close();server.close();fs.rmSync(scratch,{recursive:true,force:true});}
