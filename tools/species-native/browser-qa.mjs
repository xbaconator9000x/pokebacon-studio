import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readSourceZip,sourceText} from '../../dist/source-archive.js';
const runtime=process.env.MAP_STUDIO_QA_RUNTIME||'/opt/codex/runtimes/codex-primary-runtime/dependencies/node';
const fixture=process.env.PB_SPECIES_UI_ZIP;
if(!runtime||!fixture)throw Error('Set MAP_STUDIO_QA_RUNTIME and PB_SPECIES_UI_ZIP to local exact source fixture.');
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
const open=async(tab='source')=>{
 await page.waitForFunction(()=>globalThis.__hnsQA&&document.querySelector('#loading')?.hidden);
 if(await page.locator('#home').isVisible())await page.locator('#closeDialog').click();
 await page.evaluate(tab=>__hnsQA.openWorkspace(tab),tab);
};

try{
 await page.goto('http://127.0.0.1:'+server.address().port);await open('creatures');
 const fc=page.waitForEvent('filechooser');await page.locator('#creaturePackImport').click();await (await fc).setFiles(process.env.PB_SPECIES_UI_PACK);
 await page.locator('#portableApply').click();
 await open('source');await page.locator('#sourceZipInput').setInputFiles(fixture);
 await page.locator('[data-source-tab=species]').click();
 await page.locator('[data-native-species-key]').first().check();await page.locator('[data-native-species-key]').nth(1).check();
 await page.locator('#nativeSpeciesFresh').check();await page.locator('#nativeSpeciesReview').click();
 await page.getByText('Review native species allocation').waitFor();
 assert.match(await page.locator('#dialogBody').innerText(),/National Dex #1026/);
 await page.locator('#submitDialog').click();
 assert.match(await page.locator('#sourceContent').innerText(),/Native Pokémon: fixture:pbseed/);
 await page.evaluate(()=>__hnsQA.persist());await page.reload();await open('source');
 await page.locator('[data-source-tab=species]').click();assert.equal(await page.locator('[data-native-species-key]:checked').count(),2);
 await page.locator('[data-source-tab=build]').click();
 const dl=page.waitForEvent('download');await page.locator('#sourceExport').click();const download=await dl;
 const entries=await readSourceZip(fs.readFileSync(await download.path()));const report=JSON.parse(sourceText(entries.get('studio/source-report.json')));
 assert.equal(report.nativeSpecies.species.length,2);assert.equal(report.nativeSpecies.species[1].dex,1027);assert.equal(report.nativeSpecies.freshGameOnly,true);
 assert.ok(entries.has('graphics/pokemon/pb_fixture_pbseed/anim_front.png'));assert.match(sourceText(entries.get('src/data/pokemon/species_info.h')),/SPECIES_PB_FIXTURE_PBSEED/);
 await page.locator('[data-source-tab=rom]').click();assert.match(await page.locator('#sourceContent').innerText(),/on-device compiler has not yet been verified/);
 assert.equal(await page.locator('#romBuildStart').count(),0);
 assert.deepEqual(errors,[]);
 console.log('PASS Native Pokémon source workshop 412px import, review, saved selection, reload, ZIP export and guarded on-device build');
}finally{await browser.close();await new Promise(r=>server.close(r));}
