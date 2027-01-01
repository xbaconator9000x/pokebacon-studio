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

async function paint(role,index,{open=true,alreadySelected=false,expected=role==='overworld'?9:1}={}){
 if(open)await page.locator('[data-nw-art="'+role+'"]').click();
 await page.locator('#spriteCanvas').waitFor();
 assert.equal(await page.evaluate(()=>__releaseQA.sprites().state.choice.side),role);
 assert.equal(await page.locator('#spriteFrame option').count(),expected);
 if(alreadySelected)assert.equal(await page.evaluate(()=>__releaseQA.sprites().state.frame),index);
 else if(index)await page.locator('#spriteFrame').selectOption(String(index));
 await page.locator('[data-sprite-tool="pencil"]').click();
 const c=page.locator('#spriteCanvas');
 await c.scrollIntoViewIfNeeded();
 const b=await c.boundingBox();
 await page.evaluate(()=>{__releaseQA.sprites().state.color=4;});
 await page.touchscreen.tap(b.x+Math.min(24,b.width/2),b.y+Math.min(24,b.height/2));
 await page.waitForFunction(([role,index])=>__releaseQA.project().spriteStudio.groups[0].views[role].frames[index].some(Boolean),[role,index]);
 await page.locator('#dialogBack').click();
 await page.locator('#nwArt').waitFor();
}
try{
 await page.goto('http://127.0.0.1:'+server.address().port);
 await page.waitForFunction(()=>globalThis.__releaseQA&&document.querySelector('#loading')?.hidden,{},{timeout:30000});
 await leaveHome();
 await page.evaluate(async()=>{const {authoring}=await import('/authoring-model.js');const q=__releaseQA;q.change(()=>{authoring(q.project()).actors.push({id:'npc-qa',name:'Route guide',dialogue:'Hello',facing:'down',spriteGroupId:null});});q.projectMenu();});
 await page.locator('#npcWorkshopMenu').click();
 await page.locator('[data-nw-open="npc-qa"]').click();
 await paint('overworld',5);
 assert.deepEqual(await page.evaluate(()=>Object.keys(__releaseQA.project().spriteStudio.groups[0].views)),['overworld']);
 await paint('portrait',0);
 await paint('back',0);
 await page.locator('[data-nw-back-add]').click();
 await paint('back',1,{open:false,alreadySelected:true,expected:2});
 await page.locator('#nwBackFrame').selectOption('0');
 await page.locator('[data-nw-back-duplicate]').click();
 await page.locator('#spriteCanvas').waitFor();
 assert.equal(await page.evaluate(()=>__releaseQA.sprites().state.frame),2);
 assert(await page.evaluate(()=>{const f=__releaseQA.project().spriteStudio.groups[0].views.back.frames;return f.length===3&&f[2].every((x,i)=>f[0][i]===x);}));
 await page.locator('#dialogBack').click();
 await page.screenshot({path:path.join(screens,'npc-workshop-sprite-set-mobile.png')});
 await warmSaveWorker();
 await page.reload();
 await page.waitForFunction(()=>globalThis.__releaseQA&&document.querySelector('#loading')?.hidden,{},{timeout:30000});
 if(await page.locator('#home').isVisible())await leaveHome();
 await page.evaluate(()=>__releaseQA.projectMenu());
 await page.locator('#npcWorkshopMenu').click();
 await page.locator('[data-nw-open="npc-qa"]').click();
 assert.equal(await page.locator('#nwKind').inputValue(),'npc');
 assert.equal(await page.locator('[data-nw-art=back]').innerText(),'Edit');
 assert.deepEqual(await page.evaluate(()=>{const p=__releaseQA.project(),v=p.spriteStudio.groups.find(g=>g.id===p.authoring.actors[0].spriteGroupId).views;return [v.overworld.frames[5],v.portrait.frames[0],...v.back.frames].map(f=>f.some(Boolean));}),[true,true,true,true,true]);
 assert.deepEqual(errors,[]);
 console.log('PASS 412×915 NPC Workshop: opens separate portable roles, edits standing/walking sheet, trainer front and optional backsprite, appends and duplicates editable back frames, then recovers them after reload.');
}finally{await browser.close();await new Promise(r=>server.close(r));}
