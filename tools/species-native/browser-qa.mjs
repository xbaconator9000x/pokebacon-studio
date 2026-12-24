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
let corruptHelper=true;const requests=[];
const hook='\nglobalThis.__hnsQA={project:()=>project,change,persist,openWorkspace,source:()=>sourceTools};';
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost'),name=url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1));
 if(name==='assets/private-sprite-library.json'){res.setHeader('Content-Type','application/json');res.end('null');return;}
 requests.push(name);
 const file=path.resolve(root,name);
 if(corruptHelper&&name.endsWith('/tools/expansion-1.17.2/preproc.wasm')){res.setHeader('Content-Type','application/wasm');return res.end(Buffer.from([0,97,115,109,1,0,0,0]));}
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
 res.setHeader('Content-Type',({'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.png':'image/png','.wasm':'application/wasm'})[path.extname(file)]||'application/octet-stream');
 res.end(name==='app.js'?fs.readFileSync(file,'utf8')+hook:fs.readFileSync(file));
});
const profile=process.env.PB_NATIVE_UI_PROFILE, resume=process.env.PB_NATIVE_UI_RESUME==='1';
if(resume&&!profile)throw Error('Resume requires a persistent private browser profile.');
if(profile&&(!path.isAbsolute(profile)||!process.env.PB_NATIVE_UI_PORT))throw Error('Use an absolute private browser profile and fixed loopback port.');
const port=Number(process.env.PB_NATIVE_UI_PORT||0);if(!Number.isInteger(port)||port<0||port>65535)throw Error('Invalid local QA port.');
await new Promise(r=>server.listen(port,'127.0.0.1',r));
const launch={executablePath:process.env.MAP_STUDIO_CHROMIUM||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-background-networking','--disable-sync','--disable-component-update','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--single-process']};
const mobile={viewport:{width:412,height:915},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block',acceptDownloads:true};
const browser=profile?null:await chromium.launch(launch);
const ctx=profile?await chromium.launchPersistentContext(profile,{...launch,...mobile}):await browser.newContext(mobile);
const page=ctx.pages()[0]||await ctx.newPage(),errors=[];page.setDefaultTimeout(600000);
const origin='http://127.0.0.1:'+server.address().port;
await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort('blockedbyclient'));
page.on('pageerror',e=>errors.push(e.message));
const open=async(tab='source')=>{
 await page.waitForFunction(()=>globalThis.__hnsQA&&document.querySelector('#loading')?.hidden);
 if(await page.locator('#home').isVisible())await page.locator('#closeDialog').click();
 await page.evaluate(tab=>__hnsQA.openWorkspace(tab),tab);
};

try{
 await page.goto(origin);
 if(!resume){
 await open('creatures');
 const fc=page.waitForEvent('filechooser');await page.locator('#creaturePackImport').click();await (await fc).setFiles(process.env.PB_SPECIES_UI_PACK);
 await page.locator('#portableApply').click();
 await open('source');await page.locator('#sourceZipInput').setInputFiles(fixture);
 await page.locator('[data-source-tab=species]').click();
 await page.locator('[data-native-species-key]').first().check();await page.locator('[data-native-species-key]').nth(1).check();
 assert.equal(await page.locator('#nativeSpeciesFresh').isChecked(),false);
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
 await page.locator('[data-source-tab=rom]').click();assert.match(await page.locator('#sourceContent').innerText(),/reviewed Emerald Expansion 1.17.2/);
 assert.equal(await page.locator('#romBuildStart').count(),1);
 await page.locator('#romBuildStart').click();
 await page.getByText('The build stopped with an error.').waitFor({timeout:180000});
 assert.match(await page.locator('#romBuildLog').innerText(),/Native compiler tool failed checksum: tools\/expansion-1.17.2\/preproc.wasm/);
 assert.equal(await page.locator('#romBuildSave').count(),0);
 assert.ok(requests.some(s=>s.endsWith('/tools/expansion-1.17.2/preproc.wasm')));
 assert.ok(!requests.some(s=>s.includes('/starters/')));
 // Retry the actual UI with correct local tool bytes. In the bounded QA run,
 // stop only after real compiler progress, never claim complete ROM.
 }else{
  corruptHelper=false;await open('source');await page.locator('[data-source-tab=species]').click();
  assert.equal(await page.locator('[data-native-species-key]:checked').count(),2,'Restored project must retain the reviewed species selection.');
  await page.locator('[data-source-tab=rom]').click();assert.match(await page.locator('#sourceContent').innerText(),/reviewed Emerald Expansion 1.17.2/);
 }
 corruptHelper=false;
 await page.locator('#romBuildStart').click();
 await page.waitForFunction(()=>document.querySelector('#romBuildState')?.textContent?.startsWith('Building…'),{},{timeout:180000});
 assert.equal(await page.locator('#romBuildSave').count(),0);
 if(process.env.PB_NATIVE_UI_FULL==='1'){
  const progress=setInterval(async()=>{try{console.log('UI progress:',await page.locator('#romBuildState').innerText({timeout:3000}));}catch{}},30000);progress.unref();
  try{await Promise.race([page.locator('#romBuildSave').waitFor({timeout:60*60*1000}),page.getByText('The build stopped with an error.',{exact:true}).waitFor({timeout:60*60*1000}).then(async()=>{throw Error(await page.locator('#romBuildLog').innerText());})]);}finally{clearInterval(progress);}
  const finished=page.waitForEvent('download');await page.locator('#romBuildSave').click();const rom=await finished;
  const bytes=fs.readFileSync(await rom.path());assert.equal(bytes.length,33554432);assert.equal(bytes[0xb2],0x96);
  fs.writeFileSync(process.env.PB_NATIVE_UI_ROM,bytes);
  console.log('PASS complete app-originated 32 MiB native ROM written.');
 }else console.log('PASS correct local reviewed worker reached genuine build progress; ROM completion deliberately not asserted.');

 assert.deepEqual(errors,[]);
 console.log('PASS Native Pokémon source workshop 412px import, review, saved selection, reload, ZIP export, checksum refusal, retry to actual local compiler progress.');
}catch(error){console.error('UI failure state:',(await page.locator('#dialogBody').innerText().catch(()=>'' )).slice(-2000),errors);throw error;}finally{if(browser)await browser.close();else await ctx.close();await new Promise(r=>server.close(r));}
