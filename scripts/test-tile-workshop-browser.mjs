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

try{
 await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>globalThis.__releaseQA&&document.querySelector('#loading')?.hidden,{},{timeout:30000});await leaveHome();
 await page.evaluate(()=>__releaseQA.projectMenu());await page.locator('#tileWorkshopMenu').click();
 await page.locator('#tileWorkshopNew').click();await page.locator('#tileWorkshopName').fill('Test grass');await page.locator('#submitDialog').click();
 await page.locator('#tileWorkshopDraw').waitFor();await page.locator('#tileWorkshopDraw').click();await page.locator('#spriteCanvas').waitFor();
 const canvas=page.locator('#spriteCanvas'),b=await canvas.boundingBox();
 await page.locator('[data-sprite-tool="pencil"]').click();
 await page.touchscreen.tap(b.x+b.width/32*7,b.y+b.height/32*7);
 // Actual sprite UI persists pixel indices, not canvas screenshots.
 let g=await page.evaluate(()=>__releaseQA.project().spriteStudio.groups.find(g=>g.name==='Test grass'));
 if(!g.views.tile.frames[0].some(Boolean)){await page.evaluate(()=>{const e=__releaseQA.sprites();e.state.colour=2;});await page.touchscreen.tap(b.x+b.width/32*11,b.y+b.height/32*11);}
 g=await page.evaluate(()=>__releaseQA.project().spriteStudio.groups.find(g=>g.name==='Test grass'));assert(g.views.tile.frames[0].some(Boolean));
 await page.locator('#closeDialog').click();await page.evaluate(()=>__releaseQA.projectMenu());await page.locator('#tileWorkshopMenu').click();await page.locator('#tileWorkshopGroup').selectOption(g.id);await page.locator('#tileWorkshopLayer').selectOption('details');await page.locator('#tileWorkshopAdd').click();await page.waitForFunction(()=>!document.querySelector('#dialog').open);
 const result=await page.evaluate(async()=>{const q=__releaseQA,p=q.project(),a=p.assets.find(a=>a.name==='Test grass (frame 1)'),im=new Image();im.src=a.data;await im.decode();let c=document.createElement('canvas');c.width=16;c.height=16;c.getContext('2d').drawImage(im,0,0);return {id:a.id,width:a.width,height:a.height,brush:q.brush(),pixels:[...c.getContext('2d').getImageData(0,0,16,16).data]};});
 assert.equal(result.width,16);assert.equal(result.height,16);assert.equal(result.brush.assetId,result.id);assert.equal(await page.evaluate(()=>__releaseQA.activeLayer()),'details');await page.evaluate(()=>__releaseQA.change(()=>__releaseQA.paintAt(2,2)));assert(await page.evaluate(()=>__releaseQA.map().layers.details[2+2*__releaseQA.map().width]?.a===__releaseQA.brush().assetId));assert(result.pixels.some((n,i)=>i%4===3&&n===255));assert(result.pixels.some((n,i)=>i%4===3&&n===0));await warmSaveWorker();
 await page.reload();await page.waitForFunction(()=>globalThis.__releaseQA&&document.querySelector('#loading')?.hidden,{},{timeout:30000});if(await page.locator('#home').isVisible())await leaveHome();assert(await page.evaluate(()=>__releaseQA.project().assets.some(a=>a.name==='Test grass (frame 1)')));assert(await page.evaluate(()=>__releaseQA.project().spriteStudio.groups.find(g=>g.name==='Test grass').views.tile.frames[0].some(Boolean)));
 assert.deepEqual(errors,[]);console.log('PASS 412×915 full app Tile Workshop: project hub, create tile, draw native indexed pixels via existing editor, publish transparent project asset, select brush, cold reopen.');
}finally{await browser.close();await new Promise(r=>server.close(r));}
