import {studioQAPage} from './qa-browser-fixture.mjs';
// Mobile interaction against a synthetic reviewed fixture; no private ROM/source or assets.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {createRequire} from 'node:module';
import {readSourceZip} from '../dist/source-archive.js';
import {placementFixture,rewritePlacementQaModule} from './synthetic-trainer-placement-source.mjs';
const fixture=placementFixture(),{files,map}=fixture,root=path.resolve('dist');
const {chromium}=createRequire(path.join(process.env.MAP_STUDIO_QA_RUNTIME,'package.json'))('playwright');
const server=http.createServer((req,res)=>{
 const n=decodeURIComponent(new URL(req.url,'http://localhost').pathname.slice(1))||'index.html';
 if(n==='fixture.json'){res.setHeader('Content-Type','application/json');return res.end(JSON.stringify([...files].map(([k,v])=>[k,Buffer.from(v).toString('base64')])));}
 if(n==='assets/private-sprite-library.json'){res.setHeader('Content-Type','application/json');return res.end('null');}
 let f=path.resolve(root,n);if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);return res.end();}
 res.setHeader('Content-Type',({'.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.png':'image/png','.wasm':'application/wasm'})[path.extname(f)]||'application/octet-stream');
 const b=fs.readFileSync(f);if(n==='app.js')return res.end(b.toString()+'\nglobalThis.__trainerPreviewQA={source:()=>sourceTools,project:()=>project,events:()=>eventsUI};');
 if(n==='source-trainer-teams.js'||n==='source-trainer-placement.js')return res.end(rewritePlacementQaModule(n,b.toString(),fixture));res.end(b);
});
let browser;
try{
 await new Promise((resolve,reject)=>{server.on('error',reject);server.listen(0,'127.0.0.1',resolve);});
 browser=await chromium.launch({executablePath:process.env.MAP_STUDIO_CHROMIUM||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await studioQAPage(browser,{viewport:{width:412,height:915},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block',acceptDownloads:true});
 let errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('PAGEERROR',e.message);});page.on('requestfailed',r=>console.error('REQUEST FAILED',r.url(),r.failure()));page.on('console',m=>{if(m.type()==='error')console.error(m.text());});
 await page.goto('http://127.0.0.1:'+server.address().port);
 try{await page.waitForFunction(()=>globalThis.__trainerPreviewQA&&document.querySelector('#loading')?.hidden,{},{timeout:40000});}catch(e){console.error(await page.evaluate(()=>({qa:!!globalThis.__trainerPreviewQA,loading:document.querySelector('#loading')?.hidden,ready:document.readyState,health:typeof window.mapStudioHealth})));console.error((await page.locator('body').innerText()).slice(0,1000));throw e;}
 await page.locator('#closeDialog').click();
 await page.evaluate(async name=>{
  const {newMap}=await import('/model.js'),{setMovement}=await import('/world-model.js'),{addFieldObject}=await import('/field-model.js'),{sourceMapView}=await import('/decomp-project.js');
  const r=await(await fetch('/fixture.json')).json();
  await __trainerPreviewQA.source().attach(new Map(r.map(([p,b])=>[p,Uint8Array.from(atob(b),c=>c.charCodeAt(0))])),'Synthetic reviewed practice source');
  const v=sourceMapView(__trainerPreviewQA.source().state.files,name),p=__trainerPreviewQA.project(),m=newMap('Edited practice cave',v.width,v.height);
  m.sourceImport={name,primary:v.primaryTileset,secondary:v.secondaryTileset};
  // Original test-generated swatches exercise real map layers and HM art,
  // rather than asserting a map-data label which can pass without drawing.
  for(const [id,colour] of [['qa-preview-ground','#2da857'],['qa-preview-ledge','#c27c30'],['qa-preview-boulder','#ab34cf']]){
   const c=document.createElement('canvas');c.width=c.height=16;const g=c.getContext('2d');g.fillStyle=colour;g.fillRect(0,0,16,16);p.assets.push({id,name:id,width:16,height:16,tileSize:16,data:c.toDataURL('image/png')});
  }
  m.layers.ground.fill({a:'qa-preview-ground',sx:0,sy:0,size:16});
  m.layers.details[5*v.width+3]={a:'qa-preview-ledge',sx:0,sy:0,size:16};
  setMovement(m,3,5,{mode:'ledge_south',elevation:3});
  addFieldObject(m,'strength',4,4,{assetId:'qa-preview-boulder',name:'Strength boulder'});
  p.maps.push(m);p.activeMapId=m.id;globalThis.__previewMapBefore=JSON.stringify(m);
  __trainerPreviewQA.events().startCompiledTrainer();__trainerPreviewQA.events().tap(3,4);
 },map);
 await page.locator('#placementGrid[data-preview-artwork="Edited map artwork"]').waitFor({timeout:40000});
 const canvas=page.locator('#placementGrid');
 await page.locator('#placementFace').selectOption('up');await page.locator('#placementWalkability').uncheck();
 const sample=await canvas.evaluate(c=>{const k=c.width/10,g=c.getContext('2d');const read=(x,y)=>Array.from(g.getImageData(x*k+2,y*k+k-3,1,1).data);return [read(1,1),read(4,4),read(3,5)];});
 assert.deepEqual(sample,[[45,168,87,255],[171,52,207,255],[194,124,48,255]],'actual ground, field boulder and detail-layer ledge artwork');
 await page.locator('#placementDrawSight').click();assert.equal(await page.locator('#placementDrawSight').getAttribute('aria-pressed'),'true');
 const tap=async(x,y)=>{await canvas.evaluate(el=>el.scrollIntoView({block:'center',inline:'nearest'}));const r=await canvas.boundingBox(),px=r.x+(x+.5)*r.width/10,py=r.y+(y+.5)*r.height/10;const hit=await page.evaluate(({px,py})=>document.elementFromPoint(px,py)?.id,{px,py});assert.equal(hit,'placementGrid','sight tap must reach actual canvas');await page.touchscreen.tap(px,py);await page.waitForTimeout(100);};
 await canvas.scrollIntoViewIfNeeded();await tap(5,4);assert.equal(await page.locator('#placementSight').inputValue(),'2');assert.equal(await page.locator('#placementFace').inputValue(),'right');assert.match(await page.locator('#placementGridHint').innerText(),/Blocked: 4,4 · Strength boulder/);
 await tap(3,6);assert.equal(await page.locator('#placementFace').inputValue(),'down');assert.match(await page.locator('#placementGridHint').innerText(),/Blocked: 3,5 · Ledge/);
 await tap(4,5);assert.match(await page.locator('#placementGridHint').innerText(),/not diagonal/);assert.equal(await page.locator('#placementSight').inputValue(),'2');assert.equal(await page.locator('#placementFace').inputValue(),'down');
 await tap(3,2);assert.equal(await page.locator('#placementFace').inputValue(),'up');assert.equal(await page.locator('#placementSight').inputValue(),'2');assert.equal(await canvas.getAttribute('data-preview-blocked'),'');
 const screenshots=process.env.MAP_STUDIO_SCREENSHOTS;if(screenshots){fs.mkdirSync(screenshots,{recursive:true});await page.locator('#placementDrawSight').scrollIntoViewIfNeeded();await page.screenshot({path:path.join(screenshots,'source-trainer-preview-4.89.0-draft.png')});}
 // The integrated paired trainer's map controls must update only the selected actor
 // and persist the map-drawn values in the recoverable trainer draft.
 await page.locator('#placementBattleMode').selectOption('paired');
 assert.match(await canvas.getAttribute('data-preview-partner-blocked'),/Strength/);
 await page.locator('#placementDrawSight').click();
 await page.locator('#placementMovePartner').check();await tap(2,4);
 assert.equal(await page.locator('#placementPartnerX').inputValue(),'2');
 assert.equal(await page.locator('#placementX').inputValue(),'3');
 await page.locator('#placementDrawSight').click();await tap(2,2);
 assert.equal(await page.locator('#placementPartnerFace').inputValue(),'up');
 assert.equal(await page.locator('#placementPartnerSight').inputValue(),'2');
 assert.equal(await canvas.getAttribute('data-preview-target'),'partner');
 assert.equal(await canvas.getAttribute('data-preview-partner-blocked'),'');
 const persisted=await page.evaluate(async()=>{const {readTrainerPlacementDraft}=await import('/source-trainer-placement-draft.js');return readTrainerPlacementDraft(__trainerPreviewQA.project()).draft;});
 assert.deepEqual([persisted.x,persisted.y,persisted.facing,persisted.sight],[3,4,'up',2]);
 assert.deepEqual([persisted.partner.x,persisted.partner.y,persisted.partner.facing,persisted.partner.sight],[2,4,'up',2]);
 await page.locator('#placementBattleMode').selectOption('single');
 await page.locator('#placementRemove').click();
 await page.locator('#placementClass').selectOption('Hiker');await page.locator('#placementName').fill('Grid');await page.locator('#placementIntro').fill('Ready?');await page.locator('#placementDefeat').fill('Well done!');await page.locator('#placementPost').fill('Thanks!');
 await page.locator('#placementQueue').click();await page.waitForFunction(()=>__trainerPreviewQA.project().sourceEngine.sourceTrainerPlacements?.entries.length===1);
 assert.equal(await page.evaluate(()=>JSON.stringify(__trainerPreviewQA.project().maps.find(m=>m.name==='Edited practice cave'))===__previewMapBefore),true,'preview must not alter editable map');
 await page.locator('#sourceTrainerBackToMap').click();await page.locator('#exportButton').click();await page.locator('#exportAttachedSource').click();await page.locator('#sourceExport').waitFor({timeout:40000});
 const [download]=await Promise.all([page.waitForEvent('download',{timeout:60000}),page.locator('#sourceExport').click()]);
 const out=await readSourceZip(new Uint8Array(fs.readFileSync(await download.path())));
 const j=JSON.parse(new TextDecoder().decode(out.get('data/maps/'+map+'/map.json')));
 assert.equal(j.object_events.length,1);assert.equal(j.object_events[0].movement_type,'MOVEMENT_TYPE_FACE_UP');assert.equal(j.object_events[0].trainer_sight_or_berry_tree_id,'2');assert.equal(j.object_events[0].x,3);assert.equal(j.object_events[0].y,4);
 const block='data/layouts/'+map+'/map.bin';assert.deepEqual(out.get(block),files.get(block),'preview does not export unrelated edited canvas artwork or native blocks');
 await page.evaluate(async rows=>{await __trainerPreviewQA.source().attach(new Map(rows.map(([p,b])=>[p,Uint8Array.from(atob(b),c=>c.charCodeAt(0))])),'Reimported trainer sight source',{confirmReplace:()=>true});await __trainerPreviewQA.source().open('sourceTrainerPlacement');},[...out].map(([p,b])=>[p,Buffer.from(b).toString('base64')]));await page.locator('#placementMap').waitFor({timeout:30000});assert.equal(await page.evaluate(()=>__trainerPreviewQA.project().sourceEngine.sourceTrainerPlacements),undefined);
 assert.deepEqual(errors,[]);console.log('PASS mobile map-art trainer preview exact ground/HM/ledge pixels, cardinal sightline tap and source ZIP round trip; editable map unchanged.');
}finally{await browser?.close();server.close();}
