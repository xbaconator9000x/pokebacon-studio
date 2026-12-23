import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readSourceZip,sourceText} from '../../dist/source-archive.js';
const runtime=process.env.MAP_STUDIO_QA_RUNTIME;
const fixture=process.env.PB_HNS_UI_ZIP;
if(!runtime||!fixture)throw Error('Set MAP_STUDIO_QA_RUNTIME and PB_HNS_UI_ZIP to local exact source fixture.');
const {chromium}=createRequire(path.resolve(runtime,'package.json'))('playwright');
const root=path.resolve('dist');
const hook='\nglobalThis.__hnsQA={project:()=>project,change,persist,openWorkspace,source:()=>sourceTools};';
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost'),name=url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1));
 if(name==='assets/private-sprite-library.json'){res.setHeader('Content-Type','application/json');res.end('null');return;}
 const file=path.resolve(root,name);
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
 res.setHeader('Content-Type',({'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.png':'image/png','.wasm':'application/wasm'})[path.extname(file)]||'application/octet-stream');
 res.end(name==='app.js'?fs.readFileSync(file,'utf8')+hook:fs.readFileSync(file));
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({executablePath:process.env.MAP_STUDIO_CHROMIUM||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--single-process']});
const ctx=await browser.newContext({viewport:{width:412,height:915},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block',acceptDownloads:true});
const page=await ctx.newPage(),errors=[];
page.on('pageerror',e=>errors.push(e.message));
const open=async()=>{
 await page.waitForFunction(()=>globalThis.__hnsQA&&document.querySelector('#loading')?.hidden);
 if(await page.locator('#home').isVisible())await page.locator('#closeDialog').click();
 await page.evaluate(()=>__hnsQA.openWorkspace('source'));
};
try{
 await page.goto('http://127.0.0.1:'+server.address().port);
 await open();
 await page.evaluate(()=>__hnsQA.change(()=>{
  const r=(condition,value)=>({when:'damage_calculation',condition,value,effect:'damage_multiplier',parameter:'incoming',target:'self'});
  __hnsQA.project().abilityStudio={version:1,nativeIds:{},abilities:[{id:'hns-witness',name:'HNS witness',rules:[r('contact',50),r('fire',200),r('ice',50),r('contact_electric',50),r('ground',150),r('non_contact_water',75)]},{id:'rain',name:'Unsupported rain',rules:[{when:'switch_in',condition:'always',effect:'weather',value:5,parameter:'rain',target:'field'}]}]};
 }));
 await page.locator('#sourceZipInput').setInputFiles(fixture);
 await page.locator('[data-source-tab=abilities]').click();
 assert.match(await page.locator('#sourceContent').innerText(),/Heart & Soul 2.0.6/);
 assert.equal(await page.locator('#sourceCustomSpecies').count(),0);
 assert.equal(await page.locator('#sourceFluffyRecipe option').count(),2);
 await page.locator('#sourceFluffyRecipe').selectOption({label:'HNS witness'});
 assert.match(await page.locator('#sourceAbilityPreview').innerText(),/Water: 75% ranged \/ 50% contact/);
 assert.match(await page.locator('#sourceAbilityPreview').innerText(),/Ice: 50% ranged \/ 25% contact/);
 await page.locator('#sourceBindFluffy').click();
 assert.equal(await page.evaluate(()=>__hnsQA.project().sourceEngine.fluffyRecipe),'hns-witness');
 await page.evaluate(()=>__hnsQA.persist());
 await page.reload();await open();
 await page.locator('[data-source-tab=abilities]').click();
 assert.equal(await page.locator('#sourceFluffyRecipe').inputValue(),'0');
 assert.match(await page.locator('#sourceAbilityPreview').innerText(),/Ground: 150% ranged \/ 75% contact/);
 await page.locator('[data-source-tab=build]').click();
 assert.match(await page.locator('#sourceContent').innerText(),/src\/battle_util\.c/);
 const dl=page.waitForEvent('download');
 await page.locator('#sourceExport').click();
 const download=await dl;const entries=await readSourceZip(fs.readFileSync(await download.path()));
 assert.match(sourceText(entries.get('src/battle_util.c')),/TYPE_ICE\)\s*modifier = contact \? 1024 : 2048/);
 const report=JSON.parse(sourceText(entries.get('studio/source-report.json')));
 assert.equal(report.ability.profile,'heart-soul-2.0.6');
 assert.equal(report.sourceProfile,'heart-soul-2.0.6');
 assert.equal(report.build.target,'hns');
 assert.match(sourceText(entries.get('studio/build-source-project.py')),/'.histignore'/);
 assert.deepEqual(report.changes.map(r=>r.path),['src/battle_util.c']);
 assert.deepEqual(errors,[]);
 console.log('PASS_HNS_BROWSER_412 native profile, recipe guard, preview, real IndexedDB reload and ZIP export');
}finally{await browser.close();await new Promise(r=>server.close(r));}
