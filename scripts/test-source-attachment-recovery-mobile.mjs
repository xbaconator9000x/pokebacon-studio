import {studioQAPage} from './qa-browser-fixture.mjs';
// Actual mobile browser IndexedDB fault injection on a disposable synthetic
// source project. The attached source ZIP and all editor paths are genuine.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {createRequire} from 'node:module';
import {readSourceZip,sourceText,sourceBytes} from '../dist/source-archive.js';
import {makeZip} from '../dist/zip.js';
const root=path.resolve('dist'),runtime=process.env.MAP_STUDIO_QA_RUNTIME;
if(!runtime)throw Error('Set MAP_STUDIO_QA_RUNTIME');
const {chromium}=createRequire(path.resolve(runtime,'package.json'))('playwright');
const files=new Map(Object.entries({
 'Makefile':'ROM_NAME = pokefirered',
 'src/main.c':'',
 'include/global.h':'',
 'include/config.h':'#define CAN_RUN_IN_BUILDINGS\n',
 'data/layouts/layouts.json':'{"layouts":[]}',
 'README.md':'Synthetic original source'
}).map(([p,t])=>[p,sourceBytes(t)]));
// A modest many-file source exercises compressed exports without private assets.
for(let i=0;i<1030;i++)files.set('src/fixture'+i+'.c',sourceBytes('/* synthetic '+i+' */\n'+'int example;\n'.repeat(60)));
const zip=async f=>Buffer.from(await makeZip([...f]).arrayBuffer());
const original=await zip(files),other=await zip(new Map([...files,['README.md',sourceBytes('Different source')]]));
const server=http.createServer((req,res)=>{
 const name=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';
 if(name==='assets/private-sprite-library.json'){res.setHeader('Content-Type','application/json');return res.end('null');}
 const f=path.resolve(root,name);
 if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);return res.end();}
 res.setHeader('Content-Type',({'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.png':'image/png','.wasm':'application/wasm'})[path.extname(f)]||'application/octet-stream');
 const raw=fs.readFileSync(f);
 res.end(name==='app.js'?raw.toString()+'\nglobalThis.__recoveryQA={source:()=>sourceTools,project:()=>project,db:()=>db,persist};':raw);
});
let browser;
try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 browser=await chromium.launch({executablePath:process.env.MAP_STUDIO_CHROMIUM||'/usr/bin/chromium',headless:true,args:[...(process.env.MAP_STUDIO_SINGLE_PROCESS==='1'?['--single-process']:[]),'--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await studioQAPage(browser,{viewport:{width:412,height:915},deviceScaleFactor:1,isMobile:true,hasTouch:true,acceptDownloads:true,serviceWorkers:'block'}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const ready=async()=>{await page.waitForFunction(()=>globalThis.__recoveryQA&&document.querySelector('#loading')?.hidden,{},{timeout:60000});if(await page.locator('#closeDialog').isVisible())await page.locator('#closeDialog').click();await page.evaluate(()=>__recoveryQA.source().open('features'));};
 const url='http://127.0.0.1:'+server.address().port;
 const slowBoot=async navigate=>{
  // Hold only the actual catalog request. A fresh page can finish loading
  // its DOM long before the asynchronous project open has completed.
  let started,release,continued;const waiting=new Promise(r=>{started=r;}),hold=new Promise(r=>{release=r;}),done=new Promise(r=>{continued=r;});
  const pattern='**/assets/catalog.json';
  await page.route(pattern,async route=>{started();await hold;try{await route.continue();}finally{continued();}});
  const tested=new Set();
  try{
   await navigate();await waiting;assert.equal(await page.locator('#loading').isVisible(),true);
   assert.equal(await page.locator('.topbar').evaluate(e=>e.inert),true);
   for(const size of [{width:412,height:915},{width:915,height:412},{width:1280,height:720}]){
    await page.setViewportSize(size);
    for(const sel of ['#workspaceButton','#projectTitle','#exportButton','#menuButton','.topbar .brand']){
     const box=await page.locator(sel).boundingBox();if(!box||!box.width||!box.height)continue;
     tested.add(sel);await page.touchscreen.tap(box.x+box.width/2,box.y+box.height/2);
    }
   }
   for(const sel of ['#workspaceButton','#projectTitle','#exportButton','#menuButton'])assert.ok(tested.has(sel),'header control not exercised: '+sel);
   assert.equal(await page.locator('#dialog').evaluate(e=>e.open),false);
   assert.deepEqual(errors,[]);
  }finally{release();await done;await page.unroute(pattern);await page.setViewportSize({width:412,height:915});}
  await page.locator('#homeResume').waitFor({timeout:60000});
  assert.equal(await page.locator('.topbar').evaluate(e=>e.inert),false);
  await page.locator('#homeResume').click();
  for(const [sel,title] of [['#menuButton','Projects'],['#exportButton','Export']]){
   await page.locator(sel).click();assert.equal(await page.locator('#dialogTitle').innerText(),title);
   await page.locator('#closeDialog').click();
  }
  await page.setViewportSize({width:1280,height:720});
  await page.locator('#projectTitle').click();assert.equal(await page.locator('#dialogTitle').innerText(),'Project settings');
  await page.locator('#closeDialog').click();
  await page.setViewportSize({width:412,height:915});
  // Public workspace navigation, not a test hook, after normal boot.
  await page.locator('#workspaceButton').click();
  await page.locator('[data-workspace="source"]').click();
  console.log('PASS slow boot ignored premature header taps in portrait/landscape/desktop, then opened Source normally.');
 };
 await slowBoot(()=>page.goto(url,{waitUntil:'load',timeout:60000}));
 await page.locator('#sourceZipInput').waitFor({state:'attached'});
 const importZip=async(buffer,name)=>page.locator('#sourceZipInput').setInputFiles({name,mimeType:'application/zip',buffer});
 const search=()=>page.locator('#sourceFeatureSearch').fill('Run indoors');
 const setting=()=>page.locator('.source-feature').filter({has:page.locator('b',{hasText:'Run indoors'})}).locator('input[type=checkbox]');
 await importZip(original,'original.zip');await search();assert.equal(await setting().isChecked(),true);await setting().uncheck();
 const initial=await page.evaluate(()=>__recoveryQA.project().sourceEngine);
 assert.equal(initial.features['include/config.h::CAN_RUN_IN_BUILDINGS'],false);
 await page.evaluate(()=>__recoveryQA.persist());
 await page.locator('#closeDialog').click();
 await slowBoot(()=>page.reload({waitUntil:'load',timeout:60000}));
 await search();assert.equal(await setting().isChecked(),false);
 assert.deepEqual(await page.evaluate(()=>__recoveryQA.project().sourceEngine),initial);
 console.log('PASS slow cold boot retained queued source setting and exact attachment identity.');
 // Damage only this test browser's source manifest using real IndexedDB.
 await page.evaluate(async id=>new Promise((resolve,reject)=>{
  const tx=__recoveryQA.db().transaction('library','readwrite'),store=tx.objectStore('library'),req=store.get(id);
  tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
  req.onsuccess=()=>store.put({...req.result,chunkCount:-1});
 }),initial.archiveId);
 await page.reload({waitUntil:'commit'});await ready();
 assert.match(await page.locator('#sourceStatus').innerText(),/manifest is invalid.*Reattach the same source ZIP/);
 assert.deepEqual(await page.evaluate(()=>__recoveryQA.project().sourceEngine),initial);
 // A different archive cannot silently discard edits.
 const prompt=page.waitForEvent('dialog');await importZip(other,'different.zip');const dialog=await prompt;assert.match(dialog.message(),/different source archive/);await dialog.dismiss();
 await page.waitForFunction(()=>!__recoveryQA.source().state.busy);
 assert.deepEqual(await page.evaluate(()=>__recoveryQA.project().sourceEngine),initial);
 // The exact original is accepted without confirmation and restores editing.
 await importZip(original,'original.zip');await search();assert.equal(await setting().isChecked(),false);
 assert.deepEqual(await page.evaluate(()=>__recoveryQA.project().sourceEngine),initial);
 await page.evaluate(()=>__recoveryQA.persist());await page.reload({waitUntil:'commit'});await ready();await search();assert.equal(await setting().isChecked(),false);
 await page.locator('#sourceReviewQuick').click();
 const backup=page.waitForEvent('download');await page.locator('#sourceOriginalExport').click();
 const backupBytes=new Uint8Array(fs.readFileSync(await(await backup).path()));
 assert.ok(backupBytes.length<original.length/3);
 assert.match(await page.locator('#sourceStatus').innerText(),/Original source ZIP prepared \(\d+\.\d MB\)/);
 assert.deepEqual(await readSourceZip(backupBytes),files);
 const edited=page.waitForEvent('download');await page.locator('#sourceExport').click();
 const editedBytes=new Uint8Array(fs.readFileSync(await(await edited).path()));
 assert.ok(editedBytes.length<original.length/2);
 assert.match(await page.locator('#sourceStatus').innerText(),/Source ZIP prepared \(\d+\.\d MB\)/);
 const result=await readSourceZip(editedBytes);
 assert.match(sourceText(result.get('include/config.h')),/^\/\/#define CAN_RUN_IN_BUILDINGS/m);
 for(const [p,bytes] of files)if(p!=='include/config.h')assert.deepEqual(result.get(p),bytes,p);
 // An edit that arrives while the build helper is being read must not save a
 // stale export. Only the disposable test project is mutated by this fault.
 let releaseHelper,requestStarted;
 const helperPending=new Promise(r=>{requestStarted=r;}),helperRelease=new Promise(r=>{releaseHelper=r;});
 let unexpectedDownloads=0;page.on('download',()=>unexpectedDownloads++);
 await page.route('**/native-source/build-source-project.py',async route=>{requestStarted();await helperRelease;await route.continue();});
 await page.locator('#sourceExport').click();await helperPending;
 await page.evaluate(()=>{__recoveryQA.project().sourceEngine.features['include/config.h::CAN_RUN_IN_BUILDINGS']=true;});
 releaseHelper();
 await page.locator('#dialogError').filter({hasText:'Project changed during source export'}).waitFor({state:'visible'});
 await page.waitForFunction(()=>!__recoveryQA.source().state.busy);
 assert.equal(unexpectedDownloads,0);
 assert.equal(await page.evaluate(()=>__recoveryQA.project().sourceEngine.features['include/config.h::CAN_RUN_IN_BUILDINGS']),true);
 assert.deepEqual(errors,[]);
 console.log('PASS actual mobile original ZIP recovery after malformed IndexedDB manifest, cancel different source, retained queued setting, cold reopen, compact exact original backup and edited export, stale export refused.');
}finally{await browser?.close();server.close();}
