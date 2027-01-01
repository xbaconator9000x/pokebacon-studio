import {studioQAPage} from './qa-browser-fixture.mjs';
// Actual mobile chrome, device theme changes and a real JSON download beyond
// the former undo-count limit, using a fresh synthetic editor project.
import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import http from 'node:http';import {createRequire} from 'node:module';
const runtime=process.env.MAP_STUDIO_QA_RUNTIME;if(!runtime)throw Error('Set MAP_STUDIO_QA_RUNTIME');
const{chromium}=createRequire(path.resolve(runtime,'package.json'))('playwright'),root=path.resolve('dist'),screens=process.env.MAP_STUDIO_SCREENSHOTS;
const hook='\nglobalThis.__appearanceQA={project:()=>project,history:()=>history.length,change,undo,redo,persist,workspaceMenu};';
const server=http.createServer((req,res)=>{const name=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';if(name==='assets/private-sprite-library.json'){res.setHeader('Content-Type','application/json');return res.end('null');}const f=path.resolve(root,name);if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);return res.end();}res.setHeader('Content-Type',({'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.png':'image/png','.wasm':'application/wasm'})[path.extname(f)]||'application/octet-stream');const raw=fs.readFileSync(f);res.end(name==='app.js'?raw.toString()+hook:raw);});
let browser;try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));browser=await chromium.launch({executablePath:process.env.MAP_STUDIO_CHROMIUM,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await studioQAPage(browser,{viewport:{width:412,height:915},isMobile:true,hasTouch:true,deviceScaleFactor:1,acceptDownloads:true,serviceWorkers:'block',colorScheme:'dark'}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const ready=()=>page.waitForFunction(()=>globalThis.__appearanceQA&&document.querySelector('#loading')?.hidden,{},{timeout:60000});
 const photo=async n=>{if(screens){fs.mkdirSync(screens,{recursive:true});await page.screenshot({path:path.join(screens,n),animations:'disabled'});}};
 const appearance=()=>page.locator('#workspaceAppearance').click();
 const choose=v=>page.locator('input[name="appAppearance"][value="'+v+'"]').check();
 const verify=async (choice,state)=>{await page.waitForFunction(([c,s])=>document.documentElement.dataset.pbThemeChoice===c&&document.documentElement.dataset.pbTheme===s,[choice,state]);const colour=await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--surface').trim());assert.equal(colour,state==='light'?'#fff':'#212329');};
 await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'commit'});await ready();
 await page.locator('#home').waitFor();await verify('system','dark');await photo('appearance-home-dark.png');
 await page.evaluate(()=>__appearanceQA.persist());const original=await page.evaluate(()=>JSON.stringify({...__appearanceQA.project(),updatedAt:undefined}));
 await appearance();await choose('light');await verify('light','light');await photo('appearance-picker-light.png');
 assert.equal(await page.evaluate(()=>JSON.stringify({...__appearanceQA.project(),updatedAt:undefined})),original,'theme does not edit the project');
 await page.locator('#dialogBack').click();await photo('appearance-home-light.png');
 await page.setViewportSize({width:915,height:412});await appearance();await verify('light','light');assert.ok(await page.locator('#dialogBody').evaluate(e=>e.scrollWidth-e.clientWidth<=1));await photo('appearance-landscape-light.png');
 await page.setViewportSize({width:412,height:915});await page.reload({waitUntil:'commit'});await ready();await page.locator('#home').waitFor();await verify('light','light');
 await appearance();await choose('dark');await verify('dark','dark');await page.emulateMedia({colorScheme:'light'});await verify('dark','dark');
 await choose('system');await verify('system','light');await page.emulateMedia({colorScheme:'dark'});await verify('system','dark');await photo('appearance-picker-dark-system.png');
 await page.locator('#dialogBack').click();await page.locator('#homeResume').click();
 await page.evaluate(()=>{for(let i=0;i<40;i++)__appearanceQA.change(()=>{__appearanceQA.project().name='QA project '+i;});});
 assert.equal(await page.evaluate(()=>__appearanceQA.history()),40);assert.match(await page.locator('#editCounter').innerText(),/40/);assert.match(await page.locator('#editCounter').getAttribute('aria-label'),/Not an export limit/);
 await page.evaluate(()=>__appearanceQA.undo());assert.equal(await page.evaluate(()=>__appearanceQA.history()),39);await page.evaluate(()=>__appearanceQA.redo());assert.equal(await page.evaluate(()=>__appearanceQA.history()),40);
 await page.evaluate(()=>__appearanceQA.persist());await page.locator('#exportButton').click();
 await page.locator('#exportProject').click();await page.locator('#readySave').waitFor({state:'visible'});const dl=page.waitForEvent('download');await page.locator('#readySave').click();const download=await dl,result=JSON.parse(fs.readFileSync(await download.path(),'utf8'));
 assert.equal(result.name,'QA project 39');assert.ok(!Object.hasOwn(result,'appAppearance')&&!Object.hasOwn(result,'pbTheme'));assert.deepEqual(errors,[]);
 console.log('PASS actual mobile system/light/dark, live preference change, explicit persistence, orientation and project isolation; 40 undoable edits, undo/redo, JSON download.');
}finally{await browser?.close();server.close();}
