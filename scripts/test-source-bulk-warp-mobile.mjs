import {studioQAPage} from './qa-browser-fixture.mjs';
import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import http from 'node:http';import {createRequire} from 'node:module';import {readSourceZip} from '../dist/source-archive.js';import {sourceArtworkFixture} from './synthetic-source-metatile-banks.mjs';
const files=new Map([...sourceArtworkFixture()].map(([p,b])=>[p,Buffer.from(b)])),runtime=process.env.MAP_STUDIO_QA_RUNTIME;const {chromium}=createRequire(path.resolve(runtime,'package.json'))('playwright');
// Larger synthetic artwork map for exact line endpoints and warp protection.
const lpath='data/layouts/layouts.json',mpath='data/maps/EarlyTown/map.json',bpath='data/layouts/EarlyTown/map.bin';
const layouts=JSON.parse(files.get(lpath));Object.assign(layouts.layouts[0],{width:5,height:4});files.set(lpath,Buffer.from(JSON.stringify(layouts)));
const map=JSON.parse(files.get(mpath));map.warp_events=[{x:2,y:1,elevation:3,dest_map:'MAP_EmeraldTown',dest_warp_id:0}];files.set(mpath,Buffer.from(JSON.stringify(map)));
const peerPath='data/maps/EmeraldTown/map.json',peer=JSON.parse(files.get(peerPath));peer.warp_events=[{x:0,y:0,elevation:3,dest_map:'MAP_EarlyTown',dest_warp_id:0}];files.set(peerPath,Buffer.from(JSON.stringify(peer)));
const groups=JSON.parse(files.get('data/maps/map_groups.json'));groups.gGroup.push('AliasTown');files.set('data/maps/map_groups.json',Buffer.from(JSON.stringify(groups)));
files.set('data/maps/AliasTown/map.json',Buffer.from(JSON.stringify({...map,id:'MAP_AliasTown',name:'AliasTown',warp_events:[{x:3,y:3,elevation:3,dest_map:'MAP_EmeraldTown',dest_warp_id:0}]})));
files.set('porymap.project.cfg',Buffer.from('base_game_version=pokeemerald\nprefabs_filepath=prefabs.json\n'));
files.set('prefabs.json',Buffer.from(JSON.stringify([{name:'Two tiles',width:2,height:1,primary_tileset:'gTileset_Primary',secondary_tileset:'gTileset_Secondary',metatiles:[{x:0,y:0,metatile_id:13,collision:0,elevation:3},{x:1,y:0,metatile_id:13,collision:0,elevation:3}]}])));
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
const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'pb-bulk-warp-'));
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
   await __warpQA.source().attach(new Map(entries.map(([p,b])=>[p,Uint8Array.from(atob(b),c=>c.charCodeAt(0))])),'Synthetic source bulk warp fixture');
   await __warpQA.source().open('maps');
 });

 await page.locator('#sourceMapPick').selectOption('EarlyTown');
 await page.locator('#sourceMapArtwork').click(); await page.waitForFunction(()=>document.querySelector('#sourceMapArtworkStatus')?.textContent.startsWith('Source graphics'));
 const grid=page.locator('#sourceMapGrid'),tap=(x,y)=>grid.tap({position:{x:x*24+12,y:y*24+12}}),error=async text=>{await page.locator('#dialogError').filter({hasText:text}).waitFor({state:'visible'});};
 await page.locator('#sourcePaintSample').click();await tap(0,0);await page.locator('#sourcePaintLine').click();await tap(0,3);await tap(4,3);await error('declared warp at 3, 3 on shared map AliasTown');
 fs.mkdirSync(process.env.MAP_STUDIO_SCREENSHOTS||scratch,{recursive:true});await page.screenshot({path:path.join(process.env.MAP_STUDIO_SCREENSHOTS||scratch,'source-bulk-shared-warp-mobile.png')});
 await page.locator('#sourceLineCancel').click();await page.locator('#sourcePaintInspect').click();await tap(0,1);
 await page.locator('#sourceMapTile').selectOption('13');await page.locator('details:has(#sourceMapFillApply) summary').click();await page.locator('#sourceMapFillRegion').selectOption('all');await page.locator('#sourceMapFillApply').click();await error('Bucket fill would change a declared warp at 2, 1');
 await tap(0,0);await page.locator('details:has(#sourceRectApply) summary').click();await page.locator('#sourceRectWidth').fill('2');await page.locator('#sourceRectHeight').fill('1');await page.locator('#sourceRectX').fill('2');await page.locator('#sourceRectY').fill('3');await page.locator('#sourceRectApply').click();await error('Rectangle would change a declared warp at 3, 3 on shared map AliasTown');
 await tap(1,1);await page.locator('#sourceMapPrefabStamp').click();await error('Prefab would change a declared warp at 2, 1');
 // A safe stamp is allowed and contains only two explicit complete words.
 await tap(3,0);await page.locator('#sourceMapPrefabStamp').click();await page.locator('#sourceMapShared').check();await page.locator('#sourceMapQueue').click();
 const expected=[3,4].map(at=>({at,before:original[at],after:0x300d}));const cells=()=>page.evaluate(()=>__warpQA.project().sourceEngine.mapEdits?.[0]?.cells??[]);assert.deepEqual(await cells(),expected);
 await page.evaluate(()=>__warpQA.undo());assert.deepEqual(await cells(),[]);await page.evaluate(()=>__warpQA.redo());assert.deepEqual(await cells(),expected);
 await page.evaluate(()=>__warpQA.persist());await page.reload();await page.waitForFunction(()=>globalThis.__warpQA&&document.querySelector('#loading')?.hidden,{},{timeout:60000});assert.deepEqual(await cells(),expected);
 await page.evaluate(()=>__warpQA.source().open('build'));const download=page.waitForEvent('download');await page.locator('#sourceExport').click();const zip=await download,result=await readSourceZip(new Uint8Array(fs.readFileSync(await zip.path())));
 assert.deepEqual([...files].filter(([p,b])=>!b.equals(result.get(p))).map(([p])=>p),[bpath]);const expectedBytes=Buffer.from(raw);for(const e of expected)expectedBytes.writeUInt16LE(e.after,e.at*2);assert.deepEqual(Buffer.from(result.get(bpath)),expectedBytes);
 console.log('PASS actual mobile bulk warp protection: shared layout line, original warp fill, shared warp rectangle, prefab refusal, safe non-warp stamp, exact queue/undo/redo/cold/export; all other files untouched.');
}finally{await browser?.close();server.close();fs.rmSync(scratch,{recursive:true,force:true});}
