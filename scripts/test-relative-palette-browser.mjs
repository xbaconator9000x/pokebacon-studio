import {studioQAContext} from './qa-browser-fixture.mjs';
import fs from 'node:fs';import path from 'node:path';import http from 'node:http';import assert from 'node:assert/strict';import {createRequire} from 'node:module';
const runtime=process.env.MAP_STUDIO_QA_RUNTIME||'/opt/codex/runtimes/codex-primary-runtime/dependencies/node';
const {chromium}=createRequire(path.resolve(runtime,'package.json'))('playwright'),root=path.resolve('dist');
const html=`<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/sprite-mobile.css"></head><body><dialog id="dialog"><form><header>Sprite workshop</header><div id="dialogBody"></div><footer id="dialogFooter"></footer></form></dialog><script type="module">
import {spriteWorkshop} from '/sprite-ui.js';import {newProject,validateProject} from '/model.js';import {makeSpriteGroup,mergeLayers} from '/sprite-workbench.js';import {ProjectStore,readProject,PARTS_STORE} from '/project-store.js';
const request=indexedDB.open('sprite-relative-palette-fixture',1);request.onupgradeneeded=()=>{const db=request.result;db.createObjectStore('projects',{keyPath:'id'});db.createObjectStore(PARTS_STORE,{keyPath:'id'});};
const db=await new Promise((ok,no)=>{request.onsuccess=()=>ok(request.result);request.onerror=()=>no(request.error);});
const store=new ProjectStore(db),savedId=localStorage.getItem('fixture-id');let project=savedId?await readProject(db,savedId):null;
if(!project){project=newProject('Relative palette fixture');const g=makeSpriteGroup('Test tile',{tile:[16,16,1]}),p=g.views.tile.frames[0];p[17]=2;p[33]=3;p[34]=4;p[86]=7;p[137]=6;project.spriteStudio={version:1,groups:[g],palettes:[],drafts:{}};localStorage.setItem('fixture-id',project.id);await store.save(project);}
let queue=Promise.resolve();const errors=[],notices=[],exports=[];
const saveProject=fn=>{fn();const copy=structuredClone(project);queue=queue.then(()=>store.save(copy)).catch(e=>errors.push(e.message));};
const api={project:()=>project,session:()=>null,esc:s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;'),modal(_t,h,submit,label){document.querySelector('#dialogBody').innerHTML=h;const footer=document.querySelector('#dialogFooter');footer.replaceChildren();if(submit){const b=document.createElement('button');b.type='button';b.textContent=label||'Save';b.onclick=()=>submit();footer.append(b);}},saveProject,change:saveProject,toast:s=>notices.push(s),error:e=>errors.push(e.message||String(e)),ensureImage:()=>Promise.reject(Error('Unexpected reference')),asset:()=>null,save:async(blob,name)=>{exports.push({blob,name});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();}};
document.querySelector('#dialog').showModal();const editor=spriteWorkshop(api);await editor.open({kind:'custom',id:project.spriteStudio.groups[0].id,side:'tile'});
globalThis.__spriteQA={editor,project,errors,notices,exports,flush:()=>queue,validate:()=>validateProject(project,[]),flat:()=>mergeLayers(editor.state.layers,editor.state.record.width*editor.state.record.height)};window.ready=true;
</script></body></html>`;
const server=http.createServer((req,res)=>{const name=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';if(name==='index.html'){res.setHeader('Content-Type','text/html');return res.end(html);}const p=path.resolve(root,name);if(!p.startsWith(root+path.sep)||!fs.existsSync(p)||!fs.statSync(p).isFile())return res.writeHead(404).end();res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png'})[path.extname(p)]||'application/octet-stream');fs.createReadStream(p).pipe(res);});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({executablePath:process.env.MAP_STUDIO_CHROMIUM||'/usr/bin/chromium',headless:true,args:process.env.MAP_STUDIO_SERVERLESS_CHROMIUM==='1'?['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--single-process','--no-zygote']:['--disable-dev-shm-usage']});
try{
 const context=await studioQAContext(browser,{viewport:{width:412,height:915},hasTouch:true,isMobile:true,deviceScaleFactor:1,acceptDownloads:true});
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>{errors.push(e.message);console.log('PAGE ERROR',e.message);});page.on('console',m=>{if(m.type()==='error')console.log('CONSOLE ERROR',m.text());});
 await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>window.ready);await page.locator('.sprite-mobile-shell').waitFor({state:'visible'});

 const state=()=>page.evaluate(()=>({palette:[...__spriteQA.editor.state.palette],normal:[...__spriteQA.project.spriteStudio.groups[0].normal],shiny:[...__spriteQA.project.spriteStudio.groups[0].shiny],pixels:__spriteQA.flat(),history:__spriteQA.editor.state.history.length}));
 const open=async()=>{await page.locator('.sprite-mobile-rail').getByRole('button',{name:'Colours',exact:true}).click();await page.locator('#spriteMultiColour').click();await page.locator('#relativeSwatches').waitFor({state:'visible'});};
 const set=async(id,value)=>page.locator('#relative-'+id).evaluate((e,value)=>{e.value=value;e.dispatchEvent(new Event('input',{bubbles:true}));},value);
 const original=await state();
 await open();await page.locator('#relativeClear').click();await page.locator('[data-relative-swatch="2"]').click();await page.locator('[data-relative-swatch="5"]').click();await set('brightness',10);await set('hue',20);
 assert.equal(await page.locator('#relativeCount').innerText(),'2 of 15 colours selected');
 assert.equal(await page.locator('[data-relative-swatch="0"]').isDisabled(),true);
 assert.deepEqual(await state(),original);
 await page.locator('#relativeReset').click();assert.equal(await page.locator('#relative-brightness').inputValue(),'0');
 await set('brightness',10);await set('hue',20);await page.locator('#relativeCancel').click();assert.deepEqual(await state(),original);
 await open();await page.locator('#relativeClear').click();await page.locator('[data-relative-swatch="2"]').click();await page.locator('[data-relative-swatch="5"]').click();await set('brightness',10);await set('hue',20);
 const expected=await page.evaluate(async()=>{const {relativePalette}=await import('/colour-picker.js');return relativePalette(__spriteQA.editor.state.palette,[2,5],{brightness:10,hue:20});});
 await page.locator('#dialogFooter').getByRole('button',{name:'Apply adjustments'}).click();
 const changed=await state();assert.deepEqual(changed.palette,expected);assert.deepEqual(changed.normal,expected);assert.deepEqual(changed.shiny,original.shiny);assert.deepEqual(changed.pixels,original.pixels);assert.equal(changed.history,original.history+1);
 assert.notEqual(changed.palette[2],changed.palette[5]);assert.equal(changed.palette[0],original.palette[0]);assert.equal(changed.palette[3],original.palette[3]);
 await page.locator('#spriteUndo').click();assert.deepEqual((await state()).palette,original.palette);await page.locator('#spriteRedo').click();assert.deepEqual((await state()).palette,expected);
 await open();await page.locator('#relativeSelectAll').click();assert.equal(await page.locator('#relativeCount').innerText(),'15 of 15 colours selected');await page.locator('#relativeClear').click();await set('contrast',35);
 const contrasted=await page.evaluate(async()=>{const {relativePalette}=await import('/colour-picker.js');return relativePalette(__spriteQA.editor.state.palette,[],{contrast:35});});
 await page.locator('#dialogFooter').getByRole('button',{name:'Apply adjustments'}).click();assert.deepEqual((await state()).palette,contrasted);
 await page.evaluate(async()=>{await __spriteQA.flush();__spriteQA.validate();});
 await page.reload();await page.waitForFunction(()=>window.ready);const cold=await state();assert.deepEqual(cold.palette,contrasted);assert.deepEqual(cold.pixels,original.pixels);
 await page.locator('.sprite-mobile-rail').getByRole('button',{name:'File',exact:true}).click();
 const download=page.waitForEvent('download');await page.locator('#spriteExport').click();await download;
 const encoded=await page.evaluate(async()=>{const e=__spriteQA.exports.at(-1),image=await createImageBitmap(e.blob),c=document.createElement('canvas');c.width=image.width;c.height=image.height;const ctx=c.getContext('2d');ctx.drawImage(image,0,0);return {size:[image.width,image.height],rgba:[...ctx.getImageData(0,0,image.width,image.height).data]};});
 assert.deepEqual(encoded.size,[16,16]);for(let i=0;i<256;i++){const index=original.pixels[i],rgb=contrasted[index].slice(1).match(/../g).map(v=>parseInt(v,16));assert.equal(encoded.rgba[i*4+3],index?255:0);if(index)assert.deepEqual(encoded.rgba.slice(i*4,i*4+3),rgb);}
 assert.deepEqual(await page.evaluate(()=>__spriteQA.errors),[]);assert.deepEqual(errors,[]);
 console.log('PASS actual mobile relative selection, individual deltas, preview/reset/cancel, global contrast, index/shiny preservation, undo/redo, cold IndexedDB and PNG RGB/alpha.');
}finally{await browser.close();await new Promise(r=>server.close(r));}
