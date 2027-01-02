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
 const bytes=fs.readFileSync(file);res.end(name==='app.js'?bytes.toString()+'\nglobalThis.__warpQA={source:()=>sourceTools,project:()=>project,persist,undo,redo,cam:()=>cam,map:()=>m(),canvas:()=>canvas};':bytes);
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
 const pins=page.locator('#pinVisibilityButton');assert.equal(await pins.isVisible(),true);assert.equal(await pins.getAttribute('aria-pressed'),'true');await pins.click();assert.equal(await pins.getAttribute('aria-pressed'),'false');await pins.click();assert.equal(await pins.getAttribute('aria-pressed'),'true');
 await page.locator('button[data-panel="maps"]').click();
 await page.locator('#mapsFromSource').click();
 await page.locator('#nativeMapSearch').fill('EarlyTown');
 await page.locator('#nativeMapList button').filter({hasText:'EarlyTown'}).click();
 await page.waitForFunction(()=>__warpQA.map().sourceCanvasBinding?.name==='EarlyTown'&&!document.querySelector('#dialog').open);
 assert.equal(await page.locator('#mapTitle').innerText(),'EarlyTown');
 assert.equal(await pins.getAttribute('aria-pressed'),'false');assert.equal(await pins.getAttribute('aria-label'),'Show native event pins');await pins.click();assert.equal(await pins.getAttribute('aria-pressed'),'true');assert.equal(await pins.getAttribute('aria-label'),'Show native sprite previews');assert.equal(await page.locator('#markersButton').getAttribute('aria-pressed'),'true');await pins.click();assert.equal(await pins.getAttribute('aria-pressed'),'false');assert.equal(await page.locator('#markersButton').getAttribute('aria-pressed'),'false');
 const tap=async(x,y)=>{const p=await page.evaluate(({x,y})=>{const c=__warpQA.canvas().getBoundingClientRect(),cam=__warpQA.cam();return {x:c.left+cam.x+(x+.5)*16*cam.scale,y:c.top+cam.y+(y+.5)*16*cam.scale};},{x,y});await page.touchscreen.tap(p.x,p.y);};
 const at=()=>page.evaluate(()=>__warpQA.map().layers.ground[1]);
 const originalTile=await at();
 // Use standard Map Maker controls, not the source dialog.
 await page.locator('[data-tool="brush"]').click();if(!await page.locator('[data-subtool="pick"]').isVisible())await page.locator('[data-tool="brush"]').click();await page.locator('[data-subtool="pick"]').click();
 await tap(0,0);await page.waitForTimeout(250);
 await tap(1,0);assert.notDeepEqual(await at(),originalTile);
 const painted=await at();await page.evaluate(()=>__warpQA.undo());assert.deepEqual(await at(),originalTile);await page.evaluate(()=>__warpQA.redo());assert.deepEqual(await at(),painted);
 await page.locator('button[data-panel="maps"]').click();
 await page.locator('#saveNativeMapCanvas').click();
 const changes=()=>page.evaluate(()=>__warpQA.project().sourceEngine.mapEdits??[]);
 await page.waitForFunction(()=>__warpQA.project().sourceEngine.mapEdits?.length);
 const first=await changes();assert(first[0].cells.some(c=>c.at===1&&c.after===((original[1]&0xfc00)|13)));
 await page.evaluate(()=>__warpQA.persist());await page.reload();await page.waitForFunction(()=>globalThis.__warpQA&&document.querySelector('#loading')?.hidden,{},{timeout:60000});assert.deepEqual(await changes(),first);
 await page.evaluate(()=>__warpQA.source().open('build'));const download=page.waitForEvent('download');await page.locator('#sourceExport').click();const zip=await download,result=await readSourceZip(new Uint8Array(fs.readFileSync(await zip.path())));
 assert.deepEqual([...files].filter(([p,b])=>!b.equals(result.get(p))).map(([p])=>p),[bpath]);const expectedBytes=Buffer.from(raw);for(const c of first[0].cells)expectedBytes.writeUInt16LE(c.after,c.at*2);assert.deepEqual(Buffer.from(result.get(bpath)),expectedBytes);
 console.log('PASS actual normal canvas: source map Eyedropper/Paint, ordinary Undo/Redo, save, cold reopen and exact source ZIP.');
}finally{await browser?.close();server.close();fs.rmSync(scratch,{recursive:true,force:true});}
