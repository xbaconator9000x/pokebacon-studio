import {studioQAPage} from './qa-browser-fixture.mjs';
// Native mobile disclosure placement: real Pokémon Workshop list, several
// fixture groups, touch-sized viewport and rotation; no user projects or ROMs.
import fs from 'node:fs';import path from 'node:path';import http from 'node:http';import assert from 'node:assert/strict';import {createRequire} from 'node:module';
const require=createRequire(process.env.MAP_STUDIO_QA_RUNTIME?path.resolve(process.env.MAP_STUDIO_QA_RUNTIME,'package.json'):import.meta.url),{chromium}=require('playwright');
const root=path.resolve('dist'),hook='\nglobalThis.__moreQA={project:()=>project,openWorkspace,workspaceMenu,persist};';
const server=http.createServer((req,res)=>{const name=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';if(name==='assets/private-sprite-library.json'){res.setHeader('Content-Type','application/json');return res.end('null');}const file=path.resolve(root,name);if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end();}res.setHeader('Content-Type',({'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.png':'image/png','.wasm':'application/wasm'})[path.extname(file)]||'application/octet-stream');const raw=fs.readFileSync(file);res.end(name==='app.js'?raw.toString()+hook:raw);});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;try{browser=await chromium.launch({executablePath:process.env.MAP_STUDIO_CHROMIUM||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const page=await studioQAPage(browser,{viewport:{width:412,height:915},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const photos=process.env.MAP_STUDIO_SCREENSHOTS,snap=async n=>{if(photos){fs.mkdirSync(photos,{recursive:true});await page.screenshot({path:path.join(photos,n),animations:'disabled'});}};
 const ready=async()=>{await page.waitForFunction(()=>globalThis.__moreQA&&document.querySelector('#loading')?.hidden,{},{timeout:60000});await page.locator('#home').waitFor();await page.locator('#closeDialog').click();await page.waitForFunction(()=>!document.querySelector('#dialog').open);};
 const open=()=>page.evaluate(()=>__moreQA.openWorkspace('creatures'));
 const bounds=selector=>page.locator(selector).evaluate(el=>{const r=el.getBoundingClientRect(),v=window.visualViewport;return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,vw:v?.width||innerWidth,vh:v?.height||innerHeight};});
 const visible=async (selector,label)=>{const r=await bounds(selector);console.log(label,r);assert.ok(r.left>=0&&r.right<=r.vw+1&&r.top>=0&&r.bottom<=r.vh+1,label+' clipped outside viewport '+JSON.stringify(r));};
 await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'commit',timeout:60000});await ready();
 await page.evaluate(()=>__moreQA.openWorkspace('authoring'));const tools=page.locator('summary[aria-label="Choose game maker tool"]');await tools.click();await page.waitForTimeout(180);await visible('.workflow-menu .more-drop-list','Game maker top tools portrait');await snap('viewport-more-game-maker.png');await tools.click();await open();
 // Add realistic list cards through the actual portable-import workflow.
 const manifest={format:'pokebacon-species-pack',version:1,species:['Alpha','Beta','Gamma','Delta'].map((name,i)=>({key:'test:species'+i,name,kind:'new',art:{}}))};
 const chooser=page.waitForEvent('filechooser');await page.locator('#creaturePackImport').click();await(await chooser).setFiles({name:'four-test-species.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(manifest))});await page.locator('#portableApply').click();await page.locator('[data-creature]').first().waitFor();assert.equal(await page.locator('[data-creature]').count(),4);
 const summary=page.locator('#creatureSheet .more-drop>summary'),menu='#creatureSheet .more-drop-list';await summary.click();await page.waitForTimeout(180);await snap('viewport-more-workshop-portrait.png');await visible(menu,'workshop portrait');
 // All actions must be visibly within viewport or the menu's scrollable list.
 await page.locator('#creatureROM').scrollIntoViewIfNeeded();await visible(menu,'workshop portrait scrolled');
 await page.setViewportSize({width:915,height:412});await page.waitForTimeout(220);await snap('viewport-more-workshop-landscape.png');await visible(menu,'workshop landscape');
 await page.setViewportSize({width:360,height:740});await page.waitForTimeout(220);await snap('viewport-more-workshop-narrow.png');await visible(menu,'workshop 360px');
 // Reproduce the owner's left-wrapped trigger, rather than only the
 // default browser font's right-aligned trigger. The actual workshop
 // controls wrap onto separate lines at large system text sizes; force
 // this layout in the QA fixture to cover all supported WebViews.
 await summary.click();await page.emulateMedia({colorScheme:'dark'});await page.setViewportSize({width:412,height:915});
 const wrap=await page.addStyleTag({content:'#creatureSheet>button{flex:1 1 100%!important;font-size:18px!important}'});
 const sb=await bounds('#creatureSheet .more-drop>summary');assert.ok(sb.left<sb.vw/3,'More trigger actually wraps to left '+JSON.stringify(sb));
 await summary.click();await page.waitForTimeout(180);await visible(menu,'actual workshop left-wrapped dark');await snap('viewport-more-workshop-left-wrapped-dark.png');
 const counter=await page.locator('#shellCounter').evaluate(el=>({height:el.clientHeight,scrollHeight:el.scrollHeight}));assert.ok(counter.scrollHeight<=counter.height+1,'undo counter must stay on one line');
 await page.locator('#creatureNew').click();await page.locator('#newSpriteName').fill('New test sprite');await page.getByRole('button',{name:'Create group',exact:true}).click();await page.locator('#spriteCanvas').waitFor();
 assert.deepEqual(errors,[]);console.log('PASS actual Pokémon Workshop More list stays in viewport, rotation, scroll and native action click.');
}finally{await browser?.close();server.close();}
