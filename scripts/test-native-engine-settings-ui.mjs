import {studioQAPage} from './qa-browser-fixture.mjs';
// Private, loopback-only test of the actual game workshop mobile component.
// Supply a legally held supported ROM; no ROM or output is uploaded.
import fs from 'node:fs';import path from 'node:path';import http from 'node:http';import assert from 'node:assert/strict';
import{createRequire}from'node:module';
const runtime=process.env.MAP_STUDIO_QA_RUNTIME,file=process.env.PB_NATIVE_OPTIONS_ROM;
if(!runtime||!file)throw Error('Set MAP_STUDIO_QA_RUNTIME and PB_NATIVE_OPTIONS_ROM.');
const {chromium}=createRequire(path.resolve(runtime,'package.json'))('playwright'),root=path.resolve('dist'),raw=fs.readFileSync(file);
const html=`<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/style.css"></head><body><div id="dialogBody"></div><script type="module">
import {gameWorkshop} from '/game-ui.js';
import {newProject} from '/model.js';
import {GbaMaps} from '/rom.js';
import {digestBytes} from '/playtest-core.js';
import {buildRom} from '/rom-writer.js';
import {findRomConstants} from '/rom-constants.js';
let project=newProject('Engine settings test');project.maps=[];
const rom=new Uint8Array(await(await fetch('/__rom')).arrayBuffer()),reader=await new GbaMaps(rom).discover(),hash=await digestBytes(rom),errors=[],messages=[];
const api={project:()=>project,session:()=>({reader}),esc:s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;'),modal(t,h){document.querySelector('#dialogBody').innerHTML=h;},change:fn=>fn(),refresh(){},toast:t=>messages.push(t),error:e=>{errors.push(e.message);console.error(e);},check(){},exportROM(){}};
const ui=gameWorkshop(api);
globalThis.__nativeQA={errors,messages,project:()=>project,source:()=>findRomConstants(rom),async reopen(){project=JSON.parse(JSON.stringify(project));await ui.open('constants');},async compile(){const result=await buildRom(project,reader,{sourceId:hash,renderMap(){throw Error('Unexpected map render');}});return {settings:findRomConstants(result.bytes),reports:result.dataReports,integrity:result.romIntegrity.unchangedOutsideDeclaredWrites};}};
await ui.open('overview');globalThis.__ready=true;
</script></body></html>`;
const server=http.createServer((req,res)=>{const name=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';if(name==='index.html'){res.setHeader('Content-Type','text/html');res.end(html);return;}if(name==='__rom'){res.setHeader('Content-Type','application/octet-stream');res.end(raw);return;}const p=path.resolve(root,decodeURIComponent(name));if(!p.startsWith(root+path.sep)||!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png'})[path.extname(p)]||'application/octet-stream');res.end(fs.readFileSync(p));});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({executablePath:process.env.MAP_STUDIO_CHROMIUM,headless:true,args:['--no-sandbox','--disable-dev-shm-usage',...(process.env.PB_SERVERLESS?['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--single-process']:[])]});const page=await studioQAPage(browser,{viewport:{width:412,height:915},isMobile:true,hasTouch:true});const errors=[];page.on('pageerror',e=>errors.push(e.message));
try{
 await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>globalThis.__ready,{},{timeout:30000});
 await page.locator('#gameEngineSettings').click();
 const supported=await page.evaluate(()=>__nativeQA.source().filter(r=>['national-mode-new-game','safari-steps','simple-fishing'].includes(r.id)));assert.ok(supported.find(r=>r.id==='national-mode-new-game'));assert.ok(supported.find(r=>r.id==='safari-steps'));
 for(const row of supported){await page.locator('[data-engine-setting="'+row.id+'"] > summary').click();const field=page.locator('#const_'+row.id);if(row.min===0&&row.max===1)await field.selectOption('1');else await field.fill('73');await page.locator('[data-const-save="'+row.id+'"]').click();}
 if(process.env.PB_NATIVE_SCREENSHOT)await page.screenshot({path:process.env.PB_NATIVE_SCREENSHOT,fullPage:true});
 await page.evaluate(()=>__nativeQA.reopen());
 for(const row of supported)assert.equal(await page.locator('#const_'+row.id).inputValue(),row.min===0?'1':'73');
 const result=await page.evaluate(()=>__nativeQA.compile());assert.equal(result.integrity,true);
 for(const row of supported)assert.equal(result.settings.find(x=>x.id===row.id).value,row.min===0?1:73);
 await page.locator('[data-engine-setting="safari-steps"] > summary').click();await page.locator('[data-const-reset="safari-steps"]').click();assert.equal(await page.locator('#const_safari-steps').inputValue(),String(supported.find(x=>x.id==='safari-steps').value));
 assert.deepEqual(await page.evaluate(()=>__nativeQA.errors),[]);assert.deepEqual(errors,[]);console.log('PASS mobile engine settings: overview navigation, toggle/numeric entry, project reopen, real ROM compile, native reimport and restore.');
}finally{await browser.close();server.close();}
