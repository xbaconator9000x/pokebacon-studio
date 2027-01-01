import {studioQAContext} from './qa-browser-fixture.mjs';
import fs from 'node:fs';import path from 'node:path';import http from 'node:http';import assert from 'node:assert/strict';import {createRequire} from 'node:module';
const runtime=process.env.MAP_STUDIO_QA_RUNTIME||'/opt/codex/runtimes/codex-primary-runtime/dependencies/node';
const {chromium}=createRequire(path.resolve(runtime,'package.json'))('playwright'),root=path.resolve('dist');
const html=`<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/sprite-mobile.css"></head><body><dialog id="dialog"><form><header>Sprite workshop</header><div id="dialogBody"></div><footer id="dialogFooter"></footer></form></dialog><script type="module">
import {spriteWorkshop} from '/sprite-ui.js';import {newProject,validateProject} from '/model.js';import {makeSpriteGroup,mergeLayers} from '/sprite-workbench.js';import {ProjectStore,readProject,PARTS_STORE} from '/project-store.js';
const request=indexedDB.open('sprite-selection-browser-fixture',1);request.onupgradeneeded=()=>{const db=request.result;db.createObjectStore('projects',{keyPath:'id'});db.createObjectStore(PARTS_STORE,{keyPath:'id'});};
const db=await new Promise((ok,no)=>{request.onsuccess=()=>ok(request.result);request.onerror=()=>no(request.error);});
const store=new ProjectStore(db),savedId=localStorage.getItem('fixture-id');let project=savedId?await readProject(db,savedId):null;
if(!project){project=newProject('Selection fixture');const g=makeSpriteGroup('Test tile',{tile:[16,16,1]}),p=g.views.tile.frames[0];p[17]=2;p[33]=3;p[34]=4;p[86]=7;p[137]=6;project.spriteStudio={version:1,groups:[g],palettes:[],drafts:{}};localStorage.setItem('fixture-id',project.id);await store.save(project);}
let queue=Promise.resolve();const errors=[],notices=[];
const saveProject=fn=>{fn();const copy=structuredClone(project);queue=queue.then(()=>store.save(copy)).catch(e=>errors.push(e.message));};
const api={project:()=>project,session:()=>null,esc:s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;'),modal(_t,h,submit,label){document.querySelector('#dialogBody').innerHTML=h;const footer=document.querySelector('#dialogFooter');footer.replaceChildren();if(submit){const b=document.createElement('button');b.type='button';b.textContent=label||'Save';b.onclick=()=>submit();footer.append(b);}},saveProject,change:saveProject,toast:s=>notices.push(s),error:e=>errors.push(e.message||String(e)),ensureImage:()=>Promise.reject(Error('Unexpected reference')),asset:()=>null,save:async(blob,name)=>{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();}};
document.querySelector('#dialog').showModal();const editor=spriteWorkshop(api);await editor.open({kind:'custom',id:project.spriteStudio.groups[0].id,side:'tile'});
globalThis.__spriteQA={editor,project,errors,notices,flush:()=>queue,validate:()=>validateProject(project,[]),flat:()=>mergeLayers(editor.state.layers,editor.state.record.width*editor.state.record.height)};window.ready=true;
</script></body></html>`;
const server=http.createServer((req,res)=>{const name=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';if(name==='index.html'){res.setHeader('Content-Type','text/html');return res.end(html);}const p=path.resolve(root,name);if(!p.startsWith(root+path.sep)||!fs.existsSync(p)||!fs.statSync(p).isFile())return res.writeHead(404).end();res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png'})[path.extname(p)]||'application/octet-stream');fs.createReadStream(p).pipe(res);});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({executablePath:process.env.MAP_STUDIO_CHROMIUM||'/usr/bin/chromium',headless:true,args:process.env.MAP_STUDIO_SERVERLESS_CHROMIUM==='1'?['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--single-process','--no-zygote']:['--disable-dev-shm-usage']});
try{
 const context=await studioQAContext(browser,{viewport:{width:412,height:915},hasTouch:true,isMobile:true,deviceScaleFactor:1,acceptDownloads:true});
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>{errors.push(e.message);console.log('PAGE ERROR',e.message);});page.on('console',m=>{if(m.type()==='error')console.log('CONSOLE ERROR',m.text());});
 await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>window.ready);await page.locator('.sprite-mobile-shell').waitFor({state:'visible'});
 const cdp=await context.newCDPSession(page),at=(x,y)=>y*16+x;
 const state=()=>page.evaluate(()=>({pixels:[...__spriteQA.editor.state.pixels],selection:__spriteQA.editor.state.selection,history:__spriteQA.editor.state.history.length,layers:structuredClone(__spriteQA.editor.state.layers),flat:__spriteQA.flat(),mode:__spriteQA.editor.state.pasteMode,record:[...__spriteQA.project.spriteStudio.groups[0].views.tile.frames[0]]}));
 const pos=async(x,y,id=1)=>{const b=await page.locator('#spriteCanvas').boundingBox();return{x:b.x+(x+.5)*b.width/16,y:b.y+(y+.5)*b.height/16,id};};
 const touch=async(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points});
 const drag=async(x1,y1,x2,y2)=>{await touch('touchStart',[await pos(x1,y1)]);await touch('touchMove',[await pos(x2,y2)]);await touch('touchEnd',[]);};
 const tap=async(x,y)=>{await touch('touchStart',[await pos(x,y)]);await touch('touchEnd',[]);};
 const tools=()=>page.locator('.sprite-mobile-rail').getByRole('button',{name:'Tools',exact:true}).click();
 const closeSheet=()=>page.locator('.sprite-mobile-sheet-close').click();
 await page.locator('[data-sprite-tool=select]').click();const original=(await state()).record;
 await drag(1,1,2,2);assert.deepEqual((await state()).selection,{x:1,y:1,w:2,h:2});
 await drag(1,1,5,5);let moved=await state();assert.equal(moved.record[at(1,1)],0);assert.equal(moved.record[at(5,5)],2);assert.equal(moved.record[at(6,5)],7);assert.equal(moved.record[at(5,6)],3);assert.equal(moved.record[at(6,6)],4);
 assert.equal(moved.history,1);await page.locator('#spriteUndo').click();assert.deepEqual((await state()).record,original);await page.locator('#spriteRedo').click();assert.deepEqual((await state()).record,moved.record);await page.locator('#spriteUndo').click();
 // Copy the restored rectangle, then paste by tapping the intended destination.
 await tools();await page.locator('#spriteCopy').click();await page.locator('#spritePaste').click();assert.equal((await state()).mode.asLayer,false);assert.deepEqual((await state()).record,original);await tap(8,8);
 const pasted=await state();assert.equal(pasted.record[at(8,8)],2);assert.equal(pasted.record[at(9,8)],6);assert.equal(pasted.record[at(8,9)],3);assert.equal(pasted.record[at(9,9)],4);assert.equal(pasted.history,1);
 await page.locator('#spriteUndo').click();assert.deepEqual((await state()).record,original);
 // A second touch cancels any direct-move preview before pinching and doesn't save.
 const prePinch=await state();await touch('touchStart',[await pos(1,1)]);await touch('touchMove',[await pos(3,3)]);await touch('touchStart',[await pos(3,3),await pos(9,9,2)]);await touch('touchMove',[await pos(2,2),await pos(10,10,2)]);await touch('touchEnd',[]);const pinched=await state();assert.deepEqual(pinched.record,prePinch.record);assert.deepEqual(pinched.selection,prePinch.selection);assert.equal(pinched.history,prePinch.history);
 // Clipboard layer is a drawing-only layer; underlying base is retained.
 await tools();await page.locator('#spritePasteLayer').click();assert.equal((await state()).mode.asLayer,true);await tap(8,8);
 const layered=await state();assert.equal(layered.layers.length,2);assert.equal(layered.layers[1].name,'Pasted pixels');assert.deepEqual(layered.layers[0].pixels,original);assert.deepEqual(layered.record,pasted.record);
 await page.locator('#spriteUndo').click();assert.equal((await state()).layers.length,1);assert.deepEqual((await state()).record,original);await page.locator('#spriteRedo').click();assert.deepEqual((await state()).record,layered.record);
 await page.locator('.sprite-mobile-rail').getByRole('button',{name:'Layers',exact:true}).click();await page.locator('[data-layer-visible="1"]').uncheck();assert.deepEqual((await state()).record,original);await page.locator('[data-layer-visible="1"]').check();await closeSheet();
 // Locked layer may be copied but cannot be moved/cut.
 await page.locator('.sprite-mobile-rail').getByRole('button',{name:'Layers',exact:true}).click();await page.locator('[data-layer-locked="1"]').check();await closeSheet();
 const locked=await state();await drag(8,8,10,10);assert.deepEqual((await state()).record,locked.record);await tools();await page.locator('#spriteCut').click();assert.deepEqual((await state()).record,locked.record);await closeSheet();
 await page.evaluate(async()=>{await __spriteQA.flush();__spriteQA.validate();});assert.deepEqual(await page.evaluate(()=>__spriteQA.errors),[]);
 await page.reload();await page.waitForFunction(()=>window.ready);const cold=await state();assert.deepEqual(cold.layers,locked.layers);assert.deepEqual(cold.record,locked.record);assert.deepEqual(cold.flat,cold.record);
 assert.deepEqual(errors,[]);console.log('PASS 412px actual Sprite Workshop touch selection, direct move, transparent paste, paste-as-layer, undo/redo, two-finger cancel, locked layer, flattened data and cold IndexedDB reopen.');
}finally{await browser.close();await new Promise(r=>server.close(r));}
