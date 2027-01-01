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
const removal=process.argv.includes('--remove'),from=removal?'OldaleTown':'LittlerootTown',to=removal?'Route101':'OldaleTown',left='data/maps/'+from+'/map.json',right='data/maps/'+to+'/map.json';
const root=path.resolve('dist');
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost'),name=url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1));
 if(name==='fixture.json'){res.setHeader('Content-Type','application/json');return res.end(JSON.stringify([...files].map(([k,v])=>[k,v.toString('base64')])));}
 if(name==='assets/private-sprite-library.json'){res.setHeader('Content-Type','application/json');return res.end('null');}
 const file=path.resolve(root,name);
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end();}
 res.setHeader('Content-Type',({'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.png':'image/png','.wasm':'application/wasm'})[path.extname(file)]||'application/octet-stream');
 const bytes=fs.readFileSync(file);res.end(name==='app.js'?bytes.toString()+'\nglobalThis.__seamQA={source:()=>sourceTools,project:()=>project,persist,undo,redo};':bytes);
});
const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'pb-seam-'));
let browser;
try{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 browser=await chromium.launch({executablePath:process.env.MAP_STUDIO_CHROMIUM||'/usr/bin/chromium',headless:true,args:[...(process.env.MAP_STUDIO_CHROMIUM==='/tmp/chromium'?['--single-process']:[]),'--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await studioQAPage(browser,{viewport:{width:412,height:915},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'});
 page.on('pageerror',e=>console.error(e));
 page.on("requestfailed",r=>console.log("request failed",r.url(),r.failure()));page.on("console",m=>{if(m.type()==="error")console.log(m.text());});
 console.log("Browser launched.");
 await page.goto('http://127.0.0.1:'+server.address().port);
 try{await page.waitForFunction(()=>globalThis.__seamQA&&document.querySelector('#loading')?.hidden,{},{timeout:18000});}catch(e){console.log((await page.locator("body").innerText()).slice(0,1200));throw e;}
 await page.locator('#closeDialog').click();
 await page.evaluate(async()=>{
   const entries=await (await fetch('/fixture.json')).json();
   await __seamQA.source().attach(new Map(entries.map(([p,b])=>[p,Uint8Array.from(atob(b),c=>c.charCodeAt(0))])),'Private Emerald Expansion source');
   await __seamQA.source().open('maps');
 });
 console.log("Source attached.");
 await page.locator('#sourceMapPick').selectOption(from);
 if(removal){
   const pick=page.locator('#sourceConnectionPick');
   await pick.selectOption({label:'down · Route101'});
   await page.locator('details:has(#sourceConnectionDelete) summary').click();
   await page.locator('#sourceConnectionRemoveConfirm').check();
   await page.locator('#sourceConnectionDelete').click();
   assert.match(await page.locator('#sourceConnectionRemovalStatus').textContent(),/Pending removal: down · Route101/);
 }else{
 await page.locator('details:has(#sourceNewSeamApply) summary').click();
 await page.locator('#sourceNewSeamTarget').selectOption(to);
 await page.locator('#sourceNewSeamDirection').selectOption('left');
 await page.locator('#sourceNewSeamOffset').fill('1');
 await page.locator('#sourceNewSeamApply').click();
 assert.match(await page.locator('#sourceNewSeamSummary').textContent(),/left · OldaleTown · offset 1/);
 }
 await page.locator('#sourceMapQueue').click();
 console.log("Connection queued.");
 const queued=()=>page.evaluate(remove=>__seamQA.project().sourceEngine.mapEdits?.[0]?.[remove?'removedConnection':'newConnection']??null,removal);
 assert.equal((await queued()).offset,removal?0:1);
 await page.evaluate(()=>__seamQA.undo());assert.equal(await queued(),null);
 await page.evaluate(()=>__seamQA.redo());assert.equal((await queued()).offset,removal?0:1);
 await page.evaluate(()=>__seamQA.persist());
 await page.reload();try{await page.waitForFunction(()=>globalThis.__seamQA&&document.querySelector('#loading')?.hidden,{},{timeout:18000});}catch(e){console.log((await page.locator("body").innerText()).slice(0,1200));throw e;}
 assert.equal((await queued()).targetName,to);
 await page.evaluate(()=>__seamQA.source().open('maps'));
 await page.locator('#sourceMapPick').selectOption(to);
 assert.match(await page.locator('#sourceContent').textContent(),removal?/Reciprocal removal from OldaleTown/:/New reciprocal connection from LittlerootTown/);
 await page.evaluate(()=>__seamQA.source().open('build'));
 console.log("Cold reopen complete.");
 const download=page.waitForEvent('download');await page.locator('#sourceExport').click();
 const zip=await download,result=await readSourceZip(new Uint8Array(fs.readFileSync(await zip.path())));
 const changed=[...files].filter(([p,v])=>!v.equals(result.get(p))).map(([p])=>p).sort();
 assert.deepEqual(changed,[left,right].sort());
 for(const [name,p,endpoint,direction,offset] of (removal?[[from,left,to,'down',0],[to,right,from,'up',0]]:[[from,left,to,'left',1],[to,right,from,'right',-1]])){
   const v=sourceMapView(result,name),old=sourceMapView(files,name);assert.equal(v.connections.find(x=>x.targetName===endpoint&&x.direction===direction)?.offset,removal?undefined:offset);
   const dir=path.join(scratch,name);fs.mkdirSync(dir);const map=path.join(dir,'map.json');
   fs.writeFileSync(map,result.get(p));execFileSync(path.join(source,'tools/mapjson/mapjson'),['map','emerald',map,path.join(source,'data/layouts/layouts.json'),dir],{cwd:source});
   const asm=fs.readFileSync(path.join(dir,'connections.inc'),'utf8');
   if(removal){const retired=old.connections.find(x=>x.targetName===endpoint);assert.ok(!asm.includes('connection '+direction+', '+offset+', '+retired.targetId),asm);for(const c of old.connections.filter(x=>x.index!==retired.index))assert.ok(asm.includes('connection '+c.direction+', '+c.offset+', '+c.targetId),asm);assert.equal(v.connections.length,old.connections.length-1);}else assert.ok(asm.includes('connection '+direction+', '+offset+', '+v.connections.find(x=>x.targetName===endpoint).targetId),asm);
 }
 console.log('PASS actual 412×915 mobile authoring, undo/redo, cold reopen, ZIP: only two exact native map JSON files changed; mapjson '+(removal?'removed both reciprocal native edges and retained other declarations.':'generated both reciprocal native edges.'));
}finally{await browser?.close();server.close();fs.rmSync(scratch,{recursive:true,force:true});}
