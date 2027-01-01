import {studioQAContext} from './qa-browser-fixture.mjs';
// Runs the actual editor modules/CSS with synthetic, non-game fixtures.
// Instrumentation exists only in the HTTP test response, never in the APK.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const runtime=process.env.MAP_STUDIO_QA_RUNTIME;
if(!runtime)throw Error('Set MAP_STUDIO_QA_RUNTIME to the installed QA dependencies.');
const require=createRequire(path.resolve(runtime,'package.json')),{chromium}=require('playwright');
const candidateRoot=path.resolve('dist');let root=process.env.PB_UPGRADE_OLD_DIST?path.resolve(process.env.PB_UPGRADE_OLD_DIST):candidateRoot;const screens=path.resolve(process.env.MAP_STUDIO_SCREENSHOTS||'/tmp/pokebacon-release-screens');fs.mkdirSync(screens,{recursive:true});
const hook='\nglobalThis.__releaseQA={project:()=>project,sprites:()=>spriteTools,abilities:()=>abilityTools,events:()=>eventsUI,story:()=>storyTools,presentation:()=>presentationTools,source:()=>sourceTools,projectMenu,workspaceMenu,openWorkspace,persist,brush:()=>brush,map:()=>m(),paintAt,activeLayer:()=>activeLayer,change,undo,redo,modal,esc,exportDialog,attachROM(reader,id){romSession={reader,id};},romBrowser};';
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost'),name=url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1));
 if(name==='assets/private-sprite-library.json'){res.setHeader('Content-Type','application/json');res.end('null');return;}
 if(name==='__fixture.mjs'){res.setHeader('Content-Type','text/javascript');res.end(fs.readFileSync('scripts/synthetic-map-rom.mjs'));return;}
 const file=path.resolve(root,name);if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
 const mime=({'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.png':'image/png','.wasm':'application/wasm'})[path.extname(file)]||'application/octet-stream';
 if(mime==='application/octet-stream'&&req.headers['sec-fetch-dest']==='script')console.log('Unknown script MIME:',name);
 res.setHeader('Content-Type',mime);
 const bytes=fs.readFileSync(file);res.end(name==='app.js'?bytes.toString()+hook:bytes);
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
// The local serverless Chromium needs a single process and bundled SwiftShader.
// Desktop/CI Chrome must use its normal process/GPU configuration instead.
const localBrowser=!process.env.MAP_STUDIO_CHROMIUM;
const browser=await chromium.launch({executablePath:process.env.MAP_STUDIO_CHROMIUM||'/tmp/chromium',headless:true,args:localBrowser?['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--single-process']:['--disable-dev-shm-usage']});
const context=await studioQAContext(browser,{viewport:{width:412,height:915},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'}),page=await context.newPage(),errors=[],pending=new Set();
page.on('request',r=>pending.add(r.url()));page.on('requestfinished',r=>pending.delete(r.url()));page.on('requestfailed',r=>{pending.delete(r.url());errors.push(r.url()+': '+r.failure()?.errorText);});
page.on('pageerror',e=>errors.push(e.message));
page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
page.on('response',r=>{if(r.request().resourceType()==='script'&&!/javascript|json/.test(r.headers()['content-type']||''))console.log('Script response:',r.url(),r.headers()['content-type']);});
// This harness blocks the service worker. Start the real save worker while
// online so its own module graph (separate from the page's) is loaded.
const warmSaveWorker=()=>page.evaluate(async()=>{__releaseQA.change(()=>{});await __releaseQA.persist();});
const leaveHome=async()=>{await page.locator('#home').waitFor({state:'visible'});await page.locator('#closeDialog').click();await page.waitForFunction(()=>!document.querySelector('#dialog').open);};

const fixture=()=>page.evaluate(()=>{const c=document.createElement('canvas');c.width=256;c.height=64;const x=c.getContext('2d');for(let f=0;f<4;f++){x.fillStyle='#000000';x.fillRect(f*64+3,5,45,45);x.fillStyle='#848484';x.fillRect(f*64+4,6,43,43);x.clearRect(f*64+12,12,1,1);x.fillStyle='#ffffff';x.fillRect(f*64+20+f,15,1,1);}return {png:c.toDataURL('image/png').split(',')[1],pixels:[...x.getImageData(0,0,256,64).data]};});
async function importStrip(png){await page.locator('#spriteFile').setInputFiles({name:'synthetic-sheet.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});await page.locator('#spriteStripStatus').waitFor();assert.match(await page.locator('#spriteStripStatus').innerText(),/4 frames/);assert.equal(await page.locator('#spriteStripOrder').inputValue(),'row-major');await page.locator('#spriteStripOrder').selectOption('row-major');await page.locator('#submitDialog').click();await page.locator('#spriteCanvas').waitFor();}
async function readGroup(name,role){return page.evaluate(async ([name,role])=>{const p=__releaseQA.project(),g=p.spriteStudio.groups.find(g=>g.name===name),v=g.views[role],{spriteViewPalette}=await import('/sprite-workbench.js'),pal=spriteViewPalette(g,role);const c=document.createElement('canvas');c.width=v.width*v.frames.length;c.height=v.height;const x=c.getContext('2d'),rgba=x.createImageData(c.width,c.height);v.frames.forEach((frame,f)=>frame.forEach((n,i)=>{if(!n)return;const q=parseInt(pal[n].slice(1),16),k=(Math.floor(i/v.width)*c.width+f*v.width+i%v.width)*4;rgba.data.set([q>>16,q>>8&255,q&255,255],k);}));return [...rgba.data];},[name,role]);}
async function exportSheet(expected){
 await page.getByRole('button',{name:'File',exact:true}).click();
 const dl=page.waitForEvent('download');await page.locator('#spriteSheet').click();
 const data=fs.readFileSync(await(await dl).path()).toString('base64');
 const pixels=await page.evaluate(async src=>{const im=new Image();im.src='data:image/png;base64,'+src;await im.decode();const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const x=c.getContext('2d');x.drawImage(im,0,0);return [...x.getImageData(0,0,c.width,c.height).data];},data);
 assert.deepEqual(pixels,expected);
}
try{
 await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>globalThis.__releaseQA&&document.querySelector('#loading')?.hidden,{},{timeout:30000});await leaveHome();
 const source=await fixture();
 await page.evaluate(()=>__releaseQA.projectMenu());await page.locator('#tileWorkshopMenu').click();await page.locator('#tileWorkshopNew').click();await page.locator('#tileWorkshopName').fill('Wide original');await page.locator('#tileWorkshopKind').selectOption('prop');await page.locator('#tileWorkshopWidth').fill('128');await page.locator('#tileWorkshopHeight').fill('64');await page.locator('#submitDialog').click();
 await page.locator('#tileWorkshopDraw').click();await page.locator('#spriteCanvas').waitFor();
 assert.equal(await page.locator('#spriteMini').isVisible(),false);
 await page.screenshot({path:path.join(screens,'wide-art-no-overlapping-preview.png')});
 await importStrip(source.png);
 assert.deepEqual(await readGroup('Wide original frames','tile'),source.pixels);
 assert.equal(await page.evaluate(()=>__releaseQA.project().spriteStudio.groups.find(g=>g.name==='Wide original').views.tile.frames[0].some(Boolean)),false);
 await exportSheet(source.pixels);
 await page.locator('#closeDialog').click();
 await page.evaluate(async()=>{const {authoring}=await import('/authoring-model.js');const q=__releaseQA;q.change(()=>{authoring(q.project()).actors.push({id:'npc-strip-qa',name:'Sheet trainer',facing:'down',dialogue:'Hello',spriteGroupId:null});});q.projectMenu();});
 await page.locator('#npcWorkshopMenu').click();await page.locator('[data-nw-open="npc-strip-qa"]').click();
 await page.locator('#nwKind').selectOption('trainer');
 await page.locator('[data-nw-art="portrait"]').click();await page.locator('#spriteCanvas').waitFor();
 await page.getByRole('button',{name:'Choose sprite: Sheet trainer'}).click();
 const add=page.locator('[data-sprite-view="back"]');await add.waitFor();assert.match(await add.innerText(),/Add battle back/);
 assert.equal(await page.evaluate(()=>Object.hasOwn(__releaseQA.project().spriteStudio.groups.find(g=>g.name==='Sheet trainer').views,'back')),false);
 await page.screenshot({path:path.join(screens,'character-choose-artwork-add-back.png')});
 await add.click();await page.locator('#spriteCanvas').waitFor();
 assert.equal(await page.evaluate(()=>__releaseQA.sprites().state.choice.side),'back');

 await importStrip(source.png);
 assert.deepEqual(await readGroup('Sheet trainer','back'),source.pixels);
 await page.getByRole('button',{name:'Frames',exact:true}).click();
 // The frame selector lives in the artwork browser; verify the new frames exist.
 assert.equal(await page.locator('#spriteFrame option').count(),4);
 await page.getByRole('button',{name:'Done',exact:true}).click();
 await page.screenshot({path:path.join(screens,'npc-full-size-back-strip.png')});
 await exportSheet(source.pixels);
 await warmSaveWorker();await page.reload();await page.waitForFunction(()=>globalThis.__releaseQA&&document.querySelector('#loading')?.hidden,{},{timeout:30000});if(await page.locator('#home').isVisible())await leaveHome();
 assert.deepEqual(await readGroup('Wide original frames','tile'),source.pixels);assert.deepEqual(await readGroup('Sheet trainer','back'),source.pixels);
 await page.evaluate(()=>__releaseQA.projectMenu());await page.locator('#npcWorkshopMenu').click();await page.locator('[data-nw-open="npc-strip-qa"]').click();
 await page.locator('[data-nw-art="portrait"]').click();await page.locator('#spriteCanvas').waitFor();
 await page.getByRole('button',{name:'Choose sprite: Sheet trainer'}).click();
 const existing=page.locator('[data-sprite-view="back"]');await existing.waitFor();assert.equal(await existing.innerText(),'Battle back');
 await page.screenshot({path:path.join(screens,'character-choose-artwork-back.png')});
 await existing.click();await page.locator('#spriteCanvas').waitFor();
 assert.equal(await page.evaluate(()=>__releaseQA.sprites().state.choice.side),'back');
 assert.equal(await page.locator('#spriteFrame option').count(),4);
 assert.deepEqual(errors,[]);console.log('PASS exact 256x64 synthetic PNG through Tile Workshop and NPC backsprite; direct mobile Choose artwork optional Battle back creation and reopening; all source alpha and GBA-normalised colours preserved in saved and PNG-exported 4x64x64 frames.');
}finally{await browser.close();await new Promise(r=>server.close(r));}
