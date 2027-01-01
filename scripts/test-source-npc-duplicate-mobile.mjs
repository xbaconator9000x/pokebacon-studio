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
for(const file of ['Makefile','src/main.c','include/global.h','include/global.fieldmap.h','include/fieldmap.h','include/constants/global.h','data/event_scripts.s','data/maps/LittlerootTown/scripts.inc','data/maps/map_groups.json','data/layouts/layouts.json',...fs.readdirSync(path.join(source,'data/maps')).map(x=>'data/maps/'+x+'/map.json').filter(p=>fs.existsSync(path.join(source,p))),...fs.readdirSync(path.join(source,'data/layouts'),{recursive:true}).filter(p=>p.endsWith('.bin')).map(p=>'data/layouts/'+p)])files.set(file,fs.readFileSync(path.join(source,file)));
const from='LittlerootTown',left='data/maps/'+from+'/map.json';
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
   await __warpQA.source().attach(new Map(entries.map(([p,b])=>[p,Uint8Array.from(atob(b),c=>c.charCodeAt(0))])),'Private Emerald Expansion source');
   await __warpQA.source().open('maps');
 });
 console.log("Source attached.");
 await page.locator('#sourceMapPick').selectOption(from);
 await page.locator('details:has(#sourceDuplicateSet) summary').click();
 await page.locator('#sourceDuplicateObject').selectOption('2');
 await page.locator('#sourceMapX').fill('10');await page.locator('#sourceMapY').fill('15');await page.locator('#sourceMapY').dispatchEvent('change');
 await page.locator('#sourceDuplicateConfirm').check();await page.locator('#sourceDuplicateSet').click();
 assert.match(await page.locator('#sourceDuplicateSummary').textContent(),/Pending new native local ID 9 at 10, 15/);
 await page.locator('#sourceMapQueue').click();
 const queued=()=>page.evaluate(()=>__warpQA.project().sourceEngine.mapEdits?.[0]?.objectDuplicate??null);
 assert.equal((await queued()).localId,9);assert.equal((await queued()).script,'LittlerootTown_EventScript_Boy');
 await page.evaluate(()=>__warpQA.undo());assert.equal(await queued(),null);
 await page.evaluate(()=>__warpQA.redo());assert.equal((await queued()).localId,9);
 await page.evaluate(()=>__warpQA.persist());await page.reload();await page.waitForFunction(()=>globalThis.__warpQA&&document.querySelector('#loading')?.hidden,{},{timeout:18000});
 assert.equal((await queued()).localId,9);
 await page.evaluate(()=>__warpQA.source().open('maps'));await page.locator('#sourceMapPick').selectOption(from);
 assert.match(await page.locator('#sourceDuplicateSummary').textContent(),/Pending new native local ID 9 at 10, 15/);
 await page.evaluate(()=>__warpQA.source().open('build'));
 const download=page.waitForEvent('download');await page.locator('#sourceExport').click();
 const zip=await download,result=await readSourceZip(new Uint8Array(fs.readFileSync(await zip.path())));
 assert.deepEqual([...files].filter(([p,v])=>!v.equals(result.get(p))).map(([p])=>p),[left]);
 const before=JSON.parse(files.get(left)),after=JSON.parse(Buffer.from(result.get(left))),newRow=after.object_events.pop();
 assert.deepEqual(before,after);assert.deepEqual(newRow,{...before.object_events[2],x:10,y:15});
 const raw=Buffer.from(result.get(left)).toString();assert.equal(raw.replace(',\n    '+JSON.stringify(newRow),''),files.get(left).toString());
 function compile(bytes,name){
  const dir=path.join(scratch,name);fs.mkdirSync(dir);const map=path.join(dir,'map.json');fs.writeFileSync(map,bytes);
  execFileSync(path.join(source,'tools/mapjson/mapjson'),['map','emerald',map,path.join(source,'data/layouts/layouts.json'),dir],{cwd:source});
  return fs.readFileSync(path.join(dir,'events.inc'),'utf8');
 }
 const oldAsm=compile(files.get(left),'original'),asm=compile(result.get(left),'edited');
 const rows=v=>v.split('\n').filter(l=>l.trim().startsWith('object_event '));
 assert.deepEqual(rows(asm).slice(0,-1),rows(oldAsm));assert.equal(rows(asm).length,rows(oldAsm).length+1);
 assert.match(rows(asm).at(-1),/object_event 9, OBJ_EVENT_GFX_BOY_2, 10, 15, 3, MOVEMENT_TYPE_WANDER_AROUND, 2, 1, TRAINER_TYPE_NONE, 0, LittlerootTown_EventScript_Boy, 0/);
 console.log('PASS actual 412x915 mobile NPC duplication, undo/redo/cold reopen/ZIP; original mapjson object rows identical and new unique native local ID 9 emitted.');
}finally{await browser?.close();server.close();fs.rmSync(scratch,{recursive:true,force:true});}
