import {studioQAContext} from './qa-browser-fixture.mjs';
import fs from 'node:fs';import path from 'node:path';import http from 'node:http';import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(path.resolve(process.env.MAP_STUDIO_QA_RUNTIME,'package.json')),{chromium}=require('playwright');
const root=path.resolve('dist'),rom=process.env.PB_THROW_TEST_ROM;if(!rom)throw Error('Set PB_THROW_TEST_ROM to an authorised supported ROM.');
const html=`<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/sprite-mobile.css"></head><body><div id="dialogBody"></div><script type="module">
import {spriteWorkshop} from '/sprite-ui.js';
import {newProject} from '/model.js';
import {GbaMaps} from '/rom.js';
import {digestBytes} from '/playtest-core.js';
const project=newProject('Throwing test');const bytes=new Uint8Array(await (await fetch('/__rom')).arrayBuffer());const reader=new GbaMaps(bytes);const errors=[];
const api={project:()=>project,session:()=>({reader}),esc:s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;'),modal(t,h,submit,label){const body=document.querySelector('#dialogBody');body.innerHTML=h;if(submit){const b=document.createElement('button');b.textContent=label;b.onclick=submit;body.append(b);}},change:fn=>fn(),saveProject:fn=>fn(),toast(){},error:e=>{errors.push(e.message);console.error(e);},save:async(blob,name)=>{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();}};
const sprite=spriteWorkshop(api);globalThis.__throwQA={project:()=>project,sprites:()=>sprite,errors};await sprite.open({kind:'throw',id:0,side:'front'});globalThis.__ready=true;
</script></body></html>`;
const server=http.createServer((req,res)=>{const name=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';if(name==='assets/private-sprite-library.json'){res.setHeader('Content-Type','application/json');res.end('null');return;}if(name==='index.html'){res.setHeader('Content-Type','text/html');res.end(html);return;}if(name==='__rom'){res.setHeader('Content-Type','application/octet-stream');res.end(fs.readFileSync(rom));return;}const p=path.resolve(root,decodeURIComponent(name));if(!p.startsWith(root+path.sep)||!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',({'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.png':'image/png','.wasm':'application/wasm'})[path.extname(p)]||'application/octet-stream');const b=fs.readFileSync(p);res.end(b);});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({executablePath:process.env.MAP_STUDIO_CHROMIUM,headless:true,args:['--no-sandbox','--disable-dev-shm-usage',...(process.env.PB_THROW_SERVERLESS?['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--single-process']:[])]});const ctx=await studioQAContext(browser,{viewport:{width:412,height:915},isMobile:true,hasTouch:true,serviceWorkers:'block',acceptDownloads:true});const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
try{
await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>globalThis.__ready,{},{timeout:30000});console.log('loaded',await page.evaluate(()=>__throwQA.errors));
await page.locator('#throwFrameBar').waitFor({state:'visible'});assert.ok([4,5].includes(await page.locator('#spriteFrame option').count()));await page.locator('#spriteFrame').selectOption('0');
assert.equal(await page.locator('#throwNextFrame').isVisible(),true);if(process.env.PB_THROW_SCREENSHOTS)await page.screenshot({path:path.join(process.env.PB_THROW_SCREENSHOTS,'throw-mobile.png')});
await page.getByRole('button',{name:'Trace',exact:true}).click();await page.locator('#throwTemplate').selectOption('1');assert.equal(await page.locator('#throwGhost').isChecked(),true);
const before=await page.evaluate(()=>Array.from(__throwQA.sprites().state.record.frames[0]));
await page.locator('#throwBlank').click();assert.ok(await page.evaluate(()=>__throwQA.sprites().state.pixels.every(x=>x===0)));
await page.getByRole('button',{name:'Done',exact:true}).click();
if(process.env.PB_THROW_SCREENSHOTS)await page.screenshot({path:path.join(process.env.PB_THROW_SCREENSHOTS,'throw-ghost.png')});
// Ghost is visible on editing canvas but not actual preview.
const proof=await page.evaluate(()=>{const c=document.querySelector('#spriteCanvas'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;return [...d].some((x,i)=>i%4===3&&x>0&&x<255);});assert.equal(proof,true);
await page.getByRole('button',{name:'File',exact:true}).click();const download=page.waitForEvent('download');await page.locator('#spriteExport').click();const file=await download;const filename=await file.path();
const ghostExport=await page.evaluate(async data=>{const u=Uint8Array.from(atob(data),c=>c.charCodeAt(0)),bmp=await createImageBitmap(new Blob([u],{type:'image/png'}));const c=document.createElement('canvas');c.width=bmp.width;c.height=bmp.height;c.getContext('2d').drawImage(bmp,0,0);const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;return {w:c.width,h:c.height,opaque:[...d].filter((x,i)=>i%4===3&&x).length}},fs.readFileSync(filename).toString('base64'));assert.deepEqual(ghostExport,{w:64,h:64,opaque:0});
await page.getByRole('button',{name:'Done',exact:true}).click();await page.locator('#throwNextFrame').click();assert.equal(await page.locator('#spriteFrame').inputValue(),'1');
await page.getByRole('button',{name:'Trace',exact:true}).click();assert.equal(await page.locator('#throwTemplate').inputValue(),'1');assert.equal(await page.locator('#throwGhost').isChecked(),true);await page.locator('#throwCopy').click();assert.ok(await page.evaluate(()=>__throwQA.sprites().state.pixels.some(x=>x>0)));
await page.getByRole('button',{name:'Done',exact:true}).click();await page.locator('#throwPreviousFrame').click();assert.ok(await page.evaluate(()=>__throwQA.sprites().state.pixels.every(x=>x===0)));
await page.locator('#spriteUndo').click();assert.deepEqual(await page.evaluate(()=>Array.from(__throwQA.sprites().state.pixels)),before);
await page.getByRole('button',{name:'Trace',exact:true}).click();await page.locator('#throwCopyAll').click();await page.locator('#throwCancelCopyAll').click();assert.deepEqual(await page.evaluate(()=>Array.from(__throwQA.sprites().state.pixels)),before);
await page.getByRole('button',{name:'Trace',exact:true}).click();await page.locator('#throwCopyAll').click();await page.getByRole('button',{name:'Replace all poses',exact:true}).click();assert.ok(await page.evaluate(()=>__throwQA.sprites().state.pixels.some(x=>x>0)));assert.notDeepEqual(await page.evaluate(()=>Array.from(__throwQA.sprites().state.pixels)),before);
assert.deepEqual(await page.evaluate(()=>__throwQA.errors),[]);assert.deepEqual(errors,[]);console.log('PASS real ROM mobile UI: frame controls, template ghost, blank export excludes ghost, copy other pose, per-frame undo; screen captures.');
}finally{await browser.close();server.close();}
