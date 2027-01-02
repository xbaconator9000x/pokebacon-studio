import {studioQAPage} from './qa-browser-fixture.mjs';
import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import http from 'node:http';import {createRequire} from 'node:module';import {readSourceZip} from '../dist/source-archive.js';import {trainerPartyFixture,rewriteTrainerPartyFixture} from './synthetic-trainer-party-source.mjs';
const fixture=trainerPartyFixture(),{files,map}=fixture,root=path.resolve('dist'),{chromium}=createRequire(path.join(process.env.MAP_STUDIO_QA_RUNTIME,'package.json'))('playwright');
const mp='data/maps/'+map+'/map.json',original=JSON.parse(new TextDecoder().decode(files.get(mp)));original.object_events.push({type:'object',local_id:'LOCALID_PRACTICE_NPC',graphics_id:'OBJ_EVENT_GFX_HIKER_FRLG',x:7,y:7,elevation:3,movement_type:'MOVEMENT_TYPE_FACE_UP',movement_range_x:0,movement_range_y:0,trainer_type:'TRAINER_TYPE_NONE',trainer_sight_or_berry_tree_id:'0',script:'0x0',flag:'0'});files.set(mp,new TextEncoder().encode(JSON.stringify(original)));
const server=http.createServer((req,res)=>{const n=decodeURIComponent(new URL(req.url,'http://localhost').pathname.slice(1))||'index.html';if(n==='fixture.json'){res.setHeader('Content-Type','application/json');return res.end(JSON.stringify([...files].map(([k,v])=>[k,Buffer.from(v).toString('base64')])));}if(n==='assets/private-sprite-library.json'){res.setHeader('Content-Type','application/json');return res.end('null');}let f=path.resolve(root,n);if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);return res.end();}res.setHeader('Content-Type',({'.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.png':'image/png','.wasm':'application/wasm'})[path.extname(f)]||'application/octet-stream');let b=fs.readFileSync(f);if(n==='app.js')return res.end(b.toString()+'\nglobalThis.__trainerQA={source:()=>sourceTools,project:()=>project,undo,redo,openWorkspace,persist,modal};');if(n.startsWith('source-trainer-')&&n.endsWith('.js'))return res.end(rewriteTrainerPartyFixture(n,b.toString(),fixture));res.end(b);});let browser;
try{await new Promise(r=>server.listen(0,'127.0.0.1',r));browser=await chromium.launch({executablePath:process.env.MAP_STUDIO_CHROMIUM||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});let page=await studioQAPage(browser,{viewport:{width:412,height:915},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block',acceptDownloads:true});let errors=[];page.on('pageerror',e=>{errors.push(e.message);console.log('PAGEERROR',e.message)});await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>globalThis.__trainerQA&&document.querySelector('#loading')?.hidden,{},{timeout:40000});await page.locator('#closeDialog').click();await page.evaluate(async()=>{const r=await(await fetch('/fixture.json')).json();await __trainerQA.source().attach(new Map(r.map(([p,b])=>[p,Uint8Array.from(atob(b),c=>c.charCodeAt(0))])),'Synthetic reviewed practice source');await __trainerQA.source().open('maps');});await page.locator('#sourceMapAddTrainer').click();await page.locator('#placementMap').waitFor({timeout:30000});const screenshots=process.env.MAP_STUDIO_SCREENSHOTS;

 await page.locator('#placementName').fill('Practice');await page.locator('#placementX').fill('3');await page.locator('#placementY').fill('4');await page.locator('#placementFace').selectOption('down');for(const [id,t] of [['placementIntro','Ready?'],['placementDefeat','Well done!'],['placementPost','Thank you!']])await page.locator('#'+id).fill(t);
 await page.locator('#placementClassType').selectOption('new');await page.locator('#placementClassName').fill('Trail Scout');await page.locator('#placementClassMoney').fill('13');
 await page.locator('[data-placement-species="0"]').selectOption('SPECIES_PRACTICEFOX');
 await page.locator('[data-placement-level="0"]').fill('7');await page.locator('#placementMembers details summary').click();
 const moved=page.locator('[data-party-moves="0"]');
 assert.equal(await moved.locator('[data-party-mode]').inputValue(),'level');
 assert.match(await moved.innerText(),/Classic: Quick Hop.*Modern: Quick Hop, Test Splash/s);
 await page.locator('[data-party-stats="0"] [data-party-stat="ivs"][data-party-stat-index="0"]').fill('31');
 await page.locator('[data-party-stats="0"] [data-party-stat="evs"][data-party-stat-index="1"]').fill('252');
 await moved.locator('[data-party-mode]').selectOption('custom');await moved.locator('details').first().locator('summary').click();
 const label = moved.locator('[data-party-move-option="MOVE_TEST_SPLASH"]');
 assert.match(await label.innerText(),/Lv 8 · Classic.*Lv 4 · Modern.*TM01/s);
 assert.match(await label.innerText(),/Water · Special.*A small splash hits the target.*Acc 95 · PP 20.*Power.*45/s);
 assert.match(await moved.locator('[data-party-move-option="MOVE_TUTOR_DEMO"]').innerText(),/Tutor/);
 assert.match(await moved.locator('[data-party-move-option="MOVE_EGG_DEMO"]').innerText(),/Egg move/);
 assert.equal(await moved.locator('[data-party-move-option="MOVE_STRANGE_DEMO"]').count(),0);
 const search=moved.locator('details').first().locator('input[type=search]');
 await search.fill('water special');assert.equal(await label.count(),1);
 await search.fill('test splash');assert.equal(await moved.locator('[data-party-move-option="MOVE_TEST_SPLASH"]').count(),1);assert.equal(await moved.locator('[data-party-move-option="MOVE_EGG_DEMO"]').count(),0);
 await search.press('Enter');assert.equal(await page.locator('#dialog').evaluate(d=>d.open),true);assert.equal(await page.locator('#placementName').inputValue(),'Practice');
 await search.fill('missing demo');assert.match(await moved.locator('[data-move-results]').first().innerText(),/No matching moves/);
 await search.fill('tutor');await search.dispatchEvent('compositionend',{data:'tutor'});assert.equal(await moved.locator('[data-party-move-option="MOVE_TUTOR_DEMO"]').count(),1);
 await search.fill('');

 if(screenshots){fs.mkdirSync(screenshots,{recursive:true});await label.evaluate(e=>e.scrollIntoView({block:'center'}));await page.screenshot({path:path.join(screenshots,'trainer-move-methods-4.85.0-draft.png')});}
 await moved.locator('[data-party-nonstandard]').check();await moved.locator('details').first().locator('summary').click();
 assert.match(await moved.locator('[data-party-move-option="MOVE_STRANGE_DEMO"]').innerText(),/Non-standard/);
 await moved.locator('details').first().locator('input[type=search]').fill('strange demo');
 await moved.locator('details').first().locator('input[type=search]').press('Enter');assert.equal(await page.locator('#dialog').evaluate(d=>d.open),true);
 await moved.locator('[data-party-move-option="MOVE_STRANGE_DEMO"]').tap();assert.match(await moved.locator('details').first().locator(':scope > summary').innerText(),/Strange Demo/);
 await page.locator('#closeDialog').click();assert.equal(await page.locator('#dialog').evaluate(d=>d.open),false);
 await page.evaluate(()=>__trainerQA.openWorkspace('source'));await page.evaluate(()=>__trainerQA.source().open('features'));await page.locator('#sourceResumeTrainer').click();
 assert.equal(await page.locator('#placementName').inputValue(),'Practice');assert.equal(await page.locator('#placementClassName').inputValue(),'Trail Scout');assert.match(await moved.locator('details').first().locator(':scope > summary').textContent(),/Strange Demo/);
 await page.evaluate(()=>__trainerQA.persist());await page.reload();await page.waitForFunction(()=>globalThis.__trainerQA&&document.querySelector('#loading')?.hidden,{},{timeout:40000});
 if(await page.locator('#closeDialog').isVisible())await page.locator('#closeDialog').click();
 await page.evaluate(()=>__trainerQA.openWorkspace('source'));await page.locator('#sourceResumeTrainer').click({timeout:40000});
 assert.equal(await page.locator('#placementName').inputValue(),'Practice');assert.equal(await page.locator('[data-placement-level="0"]').inputValue(),'7');
 await page.locator('#placementMembers details').first().locator(':scope > summary').click();
 assert.match(await moved.locator('details').first().locator('summary').innerText(),/Strange Demo/);
 // Normal modal submissions are still permitted.
 await page.evaluate(()=>{window.ordinarySubmitted=0;__trainerQA.modal('Ordinary form','<input id="ordinaryText" type="text">',()=>{window.ordinarySubmitted++;});});
 await page.locator('#ordinaryText').fill('ordinary');await page.locator('#ordinaryText').press('Enter');assert.equal(await page.evaluate(()=>window.ordinarySubmitted),1);
 await page.evaluate(()=>__trainerQA.openWorkspace('source'));await page.evaluate(()=>__trainerQA.source().open('sourceTrainerPlacement'));
 assert.equal(await page.locator('#placementName').inputValue(),'Practice');

 await page.locator('#placementAdd').click();await page.locator('#placementQueue').click();
 await page.waitForFunction(()=>__trainerQA.project().sourceEngine.sourceTrainerPlacements?.entries.length===1);
 const plan=await page.evaluate(()=>__trainerQA.project().sourceEngine.sourceTrainerPlacements.entries[0]);
 assert.equal(plan.customClass.name,'Trail Scout');assert.equal(plan.customClass.money,13);assert.equal(plan.members[0].ivs[0],31);assert.equal(plan.members[0].evs[1],252);assert.deepEqual(plan.members[0].moves,['MOVE_STRANGE_DEMO']);assert.equal(plan.members[1].moves,undefined);
 await page.locator('#sourceReviewQuick').click();await page.locator('#sourceExport').waitFor({timeout:40000});
 const [download]=await Promise.all([page.waitForEvent('download',{timeout:60000}),page.locator('#sourceExport').click()]);
 const out=await readSourceZip(new Uint8Array(fs.readFileSync(await download.path()))),read=p=>new TextDecoder().decode(out.get(p)),header=read('src/data/trainers_pikayellow.h').split('[TRAINER_PB_CUSTOM_855]')[1];
 assert.match(header,/TRAINER_PARTY_EVS\(0, 252, 0, 0, 0, 0\)/);assert.match(header,/TRAINER_PARTY_IVS\(31, 0, 0, 0, 0, 0\)/);assert.equal((header.match(/\.moves =/g)||[]).length,1);assert.match(header,/MOVE_STRANGE_DEMO/);assert.match(header,/TRAINER_CLASS_PB_TRAIL_SCOUT/);
 assert.match(read('src/battle_main.c'),/TRAIL SCOUT/);
 await page.evaluate(async rows=>{await __trainerQA.source().attach(new Map(rows.map(([p,b])=>[p,Uint8Array.from(atob(b),c=>c.charCodeAt(0))])),'Reimported synthetic party tools source',{confirmReplace:()=>true});await __trainerQA.source().open('sourceTrainerPlacement');},[...out].map(([p,b])=>[p,Buffer.from(b).toString('base64')]));
 await page.locator('#placementMap').waitFor({timeout:30000});assert.match(await page.locator('#placementClassType').innerText(),/Trail Scout/);assert.deepEqual(errors,[]);
 console.log('PASS actual 412px source Trainer Workshop: class authoring, default moves, level/TM/tutor/egg right labels, non-standard move, IV/EV, export and class retrieval on reattach.');
}finally{await browser?.close();server.close();}
