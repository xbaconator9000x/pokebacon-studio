import {studioQAPage} from './qa-browser-fixture.mjs';
// Private source acceptance: supply the source checkout and a local Chromium.
// No ROM, save, screenshots or source assets are committed by this test.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {sourceMapView} from '../dist/decomp-project.js';
import {readSourceZip} from '../dist/source-archive.js';

const source=path.resolve(process.argv[2]??'');
const commit=execFileSync('git',['-C',source,'rev-parse','HEAD'],{encoding:'utf8'}).trim();
assert.equal(commit,'79dd436920845ebc145577649de624f65298c209','Reviewed Emerald Expansion source pin');
const runtime=process.env.MAP_STUDIO_QA_RUNTIME;
if(!runtime)throw Error('Set MAP_STUDIO_QA_RUNTIME to the Playwright dependency directory.');
const {chromium}=createRequire(path.resolve(runtime,'package.json'))('playwright');
const files=new Map();
for(const file of ['Makefile','src/main.c','include/global.h','include/global.fieldmap.h','include/fieldmap.h','data/maps/map_groups.json','data/layouts/layouts.json',...fs.readdirSync(path.join(source,'data/maps')).map(x=>'data/maps/'+x+'/map.json').filter(p=>fs.existsSync(path.join(source,p))),...fs.readdirSync(path.join(source,'data/layouts'),{recursive:true}).filter(p=>p.endsWith('.bin')).map(p=>'data/layouts/'+p)])files.set(file,fs.readFileSync(path.join(source,file)));
const paired=process.argv.includes('--pair'),from='LittlerootTown',to='OldaleTown_House1',left='data/maps/'+from+'/map.json',right='data/maps/'+to+'/map.json';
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
 browser=await chromium.launch({executablePath:process.env.MAP_STUDIO_CHROMIUM||'/usr/bin/chromium',headless:true,args:[...(process.env.MAP_STUDIO_CHROMIUM==='/tmp/chromium'?['--single-process']:[]),'--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await studioQAPage(browser,{viewport:{width:412,height:915},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'});
 page.on('pageerror',e=>console.error(e));
 page.on("requestfailed",r=>console.log("request failed",r.url(),r.failure()));page.on("console",m=>{if(m.type()==="error")console.log(m.text());});
 console.log("Browser launched.");
 await page.goto('http://127.0.0.1:'+server.address().port);
 try{await page.waitForFunction(()=>globalThis.__warpQA&&document.querySelector('#loading')?.hidden,{},{timeout:18000});}catch(e){console.log((await page.locator("body").innerText()).slice(0,1200));throw e;}
 await page.locator('#closeDialog').click();
 await page.evaluate(async()=>{
   const entries=await (await fetch('/fixture.json')).json();
   await __warpQA.source().attach(new Map(entries.map(([p,b])=>[p,Uint8Array.from(atob(b),c=>c.charCodeAt(0))])),'Private Emerald Expansion source');
   await __warpQA.source().open('maps');
 });
 console.log("Source attached.");
 await page.locator('#sourceMapPick').selectOption(from);
 await page.locator('#sourceMapEvent').selectOption({label:'warp_events · MAP_LITTLEROOT_TOWN_MAYS_HOUSE_1F (0)'});
 await page.locator('details:has(#sourceWarpPreview) summary').click();
 await page.locator('#sourceWarpTarget').selectOption(to);
 await page.locator('#sourceWarpPreview').click();
 await page.locator('#sourceWarpLanding').selectOption({label:'Warp 1 (4, 8)'});
 assert.match(await page.locator('#sourceWarpLandingInfo').textContent(),/Warp 1 · 4, 8 · Existing return route differs/);
 if(paired){await page.locator('#sourceWarpPair').check();assert.match(await page.locator('#sourceWarpConfirmText').textContent(),/former destinations are NOT rewritten/);}
 await page.locator('#sourceWarpConfirm').check();
 await page.locator('#sourceWarpSet').click();
 assert.match(await page.locator('#sourceWarpCurrent').textContent(),/Pending: OldaleTown_House1 · warp 1/);
 await page.locator('#sourceMapQueue').click();
 console.log("Warp queued.");
 const queued=()=>page.evaluate(()=>__warpQA.project().sourceEngine.mapEdits?.[0]?.warpDestinations?.[0]??null);
 assert.equal((await queued()).targetIndex,1);assert.equal(!!(await queued()).reciprocal,paired);
 await page.evaluate(()=>__warpQA.undo());assert.equal(await queued(),null);
 await page.evaluate(()=>__warpQA.redo());assert.equal((await queued()).targetIndex,1);
 await page.evaluate(()=>__warpQA.persist());
 await page.reload();try{await page.waitForFunction(()=>globalThis.__warpQA&&document.querySelector('#loading')?.hidden,{},{timeout:18000});}catch(e){console.log((await page.locator("body").innerText()).slice(0,1200));throw e;}
 assert.equal((await queued()).targetName,to);
 await page.evaluate(()=>__warpQA.source().open('maps'));
 await page.locator('#sourceMapPick').selectOption(from);
 await page.locator('#sourceMapEvent').selectOption({label:'warp_events · MAP_LITTLEROOT_TOWN_MAYS_HOUSE_1F (0)'});
 assert.match(await page.locator('#sourceWarpCurrent').textContent(),/Pending: OldaleTown_House1 · warp 1/);
 if(paired){assert.match(await page.locator('#sourceWarpCurrent').textContent(),/two-way pair/);await page.locator('#sourceMapPick').selectOption(to);assert.match(await page.locator('#sourceContent').textContent(),/Paired return warp 1 from LittlerootTown · warp 0/);}
 await page.evaluate(()=>__warpQA.source().open('build'));
 console.log("Cold reopen complete.");
 const download=page.waitForEvent('download');await page.locator('#sourceExport').click();
 const zip=await download,result=await readSourceZip(new Uint8Array(fs.readFileSync(await zip.path())));
 const changed=[...files].filter(([p,v])=>!v.equals(result.get(p))).map(([p])=>p).sort();
 assert.deepEqual(changed,paired?[left,right].sort():[left]);
 const v=sourceMapView(result,from),old=sourceMapView(files,from);
 const warp=v.events.find(x=>x.list==='warp_events'&&x.index===0);
 assert.deepEqual(warp.warp,{map:'MAP_OLDALE_TOWN_HOUSE1',index:'1'});
 const dir=path.join(scratch,from);fs.mkdirSync(dir);const map=path.join(dir,'map.json');
 fs.writeFileSync(map,result.get(left));execFileSync(path.join(source,'tools/mapjson/mapjson'),['map','emerald',map,path.join(source,'data/layouts/layouts.json'),dir],{cwd:source});
 const asm=fs.readFileSync(path.join(dir,'events.inc'),'utf8');
 assert.ok(asm.includes('warp_def 14, 8, 0, 1, MAP_OLDALE_TOWN_HOUSE1'),asm);
 for(const w of old.events.filter(x=>x.list==='warp_events'&&x.index!==0))assert.ok(asm.includes('warp_def '+w.x+', '+w.y+', '+w.properties.elevation+', '+w.warp.index+', '+w.warp.map),asm);
 assert.equal(v.events.length,old.events.length);
 if(paired){
   const b=sourceMapView(result,to),before=sourceMapView(files,to);
   assert.deepEqual(b.events.find(x=>x.list==='warp_events'&&x.index===1).warp,{map:'MAP_LITTLEROOT_TOWN',index:'0'});
   const dir=path.join(scratch,to);fs.mkdirSync(dir);const map=path.join(dir,'map.json');fs.writeFileSync(map,result.get(right));
   execFileSync(path.join(source,'tools/mapjson/mapjson'),['map','emerald',map,path.join(source,'data/layouts/layouts.json'),dir],{cwd:source});
   const returnAsm=fs.readFileSync(path.join(dir,'events.inc'),'utf8');assert.ok(returnAsm.includes('warp_def 4, 8, 0, 0, MAP_LITTLEROOT_TOWN'),returnAsm);
   for(const w of before.events.filter(x=>x.list==='warp_events'&&x.index!==1))assert.ok(returnAsm.includes('warp_def '+w.x+', '+w.y+', '+w.properties.elevation+', '+w.warp.index+', '+w.warp.map),returnAsm);
 }
 console.log('PASS actual 412×915 mobile native warp review, '+(paired?'reciprocal confirmation':'one-way confirmation')+', undo/redo, cold reopen, source ZIP: only '+(paired?'two selected':'one selected')+' map JSON changed; native mapjson emitted selected endpoint(s) and retained other warp rows.');
}finally{await browser?.close();server.close();fs.rmSync(scratch,{recursive:true,force:true});}
