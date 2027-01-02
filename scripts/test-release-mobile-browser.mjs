import {studioQAContext} from './qa-browser-fixture.mjs';
// Runs the actual editor modules/CSS with synthetic, non-game fixtures.
// Instrumentation exists only in the HTTP test response, never in the APK.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {crc32} from '../dist/zip.js';
const runtime=process.env.MAP_STUDIO_QA_RUNTIME;
if(!runtime)throw Error('Set MAP_STUDIO_QA_RUNTIME to the installed QA dependencies.');
const require=createRequire(path.resolve(runtime,'package.json')),{chromium}=require('playwright');
const candidateRoot=path.resolve('dist');let root=process.env.PB_UPGRADE_OLD_DIST?path.resolve(process.env.PB_UPGRADE_OLD_DIST):candidateRoot;const screens=path.resolve(process.env.MAP_STUDIO_SCREENSHOTS||'/tmp/pokebacon-release-screens');fs.mkdirSync(screens,{recursive:true});
const hook='\nglobalThis.__releaseQA={project:()=>project,sprites:()=>spriteTools,abilities:()=>abilityTools,events:()=>eventsUI,story:()=>storyTools,presentation:()=>presentationTools,source:()=>sourceTools,workspaceMenu,openWorkspace,persist,change,undo,redo,modal,esc,exportDialog,attachROM(reader,id){romSession={reader,id};},romBrowser};';
// A synthetic reviewed-profile identity exists only in this test HTTP response.
// Production profile selection remains exact hash-pinned and cannot use the fixture.
const pdFixtureRom=Buffer.alloc(0x1000000),pdFixtureTables={species:0x245ee0,moves:0x247094,baseStats:0x254784,items:0x3db028,battleMoves:0x250c04,itemCount:375},pdFixtureEvo=0x259754;
pdFixtureRom.write('BQA0',0xac);
for(const [key,at] of Object.entries({species:324,moves:328,baseStats:444,items:456,battleMoves:460}))pdFixtureRom.writeUInt32LE(0x08000000+pdFixtureTables[key],at);
const pdFirstEvo=pdFixtureEvo+5*8;pdFixtureRom.writeUInt16LE(4,pdFirstEvo);pdFixtureRom.writeUInt16LE(16,pdFirstEvo+2);pdFixtureRom.writeUInt16LE(2,pdFirstEvo+4);
const pdFixtureProfile={sha256:createHash('sha256').update(pdFixtureRom).digest('hex'),code:'BQA0',revision:0,crc:crc32(pdFixtureRom),label:'Synthetic evolution QA',engine:'firered',base:'firered_rev0_retail',dexBase:'POKEDEX_FIRERED_REV0',tables:pdFixtureTables,pc:0x03005010,evolutions:0x08000000+pdFixtureEvo};
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost'),name=url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1));
 if(name==='assets/private-sprite-library.json'){res.setHeader('Content-Type','application/json');res.end('null');return;}
 if(name==='__fixture.mjs'){res.setHeader('Content-Type','text/javascript');res.end(fs.readFileSync('scripts/synthetic-map-rom.mjs'));return;}
 const file=path.resolve(root,name);if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
 const mime=({'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.png':'image/png','.wasm':'application/wasm'})[path.extname(file)]||'application/octet-stream';
 if(mime==='application/octet-stream'&&req.headers['sec-fetch-dest']==='script')console.log('Unknown script MIME:',name);
 res.setHeader('Content-Type',mime);
 const bytes=fs.readFileSync(file);if(name==='pokedaisy-kit.js'&&root===candidateRoot){const marker='const stock=Object.freeze([';return res.end(bytes.toString().replace(marker,marker+JSON.stringify(pdFixtureProfile)+','));}res.end(name==='app.js'?bytes.toString()+hook:bytes);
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
 await page.goto('http://127.0.0.1:'+server.address().port);try{await page.waitForFunction(()=>globalThis.__releaseQA&&document.querySelector('#loading')?.hidden,{},{timeout:15000});}catch(error){throw Error('Editor did not open: '+errors.join('; ')+' / pending '+JSON.stringify([...pending])+' / '+await page.evaluate(()=>JSON.stringify({project:globalThis.__releaseQA?.project()?.name,images:[...document.images].map(i=>({src:i.src,complete:i.complete}))}))+' / '+await page.locator('body').innerText());}
 await page.screenshot({path:path.join(screens,'home-launch.png')});await leaveHome();
 if(process.env.PB_UPGRADE_OLD_DIST){
  const before=await page.evaluate(async()=>{
    const qa=globalThis.__releaseQA,{makeSpriteGroup}=await import('/sprite-workbench.js'),g=makeSpriteGroup('Upgrade fixture');
    g.views.front.frames[0][11*64+12]=5;
    qa.change(()=>{qa.project().spriteStudio={version:1,groups:[g],palettes:[],drafts:{}};});
    await qa.persist();
    return [qa.project().id,g.id,g.name,g.views.front.frames[0][11*64+12]];
  });
  assert.match(await page.locator('.brand').getAttribute('aria-label'),/4\.75\.2/);
  // Same origin, same existing IndexedDB. Change only the served app files.
  root=candidateRoot;
  await page.reload();await page.waitForFunction(()=>globalThis.__releaseQA&&document.querySelector('#loading')?.hidden);
  await leaveHome();
  assert.match(await page.locator('.brand').getAttribute('aria-label'),/4\.75\.3/);
  assert.deepEqual(await page.evaluate(id=>{
    const p=__releaseQA.project(),g=p.spriteStudio.groups.find(g=>g.id===id);
    return [p.id,g.id,g.name,g.views.front.frames[0][11*64+12]];
  },before[1]),before);
  console.log('PASS existing 4.75.3 IndexedDB project and original pixel preserved on 4.75.4 reload');
 }

 // PokéDaisy kit: genuine Export entry point, local-only inputs and fail-closed header impostor.
 await page.evaluate(()=>__releaseQA.exportDialog());
 await page.locator('#exportPokedaisyKit').click();
 await page.locator('#pdKitAuthor').fill('QA');
 await page.locator('#pdKitId').fill('qa.synthetic');
 const fake=Buffer.alloc(512);fake.write('BPRE',0xac);
 await page.locator('#pdKitBase').setInputFiles({name:'synthetic.gba',mimeType:'application/octet-stream',buffer:fake});
 await page.locator('#pdKitFinal').setInputFiles({name:'synthetic-final.gba',mimeType:'application/octet-stream',buffer:fake});
 await page.locator('#pdKitExport').click();
 await page.waitForFunction(()=>document.querySelector('#pdKitStatus').textContent.includes('exact supported stock'));
 assert.equal(await page.locator('#pdKitExport').isEnabled(),true);
 const pdOverflow=await page.evaluate(()=>{const el=document.querySelector('#dialogBody');return el.scrollWidth-el.clientWidth;});assert.ok(pdOverflow<=1);
 await page.locator('#pdKitId').fill('official.fake');
 await page.locator('#pdKitExport').click();await page.waitForFunction(()=>document.querySelector('#pdKitStatus').textContent.includes('not start with official'));
 console.log('PASS actual mobile PokéDaisy Export entry, local file selection and fail-closed unsupported profile/official ID');

 // Successful and refused exports use actual mobile UI and synthetic hash-pinned table fixture.
 await page.locator('#pdKitId').fill('qa.evolution');
 await page.locator('#pdKitBase').setInputFiles({name:'reviewed-fixture.gba',mimeType:'application/octet-stream',buffer:pdFixtureRom});
 const evo17=Buffer.from(pdFixtureRom);evo17.writeUInt16LE(17,pdFirstEvo+2);
 for(const [expected,rom] of [[16,pdFixtureRom],[17,evo17]]){
  await page.locator('#pdKitFinal').setInputFiles({name:'final.gba',mimeType:'application/octet-stream',buffer:rom});
  const download=page.waitForEvent('download');await page.locator('#pdKitExport').click();
  const dl=await download;assert.equal(dl.suggestedFilename(),'qa.evolution.pdkit');
  await page.waitForFunction(n=>document.querySelector('#pdKitStatus').textContent.includes('Evolution probe Lv '+n+' ·'),expected);
  const zip=fs.readFileSync(await dl.path()),len=zip.readUInt32LE(18),start=30+zip.readUInt16LE(26)+zip.readUInt16LE(28),manifest=zip.subarray(start,start+len).toString('utf8');
  assert.match(manifest,new RegExp('probeLevel = '+expected+' \\}'));
  assert.match(manifest,/\[config\.pokedex\]/);assert(manifest.includes(createHash('sha1').update(rom).digest('hex')));
 }
 const invalidEvo=Buffer.from(evo17);invalidEvo.writeUInt16LE(3,pdFirstEvo+4);
 await page.locator('#pdKitFinal').setInputFiles({name:'unrepresentable.gba',mimeType:'application/octet-stream',buffer:invalidEvo});
 const beforeRejected=context.pages().length;let rejectedDownload=false;const unexpected=()=>{rejectedDownload=true};page.on('download',unexpected);
 await page.locator('#pdKitExport').click();await page.waitForFunction(()=>document.querySelector('#pdKitStatus').textContent.includes('probe cannot be represented'));page.off('download',unexpected);assert.equal(rejectedDownload,false);assert.equal(context.pages().length,beforeRejected);assert(await page.locator('#pdKitExport').isEnabled());
 console.log('PASS actual mobile PokéDaisy validated final-table probe Lv16/Lv17, exact ZIP and blocked unrepresentable evolution');
 // Optional private originals exercise the production profile pins without
 // test injection or network uploads. Hosted synthetic workflows still run.
 const {POKEDAISY_KIT_PROFILES:reviewedPD}=await import('../dist/pokedaisy-kit.js');
 for(const p of reviewedPD.filter(p=>['BPGE','AXVE','AXPE'].includes(p.code))){
  const path=process.env['PB_PD_'+p.code];if(!path)continue;
  const original=fs.readFileSync(path);assert.equal(createHash('sha256').update(original).digest('hex'),p.sha256);
  const edited=Buffer.from(original);edited[p.tables.baseStats+28]=99;edited.writeUInt16LE(17,p.evolutions-0x08000000+5*8+2);
  await page.locator('#pdKitBase').setInputFiles({name:'original.gba',mimeType:'application/octet-stream',buffer:original});
  await page.locator('#pdKitFinal').setInputFiles({name:'final.gba',mimeType:'application/octet-stream',buffer:edited});
  const received=page.waitForEvent('download');await page.locator('#pdKitExport').click();const result=await received;
  await page.waitForFunction(()=>document.querySelector('#pdKitStatus').textContent.includes('Evolution probe Lv 17 ·'));
  const zip=fs.readFileSync(await result.path()),len=zip.readUInt32LE(18),start=30+zip.readUInt16LE(26)+zip.readUInt16LE(28),manifest=zip.subarray(start,start+len).toString('utf8');
  assert(manifest.includes(createHash('sha1').update(edited).digest('hex')));assert(manifest.includes('base = "'+p.base+'"'));assert(manifest.includes('itemCount = '+p.tables.itemCount));assert(manifest.includes('probeLevel = 17'));
  const rejected=Buffer.from(edited);rejected[p.ownerSites?.species[0]??324]^=4;
  await page.locator('#pdKitFinal').setInputFiles({name:'moved-table.gba',mimeType:'application/octet-stream',buffer:rejected});
  await page.locator('#pdKitExport').click();await page.waitForFunction(()=>document.querySelector('#pdKitStatus').textContent.includes('owner changed'));
  assert(await page.locator('#pdKitExport').isEnabled());console.log('PASS exact private '+p.label+' mobile PokéDaisy changed-data ZIP and modified owner rejection');
 }
 if(process.env.PB_PD_GHOST){
  const {POKEDAISY_HACK_PROFILES:reviewed}=await import('../dist/pokedaisy-kit.js'),[p]=reviewed,original=fs.readFileSync(process.env.PB_PD_GHOST);
  assert.equal(createHash('sha256').update(original).digest('hex'),p.sha256);
  const edited=Buffer.from(original);edited[p.tables.baseStats+28+6]=23;edited[p.tables.battleMoves+486*12+2]=23;edited.writeUInt16LE(18,p.evolutions-0x08000000+5*8+2);
  await page.locator('#pdKitBase').setInputFiles({name:'ghost-original.gba',mimeType:'application/octet-stream',buffer:original});
  await page.locator('#pdKitFinal').setInputFiles({name:'ghost-edited.gba',mimeType:'application/octet-stream',buffer:edited});
  const received=page.waitForEvent('download');await page.locator('#pdKitExport').click();const result=await received;
  await page.waitForFunction(()=>document.querySelector('#pdKitStatus').textContent.includes('Evolution probe Lv 18 ·'));
  const zip=fs.readFileSync(await result.path()),len=zip.readUInt32LE(18),start=30+zip.readUInt16LE(26)+zip.readUInt16LE(28),manifest=zip.subarray(start,start+len).toString('utf8');
  assert(manifest.includes(createHash('sha1').update(edited).digest('hex')));assert.match(manifest,/moveCount = 487/);assert.match(manifest,/probeLevel = 18/);assert.match(manifest,/typeNames = \[\[23, "Fairy"\]\]/);assert.match(manifest,/\[guide\]\nkeep = false/);
  const refused=Buffer.from(edited);refused[328]^=4;await page.locator('#pdKitFinal').setInputFiles({name:'ghost-relocated.gba',mimeType:'application/octet-stream',buffer:refused});
  await page.locator('#pdKitExport').click();await page.waitForFunction(()=>document.querySelector('#pdKitStatus').textContent.includes('owner changed'));assert(await page.locator('#pdKitExport').isEnabled());
  console.log('PASS exact private Ghost Grey mobile changed-data candidate, final digest, expanded move count, Fairy and evolution probe; relocated owner refused');
 }
 if(process.env.PB_PD_HNS){
  const {POKEDAISY_HACK_PROFILES:reviewed}=await import('../dist/pokedaisy-kit.js'),p=reviewed.find(p=>p.hns),original=fs.readFileSync(process.env.PB_PD_HNS);
  assert.equal(createHash('sha256').update(original).digest('hex'),p.sha256);
  const edited=Buffer.from(original),move=p.tables.moves+33*p.tables.moveStride+10;
  edited[p.tables.species+p.tables.speciesStride+6]=19;edited.writeUInt16LE((edited.readUInt16LE(move)&0x60)|19|(57<<7),move);
  await page.locator('#pdKitBase').setInputFiles({name:'hns-original.gba',mimeType:'application/octet-stream',buffer:original});
  await page.locator('#pdKitFinal').setInputFiles({name:'hns-edited.gba',mimeType:'application/octet-stream',buffer:edited});
  const received=page.waitForEvent('download');await page.locator('#pdKitExport').click();const result=await received;
  await page.waitForFunction(()=>document.querySelector('#pdKitStatus').textContent.includes('Inherited Heart & Soul evolution reader'));
  const zip=fs.readFileSync(await result.path()),len=zip.readUInt32LE(18),start=30+zip.readUInt16LE(26)+zip.readUInt16LE(28),manifest=zip.subarray(start,start+len).toString('utf8');
  assert(manifest.includes(createHash('sha1').update(edited).digest('hex')));assert.match(manifest,/kind = "HEART_AND_SOUL"/);assert.match(manifest,/base = "heart_and_soul"/);assert.match(manifest,/movePacked = true/);assert(!manifest.includes('evoLayout'));
  const refused=Buffer.from(edited);refused[move]^=0x20;await page.locator('#pdKitFinal').setInputFiles({name:'hns-category.gba',mimeType:'application/octet-stream',buffer:refused});
  await page.locator('#pdKitExport').click();await page.waitForFunction(()=>document.querySelector('#pdKitStatus').textContent.includes('preserve category bits'));assert(await page.locator('#pdKitExport').isEnabled());
  console.log('PASS exact private Heart & Soul mobile candidate with packed move fields, original expansion reader and exact final digest; category change refused');
 }

 if(process.env.PB_PD_RR){
  const {POKEDAISY_HACK_PROFILES:reviewed}=await import('../dist/pokedaisy-kit.js'),p=reviewed.find(p=>p.rr),original=fs.readFileSync(process.env.PB_PD_RR);
  assert.equal(createHash('sha256').update(original).digest('hex'),p.sha256);
  const edited=Buffer.from(original);edited[p.tables.baseStats+925*28+6]=23;edited[p.tables.battleMoves+825*12+2]=12;edited.writeUInt16LE(123,p.tables.items+747*44+16);
  await page.locator('#pdKitBase').setInputFiles({name:'rr-original.gba',mimeType:'application/octet-stream',buffer:original});
  await page.locator('#pdKitFinal').setInputFiles({name:'rr-edited.gba',mimeType:'application/octet-stream',buffer:edited});
  const received=page.waitForEvent('download');await page.locator('#pdKitExport').click();const result=await received;
  await page.waitForFunction(()=>document.querySelector('#pdKitStatus').textContent.includes('Inherited Radical Red CFRU evolution reader'));
  const zip=fs.readFileSync(await result.path()),len=zip.readUInt32LE(18),start=30+zip.readUInt16LE(26)+zip.readUInt16LE(28),manifest=zip.subarray(start,start+len).toString('utf8');
  assert(manifest.includes(createHash('sha1').update(edited).digest('hex')));assert.match(manifest,/kind = "RADICAL_RED"/);assert.match(manifest,/base = "radical_red_v4_1"/);assert.match(manifest,/moveNameLength = 17/);assert(!manifest.includes('evoLayout'));
  const refused=Buffer.from(edited);refused[p.tables.evolutions+16*8+2]^=1;await page.locator('#pdKitFinal').setInputFiles({name:'rr-evo.gba',mimeType:'application/octet-stream',buffer:refused});
  await page.locator('#pdKitExport').click();await page.waitForFunction(()=>document.querySelector('#pdKitStatus').textContent.includes('Unverified edit'));assert(await page.locator('#pdKitExport').isEnabled());
  console.log('PASS exact private Radical Red mobile candidate, CFRU inherited evolution table and extended data; evolution change refused');
 }




 await page.locator('#closeDialog').click();await page.waitForFunction(()=>!document.querySelector('#dialog').open);
 await page.evaluate(async()=>{
  const {chooseNPCAppearance}=await import('/npc-picker.js');
  const qa=globalThis.__releaseQA;
  chooseNPCAppearance({project:qa.project,session:()=>null,change:qa.change,
   esc:qa.esc,modal:qa.modal,
   error:e=>{throw e;}},{onPick:r=>{globalThis.__starterPick=r;},onBack:()=>{}});
 });
 await warmSaveWorker();
 await context.setOffline(true);
 await page.screenshot({path:path.join(screens,'offline-npc-starter-library.png')});
 await page.locator('#npcPickerSource').selectOption('starter');
 await page.locator('#npcPickerSearch').fill('green field');
 assert.equal(await page.locator('[data-npc-appearance]').count(),1);
 await page.locator('[data-npc-appearance]').click();
 assert.equal(await page.evaluate(()=>{const g=__releaseQA.project().spriteStudio.groups.find(g=>g.id===__starterPick.spriteGroupId);return g.views.overworld.frames.length;}),9);
 await context.setOffline(false);
 await page.evaluate(async()=>{
  const {syntheticSpriteLibraryGame}=await import('/__fixture.mjs');
  globalThis.__spriteFixtures=await Promise.all([syntheticSpriteLibraryGame(1),syntheticSpriteLibraryGame(2)]).then(a=>a.map(b=>Array.from(b)));
 });
 const [a,b]=await page.evaluate(()=>__spriteFixtures);
 await page.locator('#npcPickerBundled').click();
 assert.equal(await page.locator('#spriteLibraryType option[value=trainers]').count(),0);
 // Simulate the installed library's previous schema without seeding any art
 // from external games. The second import must fill portraits in-place.
 await page.evaluate(async bytes=>{
  const lib=await import('/sprite-library.js');
  await lib.importSpriteGame(new File([Uint8Array.from(bytes)],'Game Green.gba'));
  const [game]=await lib.localSpriteGames();
  delete game.trainers;
  await new Promise((resolve,reject)=>{
   const request=indexedDB.open('pokebacon-personal-sprite-library',1);
   request.onerror=()=>reject(request.error);
   request.onsuccess=()=>{
    const db=request.result,tx=db.transaction('games','readwrite');tx.objectStore('games').put(game);
    tx.oncomplete=()=>{db.close();resolve();};tx.onabort=()=>{db.close();reject(tx.error);};
   };
  });
 },b);
 await page.locator('#libraryFiles').setInputFiles([
  {name:'Game Red.gba',mimeType:'application/octet-stream',buffer:Buffer.from(a)},
  {name:'Broken.gba',mimeType:'application/octet-stream',buffer:Buffer.alloc(512)},
  {name:'Game Green.gba',mimeType:'application/octet-stream',buffer:Buffer.from(b)},
  {name:'Second copy.gba',mimeType:'application/octet-stream',buffer:Buffer.from(a)}
 ]);
 await page.waitForFunction(()=>document.querySelector('#spriteLibraryStatus')?.textContent.includes('already in the library'));
 const result=await page.locator('#spriteLibraryStatus').innerText();
 assert.match(result,/Game Red.gba: 1 people, 1 Pokémon, 0 trainer portraits/);assert.match(result,/Game Green.gba: refreshed · 1 people, 1 Pokémon, 148 trainer portraits/);assert.match(result,/Broken.gba: No supported sprite tables/);
 const originalGames=await page.evaluate(async()=>(await (await import('/sprite-library.js')).localSpriteGames()).map(g=>[g.id,g.name]));
 const greenId=originalGames.find(r=>r[1]==='Game Green')[0];
 assert.equal(await page.locator('#spriteLibraryManage').isVisible(),false);
 await page.locator('#spriteLibraryGame').selectOption(greenId);
 await page.locator('#spriteLibraryManage summary').click();
 await page.locator('#spriteLibraryName').fill('   ');
 await page.locator('#renameLibraryGame').click();
 await page.waitForFunction(()=>document.querySelector('#spriteLibraryStatus')?.textContent.includes('1–120'));
 await context.setOffline(true);
 await page.locator('#spriteLibraryName').fill('Game Red');
 await page.locator('#renameLibraryGame').click();
 await page.waitForFunction(()=>document.querySelector('#spriteLibraryStatus')?.textContent.includes('saved as Game Red'));
 const sameNameOptions=await page.locator('#spriteLibraryGame option').allTextContents();
 assert.equal(sameNameOptions.filter(t=>/^Game Red \([a-f0-9]{8}\)$/.test(t)).length,2);
 assert.equal(await page.locator('#spriteLibraryGame').inputValue(),greenId);
 await page.locator('#spriteLibraryName').fill('  Johto   Test  ');
 await page.locator('#renameLibraryGame').click();
 await page.waitForFunction(()=>document.querySelector('#spriteLibraryStatus')?.textContent.includes('saved as Johto Test'));
 await context.setOffline(false);
 const beforeReload=await page.evaluate(async()=>(await (await import('/sprite-library.js')).localSpriteGames()).map(g=>[g.id,g.name]));
 assert.equal(beforeReload.length,2);
 await page.reload();await page.waitForFunction(()=>globalThis.__releaseQA&&document.querySelector('#loading')?.hidden);await leaveHome();
 await page.evaluate(()=>__releaseQA.sprites().open());
 if(await page.locator('.sprite-mobile-title').isVisible())await page.locator('.sprite-mobile-title').click();
 await page.locator('#spriteLocalLibrary, #spriteGroupLibrary').click();
 await page.locator('#spriteLibraryGame').waitFor();
 await warmSaveWorker();
 await context.setOffline(true);
 await page.locator('#spriteLibraryType').selectOption('pokemon');
 await page.locator('#bundledNPCSearch').fill('art');
 assert.equal(await page.locator('[data-bundled-npc]').count(),2);
 await page.locator('#spriteLibraryGame').selectOption(beforeReload.find(r=>r[1]==='Johto Test')[0]);
 assert.equal(await page.locator('[data-bundled-npc]').count(),1);
 await page.locator('[data-bundled-npc]').click();
 await page.waitForFunction(()=>__releaseQA.sprites().state.pixels?.[0]===2);
 assert.equal(await page.evaluate(()=>__releaseQA.sprites().state.choice.side),'front');
 const stored=await page.evaluate(async()=>{
  const games=await (await import('/sprite-library.js')).localSpriteGames();
  return games.map(g=>({keys:Object.keys(g).sort(),trainers:g.trainers.length,names:g.pokemon.map(p=>p.name),first:atob(g.people[0].frames[0]).charCodeAt(0)})).sort((a,b)=>a.first-b.first);
 });
 assert.deepEqual(stored.map(g=>g.first),[1,2]);assert.ok(stored.every(g=>g.keys.join(',')==='id,name,people,pokemon,trainers'&&g.names[0].toUpperCase().includes('ART')));
 assert.deepEqual(stored.map(g=>g.trainers),[0,148]);
 await page.locator('.sprite-mobile-title').click();
 await page.locator('#spriteLocalLibrary').click();
 await page.locator('#spriteLibraryType').selectOption('trainers');
 assert.match(await page.locator('#spriteLibraryCount').innerText(),/1–36 of 148/);
 await page.locator('#spriteLibraryNext').click();
 assert.match(await page.locator('#spriteLibraryCount').innerText(),/37–72 of 148/);
 await page.locator('#spriteLibraryGame').selectOption(beforeReload.find(r=>r[1]==='Game Red')[0]);
 assert.equal(await page.locator('[data-bundled-npc]').count(),0);
 await page.locator('#spriteLibraryGame').selectOption(beforeReload.find(r=>r[1]==='Johto Test')[0]);
 await page.locator('#spriteLibraryGame').selectOption('all');
 await page.locator('#bundledNPCSearch').fill('johto #147');
 assert.equal(await page.locator('[data-bundled-npc]').count(),1);
 await page.locator('[data-bundled-npc]').click();
 await page.waitForFunction(()=>__releaseQA.sprites().state.choice.side==='portrait');
 assert.deepEqual(await page.evaluate(()=>{
  const {choice,pixels}=__releaseQA.sprites().state,g=__releaseQA.project().spriteStudio.groups.find(g=>g.id===choice.id);
  return [g.name,Object.keys(g.views),g.views.portrait.width,g.views.portrait.height,pixels[0],pixels[2]];
 }),['Trainer 147',['portrait'],64,64,3,0]);
 await page.evaluate(()=>__releaseQA.persist());
 assert.equal(await page.locator('#saveState').evaluate(el=>el.classList.contains('error')),false);
 await context.setOffline(false);
 await page.evaluate(async()=>{
  document.querySelector('#dialog').close();const qa=globalThis.__releaseQA,{makeSpriteGroup}=await import('/sprite-workbench.js'),g=makeSpriteGroup('Player outfit test');
  // Simple original pixel figure; no ROM or bundled character artwork.
  const pixels=g.views.front.frames[0];for(let y=12;y<48;y++)for(let x=23;x<41;x++)if(y<26||x<30||x>33)pixels[y*64+x]=y<26?5:3;
  qa.change(()=>{qa.project().spriteStudio={version:1,groups:[g],palettes:[],drafts:{}};});await qa.sprites().open({kind:'custom',id:g.id,side:'front'});
 });
 await page.locator('.sprite-mobile-shell').waitFor({state:'visible'});
 for(const [width,height] of [[360,800],[412,915],[640,360]]){
  await page.setViewportSize({width,height});
  const bounds=await page.evaluate(()=>{const stage=document.querySelector('.sprite-mobile-stage').getBoundingClientRect(),rail=document.querySelector('.sprite-mobile-rail').getBoundingClientRect(),save=document.querySelector('#spriteMobileSave').getBoundingClientRect();return{stageHeight:stage.height,stageBottom:stage.bottom,railTop:rail.top,railRight:rail.right,saveBottom:save.bottom,windowHeight:innerHeight,windowWidth:innerWidth};});
  assert.ok(bounds.stageHeight>=85,JSON.stringify(bounds));assert.ok(bounds.stageBottom<=bounds.railTop+1);assert.ok(bounds.railRight<=width+1);assert.ok(bounds.saveBottom<=height);
  for(const tool of ['pencil','erase','fill','pick','pan','select'])await page.locator('.sprite-mobile-rail [data-sprite-tool="'+tool+'"]').click();
 }
 await page.setViewportSize({width:412,height:915});await page.locator('[data-sprite-tool="pencil"]').click();
 const before=await page.evaluate(()=>[...__releaseQA.sprites().state.pixels]);const canvas=await page.locator('#spriteCanvas').boundingBox();
 await page.touchscreen.tap(canvas.x+canvas.width*.2,canvas.y+canvas.height*.2);await page.locator('#spriteMobileSave').click();
 const painted=await page.evaluate(()=>[...__releaseQA.sprites().state.pixels]);assert.notDeepEqual(painted,before);
 await page.locator('#spriteUndo').click();assert.deepEqual(await page.evaluate(()=>[...__releaseQA.sprites().state.pixels]),before);await page.locator('#spriteRedo').click();
 await page.screenshot({path:path.join(screens,'sprite-workspace-412.png')});
 for(const [label,pane] of [['Colours','palette'],['Frames','frames'],['Layers','layers'],['Trace','reference'],['File','file'],['Tools','tools']]){
  await page.locator('.sprite-mobile-rail').getByRole('button',{name:label,exact:true}).click();await page.locator('#sprite-mobile-'+pane).waitFor({state:'visible'});
  if(pane==='tools')assert.equal(await page.locator('#spriteCopy').isVisible(),true);
  if(pane==='reference')assert.equal(await page.locator('#spriteComparisonPin').isVisible(),true);
  if(pane==='palette'){
   const palette=await page.locator('#spritePalette').boundingBox();for(const swatch of await page.locator('#spritePalette button').all()){const rect=await swatch.boundingBox();assert.ok(rect.x>=palette.x-1&&rect.x+rect.width<=palette.x+palette.width+1,'All sixteen swatches fit the phone pane');}
   await page.screenshot({path:path.join(screens,'sprite-colours-412.png')});
  }
  await page.locator('.sprite-mobile-sheet-close').click();
 }
 // Same phone Sprite Workshop path as a PNG NPC upload. Import a stock-order strip
 // and verify that switching views, tapping cells and reloading never changes frame ownership.
 await page.evaluate(async()=>{
  const qa=__releaseQA,{makeSpriteGroup}=await import('/sprite-workbench.js'),g=makeSpriteGroup('Overworld sheet QA',{human:true});
  g.views.portrait.frames[0][65]=1;qa.change(()=>qa.project().spriteStudio.groups.push(g));await qa.sprites().open({kind:'custom',id:g.id,side:'overworld'});
 });
 const sheetOpen=async()=>{
  await page.locator('.sprite-mobile-rail').getByRole('button',{name:'File',exact:true}).click();
  const data=await page.evaluate(()=>{
   const c=document.createElement('canvas');c.width=144;c.height=32;const ctx=c.getContext('2d');
   for(let i=0;i<9;i++){ctx.fillStyle=i===3?'#ff0000':'#00ff00';ctx.fillRect(i*16+i,10,1,1);}
   return c.toDataURL().split(',')[1];
  });
  await page.locator('#spriteFile').setInputFiles({name:'walking-strip.png',mimeType:'image/png',buffer:Buffer.from(data,'base64')});
  await page.getByRole('heading',{name:'Import overworld sheet'}).waitFor();
 };
 const readFrames=()=>page.evaluate(()=>__releaseQA.project().spriteStudio.groups[1].views.overworld.frames);
 const colours=()=>page.evaluate(async()=>{const {spriteViewPalette}=await import('/sprite-workbench.js'),g=__releaseQA.project().spriteStudio.groups[1];return {portrait:spriteViewPalette(g,'portrait'),overworld:spriteViewPalette(g,'overworld'),shared:g.normal,overworldShiny:spriteViewPalette(g,'overworld',true),portraitPixel:g.views.portrait.frames[0][65]};});
 const originalColours=await colours();
 await sheetOpen();await page.locator('#spriteSheetImportBack').click();assert.ok((await readFrames()).every(f=>f.every(n=>!n)));
 await sheetOpen();
 await page.getByRole('button',{name:'Replace nine frames'}).click();
 assert.match(await page.locator('#spriteSheetImportError').innerText(),/Choose how the poses/);
 assert.ok((await readFrames()).every(f=>f.every(n=>!n)),'Unknown order cannot overwrite frames');
 await page.locator('#spriteSheetOrder').selectOption('stands');await page.locator('#spriteSheetColours').selectOption('extract');
 await page.getByRole('button',{name:'Replace nine frames'}).click();
 await page.waitForFunction(()=>document.querySelector('#spriteSheetMode')?.getAttribute('aria-pressed')==='true');
 const sheetColours=await colours();
 assert.notDeepEqual(sheetColours.overworld,originalColours.overworld);
 assert.deepEqual({...sheetColours,overworld:originalColours.overworld},originalColours,'Palette extraction must not change portrait, shared, or shiny palettes');
 const imported=await readFrames();assert.deepEqual(imported.map(f=>f.findIndex(Boolean)),[0,3,4,1,5,6,2,7,8].map(i=>160+i));
 const canvasTap=async(x,y,w,h)=>{const b=await page.locator('#spriteCanvas').boundingBox();await page.touchscreen.tap(b.x+b.width*x/w,b.y+b.height*y/h);};
 await canvasTap(16.5,3.5,52,100);assert.deepEqual(await readFrames(),imported,'Sheet gutter must not paint');
 await canvasTap(23.5,37.5,52,100);
 assert.equal(await page.locator('#spriteActiveFrame').textContent(),'Up · step 1');
 const changed=await readFrames();assert.notDeepEqual(changed[4],imported[4]);assert.deepEqual(changed.filter((_,i)=>i!==4),imported.filter((_,i)=>i!==4));
 await page.locator('#spriteFrameMode').click();await page.locator('#spritePrevGhost').check();
 const pixel=()=>page.locator('#spriteCanvas').evaluate(c=>c.getContext('2d').getImageData(1*c.width/16+3,10*c.height/32+3,1,1).data[3]);
 assert.ok(await pixel()>0,'Previous pose is visible where active pose is transparent');assert.deepEqual(await readFrames(),changed,'Ghost is never saved');
 await page.locator('#spritePrevGhost').uncheck();assert.equal(await pixel(),0);
 await page.locator('#spriteUndo').click();assert.deepEqual(await readFrames(),imported);await page.locator('#spriteRedo').click();
 await page.locator('#spriteSheetMode').click();await page.screenshot({path:path.join(screens,'npc-sheet-412.png')});
 await page.locator('#spriteFrameMode').click();
 await page.locator('.sprite-mobile-rail').getByRole('button',{name:'Layers',exact:true}).click();
 await page.locator('#spriteAddLayer').click();await page.locator('.sprite-mobile-sheet-close').click();
 await sheetOpen();await page.locator('#spriteSheetOrder').selectOption('grouped');await page.getByRole('button',{name:'Replace nine frames'}).click();
 assert.match(await page.locator('#spriteSheetImportError').innerText(),/Keep your existing layers/);
 assert.deepEqual(await readFrames(),changed,'Refused import does not replace another frame');
 await page.locator('#spriteSheetImportBack').click();await page.locator('#spriteMobileSave').click();
 await page.evaluate(async()=>{await __releaseQA.persist();});await page.reload();await page.waitForFunction(()=>__releaseQA&&document.querySelector('#loading')?.hidden);await leaveHome();
 assert.deepEqual(await page.evaluate(()=>__releaseQA.project().spriteStudio.groups[0].views.front.frames[0]),painted);
 assert.deepEqual(await readFrames(),changed,'All nine frames persist across reload');
 assert.deepEqual(await colours(),sheetColours,'View palette and untouched portrait survive IndexedDB reopen');
 await page.evaluate(async()=>{const qa=__releaseQA;await qa.sprites().open({kind:'custom',id:qa.project().spriteStudio.groups[1].id,side:'portrait'});});
 const portraitPng=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=64;c.height=64;const ctx=c.getContext('2d');ctx.fillStyle='#ff00ff';ctx.fillRect(1,1,1,1);return c.toDataURL().split(',')[1];});
 const openPortraitImport=async()=>{
  await page.locator('.sprite-mobile-rail').getByRole('button',{name:'File',exact:true}).click();
  await page.locator('#spriteFile').setInputFiles({name:'portrait.png',mimeType:'image/png',buffer:Buffer.from(portraitPng,'base64')});
  await page.getByRole('heading',{name:'Import / resize picture'}).waitFor();
 };
 await openPortraitImport();await page.getByRole('button',{name:'Import frame',exact:true}).click();
 assert.deepEqual((await colours()).portrait,sheetColours.portrait,'Keep palette does not extract');
 await openPortraitImport();await page.locator('#spriteImportPalette').selectOption('extract');await page.getByRole('button',{name:'Import frame',exact:true}).click();
 assert.equal((await colours()).portrait[1],'#ff00ff');assert.deepEqual((await colours()).overworld,sheetColours.overworld);
 await page.locator('#spriteUndo').click();assert.deepEqual((await colours()).portrait,sheetColours.portrait,'Undo restores inherited palette');
 await page.evaluate(async()=>{
  document.querySelector('#dialog').close();const qa=__releaseQA,{syntheticROM}=await import('/__fixture.mjs'),{compileScript}=await import('/script-engine.js'),{GbaMaps}=await import('/rom.js'),{indexNativeStory}=await import('/native-story.js');
  const bytes=syntheticROM(),compiled=compileScript('@start:\ncheckflag 0x200\nmessage @text\nend\n@text:\n= Ren: Find the Aipom key.$\n',0x5000,'frlg');bytes.set(compiled.bytes,0x5000);new DataView(bytes.buffer).setUint32(0x3060,0x08005000,true);
  const reader=await new GbaMaps(bytes).discover(),graph=await indexNativeStory(reader,{mapKeys:['0.0']});qa.attachROM(reader,'synthetic-event');qa.change(()=>{qa.project().nativeStory={'synthetic-event':graph};});qa.story().open();
 });
 await page.locator('#nativeStoryFind').click();await page.locator('#storyEventQuery').fill('Aipom');
 assert.match(await page.locator('#storyEventResults').innerText(),/Ren/);await page.screenshot({path:path.join(screens,'event-finder-412.png')});
 await page.locator('[data-story-event-result]').first().click();await page.locator('#nativeStoryFind').waitFor({state:'visible'});
 await page.locator('#nativeStoryArrange').click();await page.locator('#flowConditionQuick').click();
 await page.locator('#flowConditionName').fill('Has the gate key');await page.locator('#flowConditionNameSave').click();
 await page.locator('#flowConditionTrueText').fill('The gate is open.');await page.locator('#flowConditionFalseText').fill('Find the key first.');
 await page.locator('#flowConditionPanel > summary').scrollIntoViewIfNeeded();await page.screenshot({path:path.join(screens,'guided-condition-412.png')});
 const footer=await page.locator('#dialogFooter').boundingBox();assert.ok(footer.y>=0&&footer.y+footer.height<=915,'Flow save controls stay inside the phone viewport');
 await page.locator('#flowConditionInsert').click();assert.equal(await page.locator('#flowError').innerText(),'');
 assert.match(await page.locator('#flowList').innerText(),/The gate is open/);assert.match(await page.locator('#flowList').innerText(),/Find the key first/);
 await page.locator('#submitDialog').click();
 const event=await page.evaluate(async()=>{await __releaseQA.persist();const g=__releaseQA.project().nativeStory['synthetic-event'];return{symbols:g.symbols,flowCount:Object.keys(g.edits.flows).length};});
 assert.equal(event.symbols.flags[512],'Has the gate key');assert.equal(event.flowCount,1);
 await page.reload();await page.waitForFunction(()=>globalThis.__releaseQA&&document.querySelector('#loading')?.hidden);await leaveHome();
 assert.equal(await page.evaluate(()=>__releaseQA.project().nativeStory['synthetic-event'].symbols.flags[512]),'Has the gate key');
 assert.equal(await page.evaluate(()=>Object.keys(__releaseQA.project().nativeStory['synthetic-event'].edits.flows).length),1);
 // Shared-script safety on a real 412px browser: where-used list, confirmation
 // gate on shared edits, no gate for an event with its own script, and the
 // "Edit only this event" route into the flow editor.
 await page.evaluate(async()=>{
  document.querySelector('#dialog')?.close();
  const qa=__releaseQA,{syntheticROM}=await import('/__fixture.mjs'),{compileScript}=await import('/script-engine.js'),{GbaMaps}=await import('/rom.js'),{indexNativeStory}=await import('/native-story.js');
  const bytes=syntheticROM(),dv=new DataView(bytes.buffer);
  bytes[0x3000]=3;dv.setUint32(0x3004,0x08003200,true);
  for(let i=0;i<3;i++){bytes[0x3200+i*24]=i+1;dv.setUint32(0x3210+i*24,i<2?0x08005000:0x08005100,true);}
  bytes.set(compileScript('@start:\nmessage @text\nend\n@text:\n= Shared dialogue.$\n',0x5000,'frlg').bytes,0x5000);
  bytes.set(compileScript('@start:\nmessage @text\nend\n@text:\n= Private dialogue.$\n',0x5100,'frlg').bytes,0x5100);
  const reader=await new GbaMaps(bytes).discover(),graph=await indexNativeStory(reader,{mapKeys:['0.0']});
  qa.attachROM(reader,'shared-event');qa.change(()=>{qa.project().nativeStory={...qa.project().nativeStory,'shared-event':graph};});qa.story().open();
 });

 const sharedPick=async(query)=>{await page.locator('#nativeStoryFind').click();await page.locator('#storyEventQuery').fill(query);await page.locator('[data-story-event-result]').first().click();await page.locator('#nativeStoryFind').waitFor({state:'visible'});if(await page.locator('#nativeStorySheetExtra').isHidden())await page.locator('#nativeStorySheet').click();await page.selectOption('#nativeStoryView','steps');};
 const sharedOpenCommand=async()=>{const closed=page.locator('details:has([data-native-command]):not([open]) > summary');if(await closed.count())await closed.first().click();await page.locator('[data-native-command]:visible').first().click();};
 const sharedEdits=()=>page.evaluate(()=>{const n=__releaseQA.project().nativeStory['shared-event'];return{commands:Object.keys(n.edits.commands).length,texts:Object.keys(n.edits.texts).length,flows:Object.keys(n.edits.flows||{}).length};});
 // 1. A shared command: the dialog itemises every entry and asks for confirmation.
 await sharedPick('Shared');
 await sharedOpenCommand();await page.locator('#nativeSharedOk').waitFor({state:'visible'});
 assert.match(await page.locator('.native-shared-note').innerText(),/also affects 1 other event in 1 map/);
 assert.match(await page.locator('.native-where-used > summary').innerText(),/Where this is used \(2\)/);
 await page.locator('.native-where-used > summary').click();
 const sharedListed=await page.locator('.native-where-used li').allInnerTexts();
 assert.equal(sharedListed.length,2);assert.ok(sharedListed.some(t=>/\(this event\)/.test(t)),'current event is marked');assert.ok(sharedListed.every(t=>/PALLET TOWN/.test(t)));
 await page.locator('#nativeSharedOk').scrollIntoViewIfNeeded();await page.screenshot({path:path.join(screens,'shared-command-412.png')});
 const sharedBox=await page.locator('#nativeSharedOk').boundingBox();assert.ok(sharedBox.width>=24&&sharedBox.height>=24,'confirm tick is a phone-sized target');
 assert.ok(await page.locator('#nativeEditOnlyThis').isVisible());
 const sharedFooter=await page.locator('#dialogFooter').boundingBox();assert.ok(sharedFooter.y>=0&&sharedFooter.y+sharedFooter.height<=915,'save controls stay inside the viewport');
 // Saving without confirming is refused and changes nothing.
 await page.locator('#submitDialog').click();await page.locator('#dialogError').waitFor({state:'visible'});
 assert.match(await page.locator('#dialogError').innerText(),/also changes 1 other event\. Tick the box/);
 assert.ok(await page.locator('#nativeSharedOk').isVisible(),'dialog stays open');assert.deepEqual(await sharedEdits(),{commands:0,texts:0,flows:0});
 // Confirmed saves go through.
 await page.locator('#nativeSharedOk').check();await page.locator('#submitDialog').click();await page.locator('#nativeSharedOk').waitFor({state:'hidden'});
 // 2. Shared dialogue is gated the same way.
 await page.locator('[data-native-text]:visible').first().click();await page.locator('#nativeText0').waitFor({state:'visible'});
 await page.locator('#nativeText0').fill('Changed for everyone.');
 await page.locator('#submitDialog').click();await page.locator('#dialogError').waitFor({state:'visible'});assert.deepEqual(await sharedEdits(),{commands:0,texts:0,flows:0});
 await page.locator('#nativeSharedOk').check();await page.locator('#submitDialog').click();await page.locator('#nativeText0').waitFor({state:'hidden'});
 assert.equal((await sharedEdits()).texts,1);
 await page.evaluate(()=>{const n=__releaseQA.project().nativeStory['shared-event'];__releaseQA.change(()=>{n.edits.texts={};});});
 // 3. An event with its own script is not gated.
 await sharedPick('Private');
 await sharedOpenCommand();await page.locator('.native-shared-note').waitFor({state:'visible'});
 assert.match(await page.locator('.native-shared-note').innerText(),/No other event uses this/);
 assert.equal(await page.locator('#nativeSharedOk').count(),0);assert.equal(await page.locator('#nativeEditOnlyThis').count(),0);
 await page.screenshot({path:path.join(screens,'private-command-412.png')});
 await page.locator('#cancelDialog').click();
 // 4. "Edit only this event" opens the flow editor and saves nothing by itself.
 await sharedPick('Shared');
 await sharedOpenCommand();await page.locator('#nativeEditOnlyThis').waitFor({state:'visible'});
 await page.locator('#nativeEditOnlyThis').click();await page.locator('#flowList').waitFor({state:'visible'});
 await page.screenshot({path:path.join(screens,'edit-only-this-event-412.png')});
 assert.deepEqual(await sharedEdits(),{commands:0,texts:0,flows:0});
 // Actual 412px mobile-browser flow: original ROM byte -> typed table -> HMA
 // anchor import -> split IndexedDB project save and re-open.
 await page.evaluate(async()=>{
  document.querySelector('#dialog')?.close();
  const {syntheticROM}=await import('/__fixture.mjs'),{GbaMaps}=await import('/rom.js');
  const rom=syntheticROM();new DataView(rom.buffer).setUint32(0x550,0x08000680,true);
  const reader=await new GbaMaps(rom).discover();
  __releaseQA.attachROM(reader,'hma-fixture');
  __releaseQA.romBrowser();
  const q=x=>document.querySelector(x);q('#romClear').click();q('#romAll').click();
  if(q('#romSelectedCount').textContent.split(' ')[0]!==String(reader.maps.length))throw Error('Select all did not select every map: '+q('#romSelectedCount').textContent);
  q('#romSearch').value='zzzz-no-match';q('#romSearch').dispatchEvent(new Event('input'));q('#romClear').click();q('#romAll').click();
  if(!q('#romSelectedCount').textContent.startsWith('0 '))throw Error('Select all selected maps hidden by the search filter');
  q('#romSearch').value='';q('#romSearch').dispatchEvent(new Event('input'));q('#romClear').click();q('#dialog').close();
  await __releaseQA.openWorkspace('source');
 });
 await page.locator('#sourceToolsToggle').click();
 await page.locator('#sourceHexWorkspace').click();
 await page.locator('#hmaGoto').fill('0xA0');await page.locator('#hmaGo').click();
 assert.equal(await page.locator('#hmaEditAt').inputValue(),'0xA0');
 await page.locator('#hmaEditHex').fill('5A');
 await page.locator('#hmaStage').click();
 assert.equal(await page.evaluate(()=>__releaseQA.project().hexStudio.sources['hma-fixture'].patches.find(p=>p.at===0xa0)?.after),90);
 await page.locator('[data-hex-tab="tables"]').click();
 await page.locator('#hmaCreateTable').click();
 await page.locator('#hmaLayoutName').fill('Imported original table');
 await page.locator('#hmaLayoutAt').fill('0x680');
 await page.locator('#hmaLayoutStride').fill('4');
 await page.locator('#hmaLayoutCount').fill('3');
 await page.locator('#submitDialog').click();
 await page.locator('[data-table-row="0"]').click();
 await page.locator('#hmaCellValue').fill('25');
 await page.locator('#submitDialog').click();
 assert.equal(await page.evaluate(()=>__releaseQA.project().hexStudio.sources['hma-fixture'].tables[0].count),3);
 await page.locator('[data-hex-tab="metadata"]').click();
 const metadataText=["[[NamedAnchors]]","Name = '''test.original.records'''","Address = 0x000680","Format = '''[value::]3'''","[[Unknown]]","Future = '''preserve me'''"].join('\n')+'\n';
 await page.locator('#hmaTomlInput').setInputFiles({name:'user-hma.toml',mimeType:'text/plain',buffer:Buffer.from(metadataText)});
 await page.waitForFunction(()=>document.querySelectorAll('[data-hma-anchor]').length===1);
 assert.match(await page.locator('#hmaHexBody').innerText(),/test.original.records/);
 await page.locator('[data-hma-refs]').first().click();
 assert.match(await page.locator('#hmaPointerReport').innerText(),/0x550/i);
 await page.locator('#hmaPointerSite').fill('0x550');
 await page.locator('#hmaInspectPtr').click();
 await page.locator('#hmaJumpPtr').click();
 assert.equal(await page.locator('#hmaEditAt').inputValue(),'0x680');
 await page.locator('[data-hex-tab="metadata"]').click();
 await page.locator('[data-hma-auto]').first().click();
 assert.match(await page.locator('#hmaHexBody').innerText(),/test.original.records/);
 await page.locator('#hmaRepointTable').click();
 assert.match(await page.locator('#dialog').innerText(),/0x550/i);
 await page.locator('#submitDialog').click();
 assert.equal(await page.evaluate(()=>__releaseQA.project().hexStudio.sources['hma-fixture'].repoints?.[0]?.sites[0]),0x550);
 await page.locator('[data-hex-tab="metadata"]').click();
 await page.locator('[data-hma-anchor]').first().click();
 assert.equal(await page.locator('#hmaEditAt').inputValue(),'0x680');
 await page.locator('#hmaGo').click();
 await page.locator('#hmaGoto').fill('0x550');
 await page.locator('#hmaGo').click();
 await page.locator('#hmaBack').click();
 assert.equal(await page.locator('#hmaEditAt').inputValue(),'0x680');
 await page.locator('#hmaForward').click();
 assert.equal(await page.locator('#hmaEditAt').inputValue(),'0x550');
 await page.locator('[data-hex-tab="changes"]').click();
 assert.match(await page.locator('#hmaHexBody').innerText(),/staged bytes/);
 await page.screenshot({path:path.join(screens,'hma-hex-tables-412.png')});
 await page.evaluate(async()=>{await __releaseQA.persist();});
 await page.reload();await page.waitForFunction(()=>__releaseQA&&document.querySelector('#loading')?.hidden);await leaveHome();
 const restored=await page.evaluate(()=>{
  const state=__releaseQA.project().hexStudio?.sources?.['hma-fixture'];
  return {writes:state?.patches?.length,hex:state?.patches?.find(p=>p.at===0xa0)?.after,value:state?.patches?.find(p=>p.at===0x680)?.after,table:state?.tables?.[0]?.name,toml:state?.hmaToml,repoint:state?.repoints?.[0]?.sites[0],autoTable:state?.tables?.length};
 });
 assert.equal(restored.hex,90);assert.equal(restored.value,25);
 assert.equal(restored.table,'Imported original table');
 assert.equal(restored.toml,metadataText);
 assert.equal(restored.repoint,0x550);
 assert.equal(restored.autoTable,2);
 {
 await page.setViewportSize({width:412,height:915});
 const makeHexFixture=async()=>page.evaluate(async()=>{
  const {syntheticROM}=await import('/__fixture.mjs'),{GbaMaps}=await import('/rom.js'),{encodeScriptText}=await import('/script-engine.js');
  const rom=syntheticROM();rom.set([65,66,65,66],0x1E010);
  const gameText=encodeScriptText('Hello');rom.set(gameText,0x1E060);rom.set(gameText,0x1E080);
  rom.set(encodeScriptText('Goodbye'),0x1E0C0);const pointers=new DataView(rom.buffer,rom.byteOffset,rom.byteLength);pointers.setUint32(0x1E0A1,0x0801E0C0,true);pointers.setUint32(0x1E0B0,0x0801E0C0,true);
  const reader=await new GbaMaps(rom,'Reviewed-fixture.gba').discover();
  __releaseQA.attachROM(reader,'hma-reviewed-fixture');globalThis.__hmaFixtureBytes=Array.from(reader.bytes);
  await __releaseQA.openWorkspace('hex');return Array.from(gameText);
 });
 const gameText=await makeHexFixture();
 const hexOf=a=>Array.from(a,v=>v.toString(16).padStart(2,'0').toUpperCase()).join(' ');
 const staged=()=>page.evaluate(()=>__releaseQA.project().hexStudio?.sources?.['hma-reviewed-fixture']?.patches||[]);
 const gotoHex=async v=>{if(!await page.locator('#hmaGoto').count())await page.locator('[data-hex-tab="hex"]').click();await page.locator('#hmaGoto').fill(v);await page.locator('#hmaGo').click();};
 const readRange=async(at,length)=>{await page.locator('#hmaEditAt').fill(at);await page.locator('#hmaRangeLength').fill(String(length));await page.locator('#hmaRangeRead').click();return (await page.locator('#hmaEditHex').inputValue()).toUpperCase();};
 const assertHexFit=async()=>{const fit=await page.evaluate(()=>{const b=document.querySelector('#dialogBody'),d=document.querySelector('#dialog').getBoundingClientRect();return {overflow:b.scrollWidth-b.clientWidth,left:d.left,right:d.right,width:innerWidth};});assert.ok(fit.overflow<=1&&fit.left>=-1&&fit.right<=fit.width+1,JSON.stringify(fit));};
 await gotoHex('0x1E010');assert.equal(await readRange('0x1E010',4),'41 42 41 42');assert.equal((await staged()).length,0);
 await page.locator('#hmaTextEncoding').selectOption('gba-terminated');await page.locator('#hmaTextValue').fill('Hello');await page.locator('#hmaTextToHex').click();
 assert.equal((await page.locator('#hmaEditHex').inputValue()).toUpperCase(),hexOf(gameText));
 await page.locator('#hmaTextToSearch').click();await page.locator('#hmaMaskFind').click();
 assert.equal(await page.locator('[data-hma-mask-hit="122976"]').count(),1);assert.equal(await page.locator('[data-hma-mask-hit="123008"]').count(),1);assert.equal((await staged()).length,0);
 await gotoHex('0x1E000');await page.locator('[data-hex-at="122896"]').click();
 await page.locator('#hmaReplaceReview').click();assert.equal((await page.locator('#hmaReplaceStart').inputValue()).toUpperCase(),'0X1E010','Review should use selected byte, not viewport address');
 await page.locator('#hmaReplaceEnd').fill('0x1E014');await page.locator('#hmaReplaceMode').selectOption('ascii');await page.locator('#hmaReplaceNeedle').fill('AB');await page.locator('#hmaReplaceBytes').fill('CD');
 await page.locator('#hmaReplacePreview').click();assert.match(await page.locator('#hmaReplaceSummary').innerText(),/2 exact match\(es\); 4 bytes reviewed/);
 assert.equal(await page.locator('#hmaReplaceApply').isEnabled(),true);assert.equal((await staged()).length,0);
 await page.locator('#hmaReplaceBytes').fill('EF');assert.equal(await page.locator('#hmaReplaceApply').isDisabled(),true);
 assert.match(await page.locator('#hmaReplaceSummary').innerText(),/Preview again/);assert.equal(await page.locator('#hmaReplaceMatches').innerText(),'');
 await page.locator('#hmaReplacePreview').click();assert.equal(await page.locator('#hmaReplaceApply').isEnabled(),true);
 await assertHexFit();await page.screenshot({path:path.join(screens,'hma-reviewed-preview-412.png')});
 await page.locator('#hmaReplaceApply').click();assert.equal((await staged()).length,4);assert.deepEqual((await staged()).map(p=>p.after),[69,70,69,70]);
 // Real app history (test-only exposure).
 await page.evaluate(()=>__releaseQA.undo());assert.equal((await staged()).length,0);await page.evaluate(()=>__releaseQA.redo());assert.equal((await staged()).length,4);
 await page.evaluate(()=>__releaseQA.openWorkspace('hex'));await gotoHex('0x1E060');
 await page.locator('#hmaReplaceReview').click();await page.locator('#hmaReplaceEnd').fill('0x1E090');await page.locator('#hmaReplaceMode').selectOption('gba-terminated');await page.locator('#hmaReplaceNeedle').fill('Hello');await page.locator('#hmaReplaceBytes').fill('World');
 await page.locator('#hmaReplacePreview').click();assert.match(await page.locator('#hmaReplaceSummary').innerText(),/2 exact match/);await page.locator('#hmaReplaceApply').click();const allChanges=await staged();assert.ok(allChanges.length>4);
 await page.evaluate(()=>__releaseQA.persist());await page.reload();await page.waitForFunction(()=>__releaseQA&&document.querySelector('#loading')?.hidden);await leaveHome();assert.deepEqual(await staged(),allChanges,'Reviewed batch survives IndexedDB cold reopen');
 await makeHexFixture();await gotoHex('0x1E010');assert.equal(await readRange('0x1E010',4),'45 46 45 46');await assertHexFit();await page.locator('[data-hex-tab="changes"]').click();
 const sourceBytes=await page.evaluate(()=>__hmaFixtureBytes),expected=Buffer.from(sourceBytes);for(const p of allChanges){assert.equal(expected[p.at],p.before);expected[p.at]=p.after;}
 const downloadPromise=page.waitForEvent('download');await page.locator('#hmaExportSource').click();const download=await downloadPromise;assert.match(download.suggestedFilename(),/_hex_edited\.gba$/);
 const exported=fs.readFileSync(await download.path());assert.deepEqual(exported,expected,'Source-only export must match every byte');
 await page.evaluate(async bytes=>{const {GbaMaps}=await import('/rom.js');const reader=await new GbaMaps(Uint8Array.from(bytes),'Reimported-reviewed-fixture.gba').discover();__releaseQA.attachROM(reader,'hma-reviewed-reimport');await __releaseQA.openWorkspace('hex');},Array.from(exported));
 await gotoHex('0x1E010');assert.equal(await readRange('0x1E010',4),'45 46 45 46');const world=await page.evaluate(async()=>Array.from((await import('/script-engine.js')).encodeScriptText('World')));assert.equal(await readRange('0x1E060',world.length),hexOf(world));assert.equal(await readRange('0x1E080',world.length),hexOf(world));
 await page.screenshot({path:path.join(screens,'hma-reviewed-reimport-412.png')});console.log('PASS actual mobile HMA staged read, ASCII/GBA search/replacement, invalidation, app history, IndexedDB reload and exact export/reimport');
 // Same real application, new copy-on-write text growth, two explicitly
 // reviewed native owners (one packed), with real export and reimport.
 await makeHexFixture();await gotoHex('0x1E0C0');await page.locator('#hmaTextGrow').click();
 assert.equal((await page.locator('#hmaGrowAt').inputValue()).toUpperCase(),'0X1E0C0');
 await page.locator('#hmaGrowOriginal').fill('Goodbye');await page.locator('#hmaGrowReplacement').fill('Goodbye, and have a wonderful day!');
 await page.locator('#hmaGrowPreview').click();assert.match(await page.locator('#hmaGrowSummary').innerText(),/2 direct pointer candidate/);
 assert.equal(await page.locator('#hmaGrowApply').isDisabled(),true);
 await page.locator('[data-hma-grow-owner]').first().check();assert.equal(await page.locator('#hmaGrowApply').isDisabled(),true);
 await page.locator('[data-hma-grow-owner]').last().check();assert.equal(await page.locator('#hmaGrowApply').isEnabled(),true);
 await page.locator('#hmaGrowReplacement').fill('Goodbye, and have a wonderful adventure!');
 assert.equal(await page.locator('#hmaGrowApply').isDisabled(),true);assert.equal(await page.locator('[data-hma-grow-owner]').count(),0);
 await page.locator('#hmaGrowPreview').click();for(const owner of await page.locator('[data-hma-grow-owner]').all())await owner.check();
 await assertHexFit();await page.locator('#hmaGrowApply').click();
 const queuedText=()=>page.evaluate(()=>__releaseQA.project().hexStudio?.sources?.['hma-reviewed-fixture']?.textRepoints||[]);
 const plans=await queuedText();assert.equal(plans.length,1);assert.deepEqual(plans[0].sites,[0x1E0A1,0x1E0B0]);
 await page.evaluate(()=>__releaseQA.undo());assert.equal((await queuedText()).length,0);await page.evaluate(()=>__releaseQA.redo());assert.deepEqual(await queuedText(),plans);
 await page.evaluate(()=>__releaseQA.persist());await page.reload();await page.waitForFunction(()=>__releaseQA&&document.querySelector('#loading')?.hidden);await leaveHome();assert.deepEqual(await queuedText(),plans);
 await makeHexFixture();await page.locator('[data-hex-tab="changes"]').click();
 assert.equal(await page.locator('[data-hma-text-discard]').count(),1);
 const textDownloadPromise=page.waitForEvent('download');await page.locator('#hmaExportSource').click();const textDownload=await textDownloadPromise;
 const textExport=fs.readFileSync(await textDownload.path()),originalBytes=Buffer.from(await page.evaluate(()=>__hmaFixtureBytes));
 const destination=textExport.readUInt32LE(0x1E0A1)-0x08000000;
 assert.equal(textExport.readUInt32LE(0x1E0B0)-0x08000000,destination);
 assert.notEqual(destination,0x1E0C0);assert.deepEqual([...textExport.slice(destination,destination+plans[0].replacement.length)],plans[0].replacement);
 const exact=Buffer.alloc(textExport.length,255);originalBytes.copy(exact);for(const p of await staged())exact[p.at]=p.after;exact.writeUInt32LE(0x08000000+destination,0x1E0A1);exact.writeUInt32LE(0x08000000+destination,0x1E0B0);exact.set(plans[0].replacement,destination);assert.deepEqual(textExport,exact);
 await page.evaluate(async bytes=>{const {GbaMaps}=await import('/rom.js');const reader=await new GbaMaps(Uint8Array.from(bytes),'Reimported-grown-fixture.gba').discover();__releaseQA.attachROM(reader,'hma-grown-reimport');await __releaseQA.openWorkspace('hex');},Array.from(textExport));
 await gotoHex('0x'+destination.toString(16));assert.equal(await readRange('0x'+destination.toString(16),plans[0].replacement.length),hexOf(plans[0].replacement));
 console.log('PASS actual mobile HMA longer text, explicit packed/direct ownership, invalidation, history, cold reopen, exact export/reimport');
 // Same actual editor, separate source identity: reviewed Thumb instruction editing.
 const makeThumbFixture=async()=>page.evaluate(async()=>{
  const {syntheticROM}=await import('/__fixture.mjs'),{GbaMaps}=await import('/rom.js');
  const rom=syntheticROM();rom.set([7,32,1,48,112,71,192,70],0x1E180);
  const reader=await new GbaMaps(rom,'Thumb-fixture.gba').discover();
  __releaseQA.attachROM(reader,'hma-thumb-fixture');globalThis.__thumbFixtureBytes=Array.from(reader.bytes);
  await __releaseQA.openWorkspace('hex');
 });
 const thumbStage=()=>page.evaluate(()=>__releaseQA.project().hexStudio?.sources?.['hma-thumb-fixture']?.patches||[]);
 await makeThumbFixture();await gotoHex('0x1E180');await page.locator('#hmaThumb').click();
 assert.equal((await page.locator('#hmaThumbAt').inputValue()).toUpperCase(),'0X1E180');
 await page.locator('#hmaThumbInspect').click();assert.equal(await page.locator('#hmaThumbAssembly').inputValue(),'movs r0, #7\nadds r0, #1\nbx lr\nnop');
 await page.locator('#hmaThumbAssembly').fill('movs r0, #9');await page.locator('#hmaThumbPreview').click();
 assert.match(await page.locator('#hmaThumbSummary').innerText(),/Code-size mismatch: 2 bytes assembled for the selected 8-byte region/);
 assert.equal(await page.locator('#hmaThumbApply').isDisabled(),true);assert.equal((await thumbStage()).length,0);
 await page.locator('#hmaThumbAssembly').fill('movs r0, #9\nadds r0, #2\nbx lr\nnop');await page.locator('#hmaThumbPreview').click();
 assert.match(await page.locator('#hmaThumbSummary').innerText(),/8 bytes fit the exact 8-byte region/);
 assert.equal(await page.locator('#hmaThumbApply').isDisabled(),true);await page.locator('#hmaThumbKnown').click();assert.equal(await page.locator('#hmaThumbApply').isEnabled(),true);
 await page.locator('#hmaThumbAssembly').fill('movs r0, #11\nadds r0, #2\nbx lr\nnop');assert.equal(await page.locator('#hmaThumbApply').isDisabled(),true);assert.equal(await page.locator('#hmaThumbKnown').getAttribute('aria-pressed'),'false');
 await page.locator('#hmaThumbPreview').click();await page.locator('#hmaThumbKnown').click();assert.equal((await thumbStage()).length,0);
 await assertHexFit();await page.locator('#hmaThumbApply').click();const thumbEdits=await thumbStage();assert.deepEqual(thumbEdits.map(p=>[p.at,p.before,p.after]),[[0x1E180,7,11],[0x1E182,1,2]]);
 await page.evaluate(()=>__releaseQA.undo());assert.equal((await thumbStage()).length,0);await page.evaluate(()=>__releaseQA.redo());assert.deepEqual(await thumbStage(),thumbEdits);
 await page.evaluate(()=>__releaseQA.persist());await page.reload();await page.waitForFunction(()=>__releaseQA&&document.querySelector('#loading')?.hidden);await leaveHome();assert.deepEqual(await thumbStage(),thumbEdits);
 await makeThumbFixture();await page.locator('[data-hex-tab="changes"]').click();const thumbDl=page.waitForEvent('download');await page.locator('#hmaExportSource').click();const thumbExport=fs.readFileSync(await (await thumbDl).path());
 const thumbExpected=Buffer.from(await page.evaluate(()=>__thumbFixtureBytes));for(const p of thumbEdits){assert.equal(thumbExpected[p.at],p.before);thumbExpected[p.at]=p.after;}assert.deepEqual(thumbExport,thumbExpected);
 await page.evaluate(async bytes=>{const {GbaMaps}=await import('/rom.js');const reader=await new GbaMaps(Uint8Array.from(bytes),'Reimported-thumb-fixture.gba').discover();__releaseQA.attachROM(reader,'hma-thumb-reimport');await __releaseQA.openWorkspace('hex');},Array.from(thumbExport));
 await gotoHex('0x1E180');await page.locator('#hmaThumb').click();await page.locator('#hmaThumbInspect').click();assert.equal(await page.locator('#hmaThumbAssembly').inputValue(),'movs r0, #11\nadds r0, #2\nbx lr\nnop');
 console.log('PASS actual mobile HMA Thumb code size, review invalidation, explicit region confirmation, history, cold reopen and exact export/reimport');
 // Real HMA file loading, explicit raw script preview/stage, exact export and
 // metadata sidecar export. No script interpreter or raw game fixtures in CI.
 const makeFormatFixture=async(id)=>page.evaluate(async key=>{
  const {syntheticROM}=await import('/__fixture.mjs'),{GbaMaps}=await import('/rom.js');
  const rom=syntheticROM();const reader=await new GbaMaps(rom,'HMA-format-fixture.gba').discover();
  __releaseQA.attachROM(reader,key);globalThis.__formatFixtureBytes=Array.from(reader.bytes);await __releaseQA.openWorkspace('hex');
 },id);
 const formatStage=id=>page.evaluate(k=>__releaseQA.project().hexStudio?.sources?.[k]?.patches||[],id);
 const formatId='hma-format-fixture';
 const rawScript='# test\n@!game(TEST1) @1E1B0 @!put(FF)\n@!game(TEST0) @1E1B0 @!put(1234)\n@!game(All) @1E1C0 @!put(5678)\n';
 const loadHma=async raw=>{await page.locator('#hmaScriptFile').setInputFiles({name:'fixture.hma',mimeType:'text/plain',buffer:Buffer.from(raw)});await page.waitForFunction(()=>document.querySelector('#hmaScriptSummary')?.textContent.includes('File loaded'));};
 await makeFormatFixture(formatId);await gotoHex('0x1E1B0');await page.locator('#hmaScriptImport').click();
 await loadHma('@1E1B0 .python\n.end');await page.locator('#hmaScriptPreview').click();await page.waitForFunction(()=>document.querySelector('#hmaScriptSummary')?.textContent.includes('unsupported HMA syntax'));assert.equal((await formatStage(formatId)).length,0);
 await loadHma(rawScript);await page.locator('#hmaScriptPreview').click();await page.waitForFunction(()=>document.querySelector('#hmaScriptSummary')?.textContent.includes('4 changed byte(s)'));
 assert.equal(await page.locator('#hmaScriptApply').isDisabled(),true);await page.locator('#hmaScriptConfirm').click();assert.equal(await page.locator('#hmaScriptApply').isEnabled(),true);assert.equal((await formatStage(formatId)).length,0);
 await page.locator('#hmaScriptText').fill(rawScript+'# changed after review\n');assert.equal(await page.locator('#hmaScriptApply').isDisabled(),true);await page.locator('#hmaScriptPreview').click();await page.waitForFunction(()=>document.querySelector('#hmaScriptSummary')?.textContent.includes('4 changed byte(s)'));
 await page.locator('#hmaScriptConfirm').click();await assertHexFit();await page.locator('#hmaScriptApply').click();await page.waitForFunction(()=>document.querySelector('#hmaExportHma'));
 const formatEdits=await formatStage(formatId);assert.deepEqual(formatEdits.map(r=>[r.at,r.after]),[[0x1E1B0,0x12],[0x1E1B1,0x34],[0x1E1C0,0x56],[0x1E1C1,0x78]]);
 await page.evaluate(()=>__releaseQA.undo());assert.equal((await formatStage(formatId)).length,0);await page.evaluate(()=>__releaseQA.redo());assert.deepEqual(await formatStage(formatId),formatEdits);
 await page.evaluate(()=>__releaseQA.persist());await page.reload();await page.waitForFunction(()=>__releaseQA&&document.querySelector('#loading')?.hidden);await leaveHome();assert.deepEqual(await formatStage(formatId),formatEdits);
 await makeFormatFixture(formatId);await page.locator('[data-hex-tab="changes"]').click();const hmaDownload=page.waitForEvent('download');await page.locator('#hmaExportHma').click();const hmaFile=await hmaDownload;assert.match(hmaFile.suggestedFilename(),/_raw\.hma$/);const exportText=fs.readFileSync(await hmaFile.path(),'utf8');assert.match(exportText,/PokeBacon source SHA-256: [0-9a-f]{64}/);assert.match(exportText,/@1E1B0 @!put\(1234\)/);
 const formatRomDownload=page.waitForEvent('download');await page.locator('#hmaExportSource').click();const formatRom=fs.readFileSync(await (await formatRomDownload).path());const formatExpected=Buffer.from(await page.evaluate(()=>__formatFixtureBytes));for(const p of formatEdits){assert.equal(formatExpected[p.at],p.before);formatExpected[p.at]=p.after;}assert.deepEqual(formatRom,formatExpected);
 await page.locator('[data-hex-tab="metadata"]').click();const rawToml='# original metadata\n[[NamedAnchors]]\nName = "format.demo"\nAddress = 0x1E1D0\nFormat = "[value.]1"\n[Unknown]\nCustom = "retained"\n';
 await page.locator('#hmaTomlInput').setInputFiles({name:'HMA-format-fixture.toml',mimeType:'text/plain',buffer:Buffer.from(rawToml)});await page.waitForFunction(()=>document.querySelector('#hmaTomlExport')&&!document.querySelector('#hmaTomlExport').disabled);
 const tomlDownload=page.waitForEvent('download');await page.locator('#hmaTomlExport').click();const toml=await tomlDownload;assert.match(toml.suggestedFilename(),/\.toml$/);assert.equal(fs.readFileSync(await toml.path(),'utf8'),rawToml);
 const second='hma-format-reimport';await makeFormatFixture(second);await gotoHex('0x1E1B0');await page.locator('#hmaScriptImport').click();await loadHma(exportText);await page.locator('#hmaScriptPreview').click();await page.waitForFunction(()=>document.querySelector('#hmaScriptSummary')?.textContent.includes('Embedded source SHA-256 matches'));
 await page.locator('#hmaScriptConfirm').click();await page.locator('#hmaScriptApply').click();await page.waitForFunction(()=>document.querySelector('#hmaExportHma'));assert.deepEqual(await formatStage(second),formatEdits);
 console.log('PASS actual mobile HMA raw .hma file preview, refusal, exact source binding, undo/reopen, exact export/reimport, retained .toml sidecar export');

 // The official HMA anchor/decimal-row/field locator resolves via the
 // imported source TOML; actual file load + typed preview + staged overlay.
 const typedId='hma-typed-format-fixture';await makeFormatFixture(typedId);await page.locator('[data-hex-tab="metadata"]').click();
 const typedToml='[[NamedAnchors]]\nName = "data.demo"\nAddress = 0x1E1D0\nFormat = "[hp. power:]3"\n';
 await page.locator('#hmaTomlInput').setInputFiles({name:'typed.toml',mimeType:'text/plain',buffer:Buffer.from(typedToml)});await page.waitForFunction(()=>document.querySelector('#hmaTomlExport')&&!document.querySelector('#hmaTomlExport').disabled);
 await page.locator('[data-hma-auto]').first().click();await page.locator('[data-hex-tab="hex"]').click();await gotoHex('0x1E1D0');await page.locator('#hmaScriptImport').click();
 await loadHma('@data.demo/1/power @!put(12)');await page.locator('#hmaScriptPreview').click();await page.waitForFunction(()=>document.querySelector('#hmaScriptSummary')?.textContent.includes('one complete numeric field'));assert.equal((await formatStage(typedId)).length,0);
 await loadHma('@!game(TEST0) @data.demo/1/power!put(3412)\n');await page.locator('#hmaScriptPreview').click();await page.waitForFunction(()=>document.querySelector('#hmaScriptRows')?.textContent.includes('data.demo / row 1 / power (u16)'));
 assert.match(await page.locator('#hmaScriptRows').textContent(),/1E1D4/i);assert.equal(await page.locator('#hmaScriptApply').isDisabled(),true);await page.locator('#hmaScriptConfirm').click();await page.locator('#hmaScriptApply').click();await page.waitForFunction(()=>document.querySelector('#hmaExportHma'));
 assert.deepEqual((await formatStage(typedId)).map(x=>[x.at,x.after]),[[0x1E1D4,0x34],[0x1E1D5,0x12]]);
 await page.evaluate(()=>__releaseQA.undo());assert.equal((await formatStage(typedId)).length,0);await page.evaluate(()=>__releaseQA.redo());await page.evaluate(()=>__releaseQA.persist());await page.reload();await page.waitForFunction(()=>__releaseQA&&document.querySelector('#loading')?.hidden);await leaveHome();
 await makeFormatFixture(typedId);await page.locator('[data-hex-tab="changes"]').click();const typedDownload=page.waitForEvent('download');await page.locator('#hmaExportSource').click();const typedRom=fs.readFileSync(await(await typedDownload).path()),typedExpected=Buffer.from(await page.evaluate(()=>__formatFixtureBytes));typedExpected[0x1E1D4]=0x34;typedExpected[0x1E1D5]=0x12;assert.deepEqual(typedRom,typedExpected);
 console.log('PASS actual mobile HMA named numeric field import, exact TOML resolution, field-width refusal, undo/cold reopen and exact ROM export');

 // Export the exact same registered native fields as a portable named script.
 const namedDownload=page.waitForEvent('download');await page.locator('#hmaExportHma').click();const namedScript=fs.readFileSync(await (await namedDownload).path(),'utf8');assert.match(namedScript,/PokeBacon metadata SHA-256: [0-9a-f]{64}/);assert.match(namedScript,/@data.demo\/1\/power @!put\(3412\)/);
 const namedId='hma-typed-export-roundtrip';await makeFormatFixture(namedId);await gotoHex('0x1E1D0');await page.locator('#hmaScriptImport').click();await loadHma(namedScript);await page.locator('#hmaScriptPreview').click();await page.waitForFunction(()=>document.querySelector('#hmaScriptSummary')?.textContent.includes('exact original TOML'));assert.equal((await formatStage(namedId)).length,0);
 // Dismiss the review, attach the original TOML, register the native table,
 // then import the actual exported .hma file, not a reconstructed input.
 await page.locator('#closeDialog').click();await page.evaluate(()=>__releaseQA.openWorkspace('hex'));await page.locator('[data-hex-tab="metadata"]').click();await page.locator('#hmaTomlInput').setInputFiles({name:'typed.toml',mimeType:'text/plain',buffer:Buffer.from(typedToml)});await page.waitForFunction(()=>document.querySelector('[data-hma-auto]'));
 await page.locator('[data-hma-auto]').first().click();await page.locator('[data-hex-tab="hex"]').click();await gotoHex('0x1E1D0');await page.locator('#hmaScriptImport').click();await loadHma(namedScript);await page.locator('#hmaScriptPreview').click();await page.waitForFunction(()=>document.querySelector('#hmaScriptSummary')?.textContent.includes('Exact TOML metadata SHA-256 matches.'));
 await page.locator('#hmaScriptConfirm').click();await page.locator('#hmaScriptApply').click();await page.waitForFunction(()=>document.querySelector('#hmaExportHma'));assert.deepEqual(await formatStage(namedId),await formatStage(typedId));
 console.log('PASS actual mobile HMA registered typed field .hma export, paired TOML SHA refusal and exact reimport');

 const directId='hma-numeric-value-fixture';await makeFormatFixture(directId);await page.locator('[data-hex-tab="metadata"]').click();
 const directToml='[[NamedAnchors]]\nName="data.stats"\nAddress=0x1E1D0\nFormat="[hp. power: mask::|h signed:|z]3"\n';
 await page.locator('#hmaTomlInput').setInputFiles({name:'stats.toml',mimeType:'text/plain',buffer:Buffer.from(directToml)});await page.locator('[data-hma-auto]').first().waitFor({state:'visible'});await page.locator('[data-hma-auto]').first().click();await page.locator('[data-hex-tab="hex"]').click();await gotoHex('0x1E1D0');await page.locator('#hmaScriptImport').click();
 await loadHma('@data.stats/1/power 65536');await page.locator('#hmaScriptPreview').click();await page.waitForFunction(()=>document.querySelector('#hmaScriptSummary')?.textContent.includes('between 0 and 65535'));assert.equal((await formatStage(directId)).length,0);
 await loadHma('@!game(TEST0) @data.stats/1/power 1234\n@data.stats/2/mask F0ABCDEF\n@data.stats/2/signed -12\n');await page.locator('#hmaScriptPreview').click();await page.waitForFunction(()=>document.querySelector('#hmaScriptRows')?.textContent.includes('power (u16) = 1234'));
 assert.match(await page.locator('#hmaScriptRows').textContent(),/mask \(u32\) = 0xF0ABCDEF/);assert.match(await page.locator('#hmaScriptRows').textContent(),/signed \(s16\) = -12/);
 assert.equal(await page.locator('#hmaScriptApply').isDisabled(),true);await page.locator('#hmaScriptConfirm').click();await page.locator('#hmaScriptApply').click();await page.locator('#hmaExportHma').waitFor({state:'visible'});const directBefore=await formatStage(directId);
 await page.evaluate(()=>__releaseQA.undo());assert.equal((await formatStage(directId)).length,0);await page.evaluate(()=>__releaseQA.redo());await page.evaluate(()=>__releaseQA.persist());await page.reload();await page.waitForFunction(()=>__releaseQA&&document.querySelector('#loading')?.hidden);await leaveHome();assert.deepEqual(await formatStage(directId),directBefore);
 await makeFormatFixture(directId);await page.locator('[data-hex-tab="changes"]').click();const directScriptDownload=page.waitForEvent('download');await page.locator('#hmaExportHma').click();const directScript=fs.readFileSync(await(await directScriptDownload).path(),'utf8');assert.match(directScript,/@data.stats\/1\/power @!put\(D204\)/);assert.match(directScript,/@data.stats\/2\/mask @!put\(EFCDABF0\)/);
 const directDownload=page.waitForEvent('download');await page.locator('#hmaExportSource').click();const directRom=fs.readFileSync(await(await directDownload).path()),directExpected=Buffer.from(await page.evaluate(()=>__formatFixtureBytes));directExpected.set([210,4],0x1E1DA);directExpected.set([239,205,171,240],0x1E1E5);directExpected.set([244,255],0x1E1E9);assert.deepEqual(directRom,directExpected);
 console.log('PASS actual mobile HMA ordinary decimal, signed and hexadecimal field values, overflow refusal, undo/cold reopen and exact script/ROM export');



 }


 // Game maker: wrapped chips with a More menu, one bottom action sheet, nothing sideways.
 for(const [width,height] of [[360,800],[412,915],[640,360]]){
  await page.setViewportSize({width,height});
  await page.evaluate(async()=>{document.querySelector('#closeDialog').click();await __releaseQA.openWorkspace('authoring');});
  for(const tab of ['overview','state','actors','dialogue','options','audit']){
   if(tab!=='overview')await page.locator('.author-tabs summary').click();
   await page.locator('[data-author-tab="'+tab+'"]').click();
   const fit=await page.evaluate(()=>{const body=document.querySelector('#dialogBody'),sheet=document.querySelector('#authorSheet').getBoundingClientRect();return{overflow:body.scrollWidth-body.clientWidth,left:sheet.left,right:sheet.right,top:sheet.top,bottom:sheet.bottom,buttons:document.querySelectorAll('#authorSheet button').length,back:!document.querySelector('#dialogBack').hidden};});
   assert.ok(fit.overflow<=1&&fit.left>=-1&&fit.right<=width+1&&fit.top>=0&&fit.bottom<=height+1&&fit.buttons>0&&!fit.back,tab+' '+width+' '+JSON.stringify(fit));
   if(tab==='state')await page.screenshot({path:path.join(screens,'game-maker-state-'+width+'.png')});
   if(tab==='overview')await page.screenshot({path:path.join(screens,'game-maker-'+width+'.png')});
  }
  await page.locator('.author-tabs summary').click();
  const menu=await page.locator('.author-tabs .more-drop-list').boundingBox();assert.ok(menu.x>=0&&menu.x+menu.width<=width+1,JSON.stringify(menu));
  await page.screenshot({path:path.join(screens,'game-maker-more-'+width+'.png')});
 }
 // Engine & source: slim active-tool header, separate searchable tools chooser and bottom sheet.
 for(const [width,height] of [[360,800],[412,915],[640,360]]){
  await page.setViewportSize({width,height});
  await page.evaluate(async()=>{document.querySelector('#closeDialog').click();await __releaseQA.openWorkspace('source');});
  const fit=await page.evaluate(()=>{const body=document.querySelector('#dialogBody'),sheet=document.querySelector('#sourceSheet').getBoundingClientRect();return{overflow:body.scrollWidth-body.clientWidth,left:sheet.left,right:sheet.right,top:sheet.top,bottom:sheet.bottom,buttons:document.querySelectorAll('#sourceSheet button').length};});
  assert.ok(fit.overflow<=1&&fit.left>=-1&&fit.right<=width+1&&fit.top>=0&&fit.bottom<=height+1&&fit.buttons===3,'source '+width+' '+JSON.stringify(fit));
  await page.screenshot({path:path.join(screens,'engine-source-'+width+'.png')});
  await page.locator('#sourceToolsToggle').click();
  const menu=await page.locator('#sourceToolsChooser').boundingBox();assert.ok(menu.x>=0&&menu.x+menu.width<=width+1,JSON.stringify(menu));
  await page.screenshot({path:path.join(screens,'engine-source-more-'+width+'.png')});
 }
 // With source attached the grouped chooser switches tools without stacking Back history.
 const {makeZip}=await import('../dist/zip.js'),enc=s=>new TextEncoder().encode(s);
 const sourceZip=Buffer.from(await new Blob([makeZip([['README.md',enc('Shiny CFRU-expansion')],['src/config.h',enc('#define ENABLE_FOLLOWER_POKEMON\n')],['scripts/make.py',enc('ROM_NAME="BPRE0.gba"')],['hooks',enc('original')],['BPRE.ld',enc('original')],['songs',enc('')],['include/constants/songs.h',enc('#define BGM_ROUTE 300')]])]).arrayBuffer());
 await page.evaluate(async()=>{document.querySelector('#closeDialog').click();await __releaseQA.openWorkspace('source');});
 await page.locator('#sourceZipInput').setInputFiles({name:'Source.zip',mimeType:'application/zip',buffer:sourceZip});
 await page.locator('#sourceFeatureRows').waitFor({state:'visible'});
 for(const [width,height] of [[360,800],[640,360]]){
  await page.setViewportSize({width,height});
  for(const tab of ['sprites','music','build','features']){
   await page.locator('#sourceToolsToggle').click();await page.locator('[data-source-tab="'+tab+'"]').click();
   const fit=await page.evaluate(()=>{const body=document.querySelector('#dialogBody'),sheet=document.querySelector('#sourceSheet').getBoundingClientRect();return{overflow:body.scrollWidth-body.clientWidth,top:sheet.top,bottom:sheet.bottom,buttons:document.querySelectorAll('#sourceActions button').length,back:!document.querySelector('#dialogBack').hidden};});
   assert.ok(fit.overflow<=1&&fit.top>=0&&fit.bottom<=height+1&&fit.buttons>0&&!fit.back,'source '+tab+' '+width+' '+JSON.stringify(fit));
   await page.screenshot({path:path.join(screens,'engine-source-'+tab+'-'+width+'.png')});
  }
 }
 // Playtest: the game fills the screen, header icons, one pull-up sheet. A stub core, no ROM or emulation.
 await page.evaluate(async()=>{
  document.querySelector('#closeDialog').click();
  const {createROMPlayer}=await import('/playtest-ui.js');
  const core={loaded:false,fps:60,load(){this.loaded=true;},unload(){this.loaded=false;},keys(){},frame(){},reset(){},saveRAM:()=>null,snapshot:()=>new Uint8Array(4),video:()=>({width:240,height:160,pixels:new Uint8Array(240*160*4).fill(120)})};
  // No database, so closing exercises the failed-save path.
  const player=createROMPlayer({db:()=>null,esc:s=>s,error(){},save(){}},{loadCore:async()=>core,hash:async()=>'stub'});
  await player.launch({bytes:new Uint8Array(4),sourceId:'s',projectId:'p',title:'Synthetic playtest with a long map name'});
 });
 for(const [width,height] of [[360,800],[412,915],[640,360]]){
  await page.setViewportSize({width,height});
  const fit=await page.evaluate(()=>{const root=document.querySelector('#romPlayer'),r=s=>root.querySelector(s).getBoundingClientRect();return{overflow:root.scrollWidth-root.clientWidth,screen:r('.rom-game-screen').height,handle:r('#romPlayMenuButton'),close:r('#romPlayClose'),start:r('[data-gba-key=start]'),bar:r('.rom-play-bar'),hidden:root.querySelector('#romPlayMenu').hidden};});
  assert.ok(fit.hidden&&fit.overflow<=1&&fit.screen>=100&&fit.handle.bottom<=height+1&&fit.handle.right<=width+1&&fit.close.right<=width+1&&fit.start.bottom<=fit.bar.top+1,'playtest '+width+' '+JSON.stringify(fit));
  await page.screenshot({path:path.join(screens,'playtest-'+width+'.png')});
  await page.locator('#romPlayMenuButton').click();
  const sheet=await page.locator('#romPlayMenu').boundingBox();assert.ok(sheet.y>=0&&sheet.x>=0&&sheet.x+sheet.width<=width+1&&sheet.y+sheet.height<=height+1,JSON.stringify(sheet));
  assert.equal(await page.locator('#romPlayReset').isVisible(),false);
  await page.locator('.rom-play-more summary').click();await page.locator('#romPlayReset').scrollIntoViewIfNeeded();assert.equal(await page.locator('#romPlayReset').isVisible(),true);
  await page.screenshot({path:path.join(screens,'playtest-sheet-'+width+'.png')});
  await page.locator('.rom-play-more summary').click();await page.locator('#romPlayMenuResume').click();assert.equal(await page.locator('#romPlayMenu').isVisible(),false);
 }
 await page.locator('#romPlayClose').click();await page.locator('#romPlayForceClose').waitFor({state:'visible'});await page.locator('#romPlayForceClose').click();assert.equal(await page.locator('#romPlayer').count(),0);
 // Interface designer: the preview is the canvas, one pull-up sheet, nothing sideways, no stacked Back history.
 await page.evaluate(async()=>{document.querySelector('#closeDialog').click();const {uiThemeEditor}=await import('/ui-theme.js');
  let project={};const d=document.querySelector('#dialog'),modal=(title,body)=>{document.querySelector('#dialogTitle').textContent=title;document.querySelector('#dialogBody').innerHTML=body;document.querySelector('#dialogFooter').hidden=true;if(!d.open)d.showModal();};
  uiThemeEditor({esc:s=>String(s).replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';'),modal,project:()=>project,change:fn=>fn(),error:e=>{throw e;},save(){}}).open();});
 for(const [width,height] of [[360,800],[412,915],[640,360]]){
  await page.setViewportSize({width,height});
  const fit=()=>page.evaluate(()=>{const body=document.querySelector('#dialogBody'),r=s=>document.querySelector(s).getBoundingClientRect();return{overflow:body.scrollWidth-body.clientWidth,stage:r('.ui-stage').height,stageBottom:r('.ui-stage').bottom,stageRight:r('.ui-stage').right,left:r('#uiSheet').left,top:r('#uiSheet').top,bottom:r('#uiSheet').bottom,right:r('#uiSheet').right};});
  let box=await fit();assert.ok(box.overflow<=1&&box.stage>=120&&(box.stageBottom<=box.top+1||box.stageRight<=box.left+1)&&box.bottom<=height+1&&box.right<=width+1,'designer '+width+' '+JSON.stringify(box));
  await page.screenshot({path:path.join(screens,'interface-designer-'+width+'.png')});
  await page.locator('#uiSheetToggle').click();
  for(const tab of ['element','add','screen','colours']){await page.locator('[data-sheet-tab="'+tab+'"]').click();box=await fit();assert.ok(box.overflow<=1&&box.bottom<=height+1&&box.top>=0&&box.stage>=80&&(box.stageBottom<=box.top+1||box.stageRight<=box.left+1),'designer '+tab+' '+width+' '+JSON.stringify(box));}
  await page.locator('[data-sheet-tab="element"]').click();await page.screenshot({path:path.join(screens,'interface-designer-sheet-'+width+'.png')});
  await page.locator('#uiSheetToggle').click();
  await page.locator('.ui-top summary').click();const menu=await page.locator('.ui-top .more-drop-list').boundingBox();assert.ok(menu.x>=0&&menu.x+menu.width<=width+1,JSON.stringify(menu));await page.locator('.ui-top summary').click();
 }
 // Selecting an element is not an edit; changing one is, and Undo returns it.
 await page.setViewportSize({width:412,height:915});
 const art=await page.locator('#preview').boundingBox(),scale=Math.min(art.width/240,art.height/160);
 await page.mouse.click(art.x+(art.width-240*scale)/2+20*scale,art.y+(art.height-160*scale)/2+125*scale);
 assert.equal(await page.locator('#undo').isDisabled(),true);assert.match(await page.locator('#uiSheetTitle').innerText(),/Text/);
 await page.locator('#clone').click();assert.equal(await page.locator('#undo').isDisabled(),false);await page.locator('#undo').click();assert.equal(await page.locator('#undo').isDisabled(),true);
 // A real game picture sits behind the preview: sent from Playtest, kept on the device, never in the theme.
 await page.evaluate(async()=>{
  document.querySelector('#closeDialog').click();
  const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('capture-qa',1);r.onupgradeneeded=()=>r.result.createObjectStore('playtests',{keyPath:'id'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
  globalThis.__captureDB=db;
  const {createROMPlayer}=await import('/playtest-ui.js');
  // A flat colour frame with zero alpha stands in for the game.
  const pixels=new Uint8Array(240*160*4);for(let i=0;i<pixels.length;i+=4){pixels[i]=200;pixels[i+1]=40;pixels[i+2]=40;}
  const core={loaded:false,fps:60,load(){this.loaded=true;},unload(){this.loaded=false;},keys(){},frame(){},reset(){},saveRAM:()=>null,snapshot:()=>new Uint8Array(4),video:()=>({width:240,height:160,pixels})};
  const player=createROMPlayer({db:()=>db,esc:s=>s,error(e){throw e;},save(){}},{loadCore:async()=>core,hash:async()=>'stub'});
  await player.launch({bytes:new Uint8Array(4),sourceId:'s',projectId:'capture-project',title:'Capture'});
 });
 await page.locator('#romPlayMenuButton').click();await page.screenshot({path:path.join(screens,'playtest-capture-412.png')});
 await page.locator('[data-capture="start"]').click();await page.waitForFunction(()=>/Start menu picture saved/.test(document.querySelector('#romPlayStatus').textContent));
 await page.locator('#romPlayClose').click();await page.locator('#romPlayer').waitFor({state:'detached'});
 await page.evaluate(async()=>{const {uiThemeEditor,newUITheme,UI_TEMPLATES}=await import('/ui-theme.js');const theme=newUITheme();theme.screens=[UI_TEMPLATES.menu()];
  const project={id:'capture-project',authoring:{presentation:{uiTheme:theme}}},d=document.querySelector('#dialog'),modal=(title,body)=>{document.querySelector('#dialogTitle').textContent=title;document.querySelector('#dialogBody').innerHTML=body;document.querySelector('#dialogFooter').hidden=true;if(!d.open)d.showModal();};
  uiThemeEditor({db:()=>__captureDB,esc:s=>String(s),modal,project:()=>project,change:fn=>fn(),error:e=>{throw e;},save(){}}).open();});
 const corner=()=>page.evaluate(()=>[...document.querySelector('#preview').getContext('2d').getImageData(2,2,1,1).data]);
 await page.locator('#uiView').waitFor({state:'visible'});assert.deepEqual(await corner(),[200,40,40,255]);
 await page.screenshot({path:path.join(screens,'interface-designer-capture-412.png')});
 await page.locator('#uiView').click();await page.locator('#uiView').click();assert.notDeepEqual(await corner(),[200,40,40,255]);
 await page.locator('#uiView').click();await page.locator('#uiSheetToggle').click();await page.locator('[data-sheet-tab="screen"]').click();
 await page.locator('#shotRemove').click();await page.locator('#uiView').waitFor({state:'detached'});assert.match(await page.locator('#backdropNote').innerText(),/No picture yet/);
 const shot=await page.evaluate(()=>{const c=Object.assign(document.createElement('canvas'),{width:480,height:320}),x=c.getContext('2d');x.fillStyle='#2828c8';x.fillRect(0,0,480,320);return c.toDataURL('image/png').split(',')[1];});
 await page.locator('#shotFile').setInputFiles({name:'shot.png',mimeType:'image/png',buffer:Buffer.from(shot,'base64')});
 await page.locator('#uiView').waitFor({state:'visible'});assert.deepEqual(await corner(),[40,40,200,255]);
 // Native source layouts share the shape: dropdowns, canvas, one sheet of nudge icons.
 await page.evaluate(async()=>{document.querySelector('#closeDialog').click();const {sourceUIEditor}=await import('/ui-source-editor.js');
  const files=new Map([['src/window.c',new TextEncoder().encode('const struct WindowTemplate sWindows[] = {\n    { .tilemapLeft = 1, .tilemapTop = 2, .width = 10, .height = 8 },\n};\n')]]);
  const project={sourceEngine:{engine:'pokefirered'}},d=document.querySelector('#dialog'),modal=(title,body)=>{document.querySelector('#dialogTitle').textContent=title;document.querySelector('#dialogBody').innerHTML=body;document.querySelector('#dialogFooter').hidden=true;if(!d.open)d.showModal();};
  globalThis.__layoutQA=project;await sourceUIEditor({esc:s=>String(s),modal,project:()=>project,change:fn=>fn(),error:e=>{throw e;},save(){},source:()=>({attached:async()=>true,open(){},state:{files}})});});
 for(const [width,height] of [[360,800],[640,360]]){
  await page.setViewportSize({width,height});
  const box=await page.evaluate(()=>{const body=document.querySelector('#dialogBody'),r=s=>document.querySelector(s).getBoundingClientRect(),stage=r('.ui-stage'),sheet=r('#uiSheet');return{overflow:body.scrollWidth-body.clientWidth,stage:stage.height,clear:stage.bottom<=sheet.top+1||stage.right<=sheet.left+1,bottom:sheet.bottom,right:sheet.right};});
  assert.ok(box.overflow<=1&&box.stage>=120&&box.clear&&box.bottom<=height+1&&box.right<=width+1,'layouts '+width+' '+JSON.stringify(box));
  await page.screenshot({path:path.join(screens,'native-layouts-'+width+'.png')});
 }
 // A drag on the letterboxed canvas moves the window by whole tiles.
 await page.setViewportSize({width:360,height:800});
 const layout=await page.locator('#uiSourceCanvas').boundingBox(),tile=Math.min(layout.width/240,layout.height/160)*8,ox=layout.x+(layout.width-tile*30)/2,oy=layout.y+(layout.height-tile*20)/2;
 await page.mouse.move(ox+tile*3.5,oy+tile*4.5);await page.mouse.down();await page.mouse.move(ox+tile*5.5,oy+tile*5.5);await page.mouse.up();
 assert.deepEqual(await page.evaluate(()=>{const w=__layoutQA.authoring.presentation.sourceWindows[0];return[w.tilemapLeft,w.tilemapTop];}),[3,3]);
 await page.setViewportSize({width:412,height:915});

 // Porymap-shaped source project uses the actual Engine & source workshop, save store,
 // queue and source export. Test-only map fixtures contain no ROM or game graphics.
 const mapFixtureZip=Buffer.from(await page.evaluate(async()=>{document.querySelector('#closeDialog').click();
  const enc=s=>new TextEncoder().encode(s),qa=__releaseQA,bin='data/layouts/Town/map.bin',map='data/maps/Town/map.json';
  const files=new Map([['Makefile',enc('ROM_NAME = pokeemerald\n')],['src/main.c',enc('void main(void) {}')],['include/global.h',enc('')],
   ['include/global.fieldmap.h',enc('#define MAPGRID_METATILE_ID_MASK 0x3ff\n#define MAPGRID_COLLISION_MASK 0xC00\n#define MAPGRID_ELEVATION_MASK 0xF000\n#define METATILE_ATTR_BEHAVIOR_MASK 0xFF\n#define METATILE_ATTR_LAYER_MASK 0xF000\n')],
   ['data/maps/map_groups.json',enc('{"group_order":["gMapGroup_A"],"gMapGroup_A":["Town","Neighbor"]}')],
   ['data/layouts/layouts.json',enc(JSON.stringify({layouts:[{id:'LAYOUT_TOWN',width:2,height:2,primary_tileset:'gTileset_General',secondary_tileset:'gTileset_B',blockdata_filepath:bin,border_width:2,border_height:2,border_filepath:'data/layouts/Town/border.bin'},{id:'LAYOUT_NEIGHBOR',width:3,height:2,primary_tileset:'gTileset_General',secondary_tileset:'gTileset_B',blockdata_filepath:'data/layouts/Neighbor/map.bin'}]}))],
   ['data/layouts/Town/border.bin',Uint8Array.of(1,0x30,1,0,1,0,1,0)],[bin,Uint8Array.of(1,0x30,2,0x34,2,0x30,1,0x30)],
   ['data/layouts/Neighbor/map.bin',new Uint8Array(12)],
   ['data/maps/Neighbor/map.json',enc('{"id":"MAP_NEIGHBOR","layout":"LAYOUT_NEIGHBOR","connections":[{"map":"MAP_TOWN","offset":0,"direction":"down","custom":1e5}]}\n')],
   [map,enc('{"id":"MAP_TOWN", "layout":"LAYOUT_TOWN","allow_running":true,"custom":1e5,"connections":[{"map":"MAP_NEIGHBOR","offset":0,"direction":"up"}],"object_events":[{"x":1,"y":0,"elevation":3,"movement_range_x":1,"movement_range_y":2,"script":"Event_X"}]}\n')]]);

  const pp='data/tilesets/primary/test/palettes/00.pal',s0='data/tilesets/secondary/test/palettes/00.pal',s1='data/tilesets/secondary/test/palettes/01.pal';const pal='JASC-PAL\r\n0100\r\n16\r\n'+Array.from({length:16},(_,i)=> i===0?'255 0 0':'0 0 0').join('\r\n')+'\r\n';
  files.set('include/fieldmap.h',enc('#define NUM_TILES_IN_PRIMARY 2\n#define NUM_TILES_TOTAL 1024\n#define NUM_PALS_IN_PRIMARY 1\n#define NUM_PALS_TOTAL 2\n#define NUM_METATILES_IN_PRIMARY 2\n#define NUM_METATILES_TOTAL 4\n#define NUM_TILES_PER_METATILE 8\n'));
  files.set('src/data/tilesets/headers.h',enc('const struct Tileset gTileset_General = { .isSecondary = FALSE, .tiles = gTilesetTiles_General, .palettes = gPal_A, .metatiles = gTiles_A, .metatileAttributes = gAttrs_A, };\nconst struct Tileset gTileset_B = { .isSecondary = TRUE, .tiles = gPixels_B, .palettes = gPal_B, .metatiles = gTiles_B, .metatileAttributes = gAttrs_B, };'));
  files.set('src/data/tilesets/graphics.h',enc('const u32 gPixels_B[] = INCGFX_U32("data/tilesets/secondary/test/tiles.png", ".4bpp");\nconst u16 gPal_A[][16] = { INCGFX_U16("'+pp+'", ".gbapal"), };\nconst u16 gPal_B[][16] = { INCGFX_U16("'+s0+'", ".gbapal"), INCGFX_U16("'+s1+'", ".gbapal"), };'));
  files.set('src/graphics.c',enc('const u32 gTilesetTiles_General[] = INCGFX_U32("data/tilesets/primary/test/tiles.png", ".4bpp");'));
  for(const path of [pp,s0,s1])files.set(path,enc(pal));
  const pt='data/tilesets/primary/test/metatiles.bin',pa='data/tilesets/primary/test/metatile_attributes.bin',st='data/tilesets/secondary/test/metatiles.bin',sa='data/tilesets/secondary/test/metatile_attributes.bin';
  files.set('src/data/tilesets/metatiles.h',enc('const u16 gTiles_A[] = INCBIN_U16("'+pt+'");\nconst u16 gAttrs_A[] = INCBIN_U16("'+pa+'");\nconst u16 gTiles_B[] = INCBIN_U16("'+st+'");\nconst u16 gAttrs_B[] = INCBIN_U16("'+sa+'");'));
  for(const name of [pt,st])files.set(name,new Uint8Array(32));for(const name of [pa,sa])files.set(name,new Uint8Array(4));

  // palette 5: one the map should have and doesn't. (An empty tile in 13 to 15, the menus' palettes, is plain background and gets drawn.)
  new DataView(files.get(st).buffer).setUint16(0,0x5000,true);
  const {spritePNG}=await import('/source-assets.js');for(const path of ['data/tilesets/primary/test/tiles.png','data/tilesets/secondary/test/tiles.png'])files.set(path,spritePNG(new Uint8Array(64),8,8,['#ff0000',...Array(15).fill('#000000')]));
  const {makeZip}=await import('/zip.js');await qa.openWorkspace('source');
  return Array.from(new Uint8Array(await makeZip([...files]).arrayBuffer()));
 }));
 // R112 intentionally refuses a different attachment without confirmation.
 // Exercise the real input and browser confirmation, not a test-only override.
 const originalSettings=await page.evaluate(()=>JSON.stringify(__releaseQA.project().sourceEngine));
 const replaceMapSource=async accept=>{
  const prompted=page.waitForEvent('dialog').then(async dialog=>{
   assert.equal(dialog.type(),'confirm');assert.match(dialog.message(),/Replacing it resets queued source features, maps, encounters and source bindings/);
   if(accept)await dialog.accept();else await dialog.dismiss();
  });
  await page.locator('#sourceZipInput').setInputFiles({name:'Source map QA.zip',mimeType:'application/zip',buffer:mapFixtureZip});
  await prompted;
  await page.waitForFunction(()=>!__releaseQA.source().state.busy);
 };
 await replaceMapSource(false);
 assert.equal(await page.evaluate(()=>JSON.stringify(__releaseQA.project().sourceEngine)),originalSettings);
 await replaceMapSource(true);
 assert.notEqual(await page.evaluate(()=>JSON.stringify(__releaseQA.project().sourceEngine)),originalSettings);
 await page.evaluate(()=>__releaseQA.source().open('maps'));
 await page.locator('#sourceMapGrid').waitFor({state:'visible'});
 console.log('PASS actual mobile cancel and explicitly confirm source archive replacement');
 await page.locator('#sourceMapArtwork').click();await page.waitForFunction(()=>document.querySelector('#sourceMapArtworkStatus').textContent.startsWith('Source graphics'));
 assert.deepEqual(await page.locator('#sourceMapGrid').evaluate(el=>[...el.getContext('2d').getImageData(12,12,1,1).data]),[255,0,0,255]);
 assert.match(await page.locator('#sourceMapArtworkStatus').textContent(),/remain numeric/);
 assert.notDeepEqual(await page.locator('#sourceMapGrid').evaluate(el=>[...el.getContext('2d').getImageData(27,5,1,1).data]),[255,0,0,255]);
 await page.locator('#sourceMapArtwork').click();

 await page.locator('#sourceMapGrid').click({position:{x:12,y:12}});
 await page.locator('#sourceBorderTile').selectOption('2');await page.locator('#sourceBorderApply').click();
 await page.locator('#sourceMapTile').selectOption('2');await page.locator('#sourceMapCollision').selectOption('1');await page.locator('#sourceMapElevation').fill('5');await page.locator('#sourceMapCellApply').click();
 await page.locator('[data-source-map-flag="allow_running"]').uncheck();
 await page.locator('#sourceEventX').fill('0');await page.locator('#sourceEventY').fill('1');await page.locator('#sourceEventProp_elevation').fill('4');await page.locator('#sourceEventProp_movement_range_x').fill('5');await page.locator('#sourceMapEventApply').click();
 await page.locator('#sourceConnectionOffset').fill('-1');await page.locator('#sourceConnectionApply').click();
 await page.locator('#sourceMapQueue').click();
 assert.deepEqual(await page.evaluate(()=>__releaseQA.project().sourceEngine.mapEdits[0].cells),[{at:0,before:0x3001,after:0x5402}]);assert.equal(await page.evaluate(()=>__releaseQA.project().sourceEngine.mapEdits[0].connections[0].after),-1);
 await page.evaluate(()=>__releaseQA.undo());assert.equal(await page.evaluate(()=>__releaseQA.project().sourceEngine.mapEdits),undefined);
 await page.evaluate(()=>__releaseQA.redo());assert.equal(await page.evaluate(()=>__releaseQA.project().sourceEngine.mapEdits[0].events[0].afterY),1);
 await page.evaluate(()=>__releaseQA.persist());
 await page.reload();await page.waitForFunction(()=>globalThis.__releaseQA&&document.querySelector('#loading')?.hidden);await leaveHome();
 await page.evaluate(()=>__releaseQA.source().open('maps'));await page.locator('#sourceMapGrid').waitFor({state:'visible'});
 assert.equal(await page.locator('#sourceMapTile').inputValue(),'2');assert.equal(await page.locator('#sourceMapElevation').inputValue(),'5');assert.equal(await page.locator('[data-source-map-flag="allow_running"]').isChecked(),false);assert.equal(await page.locator('#sourceEventY').inputValue(),'1');assert.equal(await page.locator('#sourceEventProp_elevation').inputValue(),'4');assert.equal(await page.locator('#sourceEventProp_movement_range_x').inputValue(),'5');assert.equal(await page.locator('#sourceConnectionOffset').inputValue(),'-1');
 await page.locator('#sourceMapPick').selectOption('Neighbor');assert.equal(await page.locator('#sourceConnectionOffset').count(),0);assert.match(await page.locator('#sourceContent').innerText(),/Mirrored edit from Town · offset 1/);await page.locator('#sourceMapPick').selectOption('Town');
 await page.locator('#sourceReviewQuick').click();await page.locator('#sourceExport').waitFor({state:'visible'});
 const mapDownload=page.waitForEvent('download');await page.locator('#sourceExport').click();const mapZip=await mapDownload;
 const {readSourceZip}=await import('../dist/source-archive.js'),{sourceMapView}=await import('../dist/decomp-project.js');
 const originalDownload=page.waitForEvent('download');await page.locator('#sourceOriginalExport').click();
 const originalFiles=await readSourceZip(new Uint8Array(fs.readFileSync(await (await originalDownload).path()))),fixtureFiles=await readSourceZip(mapFixtureZip);
 assert.deepEqual([...originalFiles.keys()].sort(),[...fixtureFiles.keys()].sort());
 for(const [name,bytes] of fixtureFiles)assert.deepEqual(Buffer.from(originalFiles.get(name)),Buffer.from(bytes),'Original backup changed '+name);
 assert.equal(sourceMapView(originalFiles,'Town').blocks[0],0x3001);
 const exported=await readSourceZip(new Uint8Array(fs.readFileSync(await mapZip.path())));const read=sourceMapView(exported,'Town');assert.equal(read.blocks[0],0x5402);assert.equal(read.border.blocks[0],0x3002);assert.equal(read.events[0].y,1);assert.equal(read.header.allow_running,false);assert.equal(new TextDecoder().decode(exported.get('data/maps/Town/map.json')),'{"id":"MAP_TOWN", "layout":"LAYOUT_TOWN","allow_running":false,"custom":1e5,"connections":[{"map":"MAP_NEIGHBOR","offset":-1,"direction":"up"}],"object_events":[{"x":0,"y":1,"elevation":4,"movement_range_x":5,"movement_range_y":2,"script":"Event_X"}]}\n');
 assert.equal(read.connections[0].offset,-1);assert.equal(sourceMapView(exported,'Neighbor').connections[0].offset,1);assert.equal(new TextDecoder().decode(exported.get('data/maps/Neighbor/map.json')),'{"id":"MAP_NEIGHBOR","layout":"LAYOUT_NEIGHBOR","connections":[{"map":"MAP_TOWN","offset":1,"direction":"down","custom":1e5}]}\n');
 console.log('PASS actual mobile source map cell, header and event position, history, cold reopen and source ZIP readback');
 // Native source rectangle operations share the existing queued map transaction.
 await page.evaluate(()=>__releaseQA.source().open('maps'));await page.locator('#sourceMapGrid').waitFor({state:'visible'});
 await page.locator('details:has(#sourceRectApply) summary').click();
 await page.locator('#sourceRectWidth').fill('2');await page.locator('#sourceRectHeight').fill('2');
 await page.locator('#sourceRectOperation').selectOption('rotate-cw');await page.locator('#sourceRectApply').click();
 assert.match(await page.locator('#sourceStatus').innerText(),/4 rectangle cells changed locally/);
 await page.locator('#sourceMapQueue').click();
 assert.equal(await page.evaluate(()=>__releaseQA.project().sourceEngine.mapEdits[0].events[0].afterY),1);
 await page.evaluate(()=>__releaseQA.persist());await page.reload();await page.waitForFunction(()=>globalThis.__releaseQA&&document.querySelector('#loading')?.hidden);await leaveHome();
 await page.evaluate(()=>__releaseQA.source().open('maps'));await page.locator('#sourceMapGrid').waitFor({state:'visible'});
 await page.locator('#sourceReviewQuick').click();const rectangleDownload=page.waitForEvent('download');await page.locator('#sourceExport').click();
 const rectangleFiles=await readSourceZip(new Uint8Array(fs.readFileSync(await (await rectangleDownload).path())));
 assert.deepEqual(sourceMapView(rectangleFiles,'Town').blocks,[0x3002,0x5402,0x3001,0x3402]);
 assert.equal(new TextDecoder().decode(rectangleFiles.get('data/maps/Town/map.json')),new TextDecoder().decode(exported.get('data/maps/Town/map.json')));
 // Restore the previously reviewed cell edit for later tests. The project
 // history roundtrip for rectangles is exercised in the native Node test.
 await page.evaluate(()=>__releaseQA.change(()=>{__releaseQA.project().sourceEngine.mapEdits[0].cells=[{at:0,before:0x3001,after:0x5402}];}));
 console.log('PASS actual mobile source rectangle rotation, complete cell fields, queue, cold reopen and source ZIP; events unchanged');
 // Review contiguous versus all matching cells through actual phone controls.
 await page.evaluate(()=>__releaseQA.source().open('maps'));
 await page.locator('#sourceMapGrid').click({position:{x:36,y:36}});
 await page.locator('#sourceMapTile').selectOption('2');
 await page.locator('details:has(#sourceMapFillApply) summary').click();
 await page.locator('#sourceMapFillApply').click();
 assert.match(await page.locator('#sourceStatus').innerText(),/1 matching cells/);
 await page.locator('#sourceMapQueue').click();
 assert.deepEqual(await page.evaluate(()=>__releaseQA.project().sourceEngine.mapEdits[0].cells),[{at:0,before:0x3001,after:0x5402},{at:3,before:0x3001,after:0x3002}]);
 await page.evaluate(()=>__releaseQA.undo());await page.evaluate(()=>__releaseQA.source().open('maps'));
 // Full elevation bucket includes disconnected regions; only matching elevation bits change.
 await page.locator('#sourceMapGrid').click({position:{x:36,y:36}});
 await page.locator('#sourceMapElevation').fill('9');
 await page.locator('details:has(#sourceMapFillApply) summary').click();
 await page.locator('#sourceMapFillField').selectOption('elevation');
 await page.locator('#sourceMapFillRegion').selectOption('all');
 await page.locator('#sourceMapFillApply').click();
 assert.match(await page.locator('#sourceStatus').innerText(),/3 matching cells/);
 await page.locator('#sourceMapQueue').click();
 assert.deepEqual(await page.evaluate(()=>__releaseQA.project().sourceEngine.mapEdits[0].cells),[{at:0,before:0x3001,after:0x5402},{at:1,before:0x3402,after:0x9402},{at:2,before:0x3002,after:0x9002},{at:3,before:0x3001,after:0x9001}]);
 await page.evaluate(()=>__releaseQA.persist());await page.reload();await page.waitForFunction(()=>globalThis.__releaseQA&&document.querySelector('#loading')?.hidden);await leaveHome();
 await page.evaluate(()=>__releaseQA.source().open('maps'));await page.locator('#sourceMapGrid').waitFor({state:'visible'});
 await page.locator('#sourceReviewQuick').click();const fillDownload=page.waitForEvent('download');await page.locator('#sourceExport').click();
 const filled=await readSourceZip(new Uint8Array(fs.readFileSync(await (await fillDownload).path())));assert.deepEqual(sourceMapView(filled,'Town').blocks,[0x5402,0x9402,0x9002,0x9001]);
 // Restore known pre-bucket fixture for subsequent Porymap workflows.
 await page.evaluate(()=>__releaseQA.change(()=>{__releaseQA.project().sourceEngine.mapEdits[0].cells=__releaseQA.project().sourceEngine.mapEdits[0].cells.filter(c=>c.at===0);}));
 console.log('PASS actual mobile connected and all-matching source bucket fill, exact fields, queue, undo, cold reopen and ZIP readback');


 await page.evaluate(()=>__releaseQA.source().open('maps'));
 const poryCfg='# Porymap export\nbase_game_version=pokeemerald\nblock_metatile_id_mask=0x3ff\nprefabs_filepath=prefabs.json\n';
 const poryPrefab='[{"name":"One tile","width":1,"height":1,"primary_tileset":"gTileset_General","secondary_tileset":"gTileset_B","metatiles":[{"x":0,"y":0,"metatile_id":1,"collision":0,"elevation":3}],"extra":"preserve"}]\n';
 await page.locator('#sourcePorymapFile').setInputFiles({name:'porymap.project.cfg',mimeType:'text/plain',buffer:Buffer.from(poryCfg)});await page.locator('#sourcePorymapConfigSave').waitFor({state:'attached'});await page.locator('#sourcePorymapFormats summary').click();await page.locator('#sourcePorymapConfigSave').waitFor({state:'visible'});
 await page.locator('#sourcePorymapFile').setInputFiles({name:'prefabs.json',mimeType:'application/json',buffer:Buffer.from(poryPrefab)});await page.locator('#sourceMapPrefab').waitFor({state:'visible'});
 await page.locator('#sourceMapGrid').click({position:{x:36,y:12}});await page.locator('#sourceMapPrefabStamp').click();await page.locator('#sourceMapQueue').click();
 const draft=await page.evaluate(()=>__releaseQA.project().sourceEngine);assert.equal(draft.porymapConfigText,poryCfg);assert.equal(draft.porymapPrefabsText,poryPrefab);assert.deepEqual(draft.mapEdits[0].cells,[{at:0,before:0x3001,after:0x5402},{at:1,before:0x3402,after:0x3001}]);
 await page.evaluate(()=>__releaseQA.persist());await page.reload();await page.waitForFunction(()=>globalThis.__releaseQA&&document.querySelector('#loading')?.hidden);await leaveHome();await page.evaluate(()=>__releaseQA.source().open('maps'));await page.locator('#sourceMapPrefabStamp').waitFor({state:'visible'});
 await page.locator('#sourcePorymapFormats summary').click();await page.locator('#sourcePorymapPrefabsSave').waitFor({state:'visible'});const prefabDownload=page.waitForEvent('download');await page.locator('#sourcePorymapPrefabsSave').click();assert.equal(fs.readFileSync(await (await prefabDownload).path(),'utf8'),poryPrefab);
 await page.locator('#sourceReviewQuick').click();const poryDownload=page.waitForEvent('download');await page.locator('#sourceExport').click();const exportedPory=await readSourceZip(new Uint8Array(fs.readFileSync(await (await poryDownload).path())));assert.equal(new TextDecoder().decode(exportedPory.get('porymap.project.cfg')),poryCfg);assert.deepEqual(sourceMapView(exportedPory,'Town').blocks.slice(0,2),[0x5402,0x3001]);
 console.log('PASS actual mobile Porymap project CFG and prefab JSON import, stamp, cold reopen, exact prefab download and source ZIP');
 await page.evaluate(()=>__releaseQA.source().open('maps'));await page.locator('#sourceMapGrid').waitFor({state:'visible'});
 await page.locator('#sourceMapGrid').click({position:{x:12,y:12}});
 await page.locator('details:has(#sourceMapPrefabCapture) summary').click();
 await page.locator('#sourceMapPrefabName').fill('Town capture');await page.locator('#sourceMapPrefabWidth').fill('2');await page.locator('#sourceMapPrefabHeight').fill('2');
 // Capture local unqueued changes without discarding those changes.
 await page.locator('#sourceMapTile').selectOption('1');await page.locator('#sourceMapCellApply').click();
 await page.locator('#sourceMapPrefabCapture').click();
 assert.equal(await page.locator('#sourceMapTile').inputValue(),'1');
 assert.equal(await page.locator('#sourceMapPrefab').inputValue(),'1');
 const captured=await page.evaluate(()=>__releaseQA.project().sourceEngine.porymapPrefabsText);
 assert.equal(captured.slice(0,poryPrefab.lastIndexOf(']')),poryPrefab.slice(0,poryPrefab.lastIndexOf(']')));
 const captureRows=JSON.parse(captured);assert.equal(captureRows.length,2);assert.equal(captureRows[1].name,'Town capture');assert.equal(captureRows[1].metatiles[0].metatile_id,1);assert.equal(captureRows[1].metatiles[0].collision,1);
 await page.evaluate(()=>__releaseQA.persist());await page.reload();await page.waitForFunction(()=>globalThis.__releaseQA&&document.querySelector('#loading')?.hidden);await leaveHome();await page.evaluate(()=>__releaseQA.source().open('maps'));await page.locator('#sourceMapPrefab').waitFor({state:'visible'});
 assert.equal(await page.locator('#sourceMapTile').inputValue(),'2'); // draft was not queued
 await page.locator('#sourcePorymapFormats summary').click();await page.locator('#sourcePorymapPrefabsSave').waitFor({state:'visible'});const captureDownload=page.waitForEvent('download');await page.locator('#sourcePorymapPrefabsSave').click();assert.equal(fs.readFileSync(await (await captureDownload).path(),'utf8'),captured);
 await page.locator('#sourceMapPrefab').selectOption('1');await page.locator('#sourceMapPrefabStamp').click();await page.locator('#sourceMapQueue').click();assert.equal(await page.evaluate(()=>__releaseQA.project().sourceEngine.mapEdits[0].cells[0].after),0x5401);
 // Restore existing map edit for later tests.
 await page.evaluate(()=>__releaseQA.change(()=>{__releaseQA.project().sourceEngine.mapEdits[0].cells[0].after=0x5402;}));
 console.log('PASS actual mobile Porymap prefab capture, local draft retention, existing JSON preservation, cold reload, download and stamp');


 await page.evaluate(()=>__releaseQA.source().open('sourcePalettes'));await page.locator('#sourcePaletteSlot').waitFor({state:'visible'});await page.locator('#sourcePaletteSlot').selectOption('1');
 const paletteACT=Buffer.from(Array.from({length:256},(_,i)=>[i,(i+1)%256,(i+2)%256]).flat());await page.locator('#sourcePaletteFile').setInputFiles({name:'art.act',mimeType:'application/octet-stream',buffer:paletteACT});await page.locator('#sourcePaletteBankIndex').waitFor({state:'visible'});await page.locator('#sourcePaletteBankIndex').selectOption('1');await page.locator('#sourcePaletteBankApply').click();assert.equal(await page.locator('#sourcePaletteColor0').inputValue(),'#101112');
 await page.locator('#sourcePaletteShared').check();await page.locator('#sourcePaletteQueue').click();const paletteDraft=await page.evaluate(()=>__releaseQA.project().sourceEngine.tilesetPaletteEdits[0]);assert.equal(paletteDraft.slot,1);assert.deepEqual(paletteDraft.colors[0],[16,17,18]);await page.evaluate(()=>__releaseQA.undo());assert.equal(await page.evaluate(()=>__releaseQA.project().sourceEngine.tilesetPaletteEdits),undefined);await page.evaluate(()=>__releaseQA.redo());await page.evaluate(()=>__releaseQA.persist());
 await page.reload();await page.waitForFunction(()=>globalThis.__releaseQA&&document.querySelector('#loading')?.hidden);await leaveHome();await page.evaluate(()=>__releaseQA.source().open('sourcePalettes'));await page.locator('#sourcePaletteSlot').waitFor({state:'visible'});await page.locator('#sourcePaletteSlot').selectOption('1');assert.equal(await page.locator('#sourcePaletteColor0').inputValue(),'#101112');
 const {parsePorymapPalette,sourceTilesetPalettes}=await import('../dist/decomp-project.js');const paletteDownload=page.waitForEvent('download');await page.locator('#sourcePaletteDownload').click();assert.deepEqual(parsePorymapPalette('palette.pal',new Uint8Array(fs.readFileSync(await (await paletteDownload).path()))).colors,paletteDraft.colors);
 await page.locator('#sourceReviewQuick').click();const paletteZip=page.waitForEvent('download');await page.locator('#sourceExport').click();const exportedPalette=await readSourceZip(new Uint8Array(fs.readFileSync(await (await paletteZip).path())));assert.deepEqual(sourceTilesetPalettes(exportedPalette,'Town').slots.find(s=>s.slot===1).colors,paletteDraft.colors);assert.equal(new TextDecoder().decode(exportedPalette.get('data/tilesets/primary/test/palettes/00.pal')),'JASC-PAL\r\n0100\r\n16\r\n'+Array.from({length:16},(_,i)=>i===0?'255 0 0':'0 0 0').join('\r\n')+'\r\n');
 console.log('PASS actual mobile Porymap ACT bank import, source palette owner confirmation, undo/redo, cold reopen, exact JASC download and source ZIP');

 await page.evaluate(()=>__releaseQA.source().open('sourceMetatiles'));await page.locator('#sourceBvdKind').waitFor({state:'visible'});await page.locator('#sourceBvdKind').selectOption('secondary');
 const {parsePorymapBvd,encodePorymapBvd,sourceTilesetMetatiles}=await import('../dist/decomp-project.js'),tileBytes=new Uint8Array(32),attrBytes=new Uint8Array(4);tileBytes[3]=42;attrBytes[2]=0xa5;
 const bvd=encodePorymapBvd('RSE ',tileBytes,attrBytes);
 await page.locator('#sourceBvdFile').setInputFiles({name:'test.bvd',mimeType:'application/octet-stream',buffer:Buffer.from(bvd)});await page.waitForFunction(()=>document.querySelector('#sourceBvdSummary').textContent.includes('1 changed metatile graphics'));
 await page.locator('#sourceBvdConfirm').check();await page.locator('#sourceBvdQueue').click();const savedBvd=await page.evaluate(()=>__releaseQA.project().sourceEngine.tilesetBvdEdits[0]);assert.deepEqual(savedBvd.after,[...bvd]);
 await page.evaluate(()=>__releaseQA.undo());assert.equal(await page.evaluate(()=>__releaseQA.project().sourceEngine.tilesetBvdEdits),undefined);await page.evaluate(()=>__releaseQA.redo());await page.evaluate(()=>__releaseQA.persist());
 await page.reload();await page.waitForFunction(()=>globalThis.__releaseQA&&document.querySelector('#loading')?.hidden);await leaveHome();await page.evaluate(()=>__releaseQA.source().open('sourceMetatiles'));await page.locator('#sourceBvdKind').waitFor({state:'visible'});await page.locator('#sourceBvdKind').selectOption('secondary');assert.match(await page.locator('#sourceBvdSummary').innerText(),/1 changed metatile graphics records · 1 changed attribute records/);
 const downloadBvd=page.waitForEvent('download');await page.locator('#sourceBvdDownload').click();assert.deepEqual(new Uint8Array(fs.readFileSync(await (await downloadBvd).path())),bvd);
 await page.locator('#sourceReviewQuick').click();const bvdZip=page.waitForEvent('download');await page.locator('#sourceExport').click();const exportedBvd=await readSourceZip(new Uint8Array(fs.readFileSync(await (await bvdZip).path())));assert.deepEqual(sourceTilesetMetatiles(exportedBvd,'Town').banks.find(b=>b.kind==='secondary').data,bvd);assert.deepEqual(sourceTilesetMetatiles(exportedBvd,'Town').banks.find(b=>b.kind==='primary').tiles,new Uint8Array(32));
 console.log('PASS actual mobile Advance Map BVD bank import, exact source ownership, undo/redo, cold reopen, BVD download and source ZIP');
 // Individual native fields extend the same BVD bank and shared-owner transaction.
 await page.evaluate(()=>__releaseQA.source().open('sourceMetatiles'));await page.locator('#sourceBvdKind').waitFor({state:'visible'});await page.locator('#sourceBvdKind').selectOption('secondary');
 await page.locator('details:has(#sourceAttrApply) summary').click();await page.locator('#sourceAttrIndex').fill('1');await page.locator('#sourceAttrIndex').dispatchEvent('change');
 assert.equal(await page.locator('#sourceAttr_behavior').inputValue(),'165');await page.locator('#sourceAttr_behavior').fill('2');await page.locator('#sourceAttr_layer').fill('2');await page.locator('#sourceAttrApply').click();
 assert.match(await page.locator('#sourceAttrRaw').innerText(),/0x2002/);assert.equal(await page.locator('#sourceBvdConfirm').isChecked(),false);
 await page.locator('#sourceBvdConfirm').check();await page.locator('#sourceBvdQueue').click();
 const attributeDraft=await page.evaluate(()=>__releaseQA.project().sourceEngine.tilesetBvdEdits[0]);
 const {sourceMetatileAttributeFields}=await import('../dist/decomp-project.js');assert.equal(sourceMetatileAttributeFields(Uint8Array.from(attributeDraft.after),1).raw,0x2002);assert.deepEqual(parsePorymapBvd(Uint8Array.from(attributeDraft.after)).tiles,tileBytes);
 await page.evaluate(()=>__releaseQA.undo());assert.deepEqual(await page.evaluate(()=>__releaseQA.project().sourceEngine.tilesetBvdEdits[0].after),[...bvd]);await page.evaluate(()=>__releaseQA.redo());await page.evaluate(()=>__releaseQA.persist());
 await page.reload();await page.waitForFunction(()=>globalThis.__releaseQA&&document.querySelector('#loading')?.hidden);await leaveHome();
 await page.evaluate(()=>__releaseQA.source().open('sourceMetatiles'));await page.locator('#sourceBvdKind').waitFor({state:'visible'});await page.locator('#sourceBvdKind').selectOption('secondary');
 await page.locator('details:has(#sourceAttrApply) summary').click();await page.locator('#sourceAttrIndex').fill('1');await page.locator('#sourceAttrIndex').dispatchEvent('change');assert.match(await page.locator('#sourceAttrRaw').innerText(),/0x2002/);
 await page.locator('#sourceReviewQuick').click();const attributeZip=page.waitForEvent('download');await page.locator('#sourceExport').click();const exportedAttributes=await readSourceZip(new Uint8Array(fs.readFileSync(await (await attributeZip).path())));
 assert.deepEqual(sourceTilesetMetatiles(exportedAttributes,'Town').banks.find(b=>b.kind==='secondary').data,Uint8Array.from(attributeDraft.after));
 console.log('PASS actual mobile individual native behavior/layer fields, existing BVD graphics retained, owner approval, undo/redo, cold reopen and source ZIP');
 // Static where-used includes the actual queued source map, not just the original bank.
 await page.evaluate(()=>__releaseQA.source().open('maps'));await page.locator('#sourceMapPick').waitFor({state:'visible'});await page.locator('#sourceMapPick').selectOption('Town');
 await page.locator('#sourceMapGrid').click({position:{x:36,y:36}});await page.locator('#sourceMapTile').selectOption('2');await page.locator('#sourceMapCellApply').click();await page.locator('#sourceMapQueue').click();
 await page.evaluate(()=>__releaseQA.source().open('sourceMetatiles'));await page.locator('#sourceBvdKind').waitFor({state:'visible'});await page.locator('#sourceBvdKind').selectOption('secondary');
 await page.locator('details:has(#sourceUsageScan) summary').click();await page.locator('#sourceUsageScan').click();
 const {sourceMetatileUsage}=await import('../dist/decomp-project.js'),priorUsage=sourceMetatileUsage(exportedAttributes,'Town','secondary',0);
 assert.match(await page.locator('#sourceUsageSummary').innerText(),new RegExp((priorUsage.count+1)+' stored cells'));
 const usageDownload=page.waitForEvent('download');await page.locator('#sourceUsageDownload').click();const usage=JSON.parse(fs.readFileSync(await (await usageDownload).path(),'utf8'));
 assert.equal(usage.count,priorUsage.count+1);assert.equal(usage.globalId,2);assert.equal(usage.problems.length,0);
 await page.locator('#sourceReviewQuick').click();const usageZip=page.waitForEvent('download');await page.locator('#sourceExport').click();const usagesource=await readSourceZip(new Uint8Array(fs.readFileSync(await (await usageZip).path())));
 assert.deepEqual(sourceMetatileUsage(usagesource,'Town','secondary',0),usage);
 await page.evaluate(()=>__releaseQA.undo());
 console.log('PASS actual mobile statically bank-scoped native metatile where-used, queued map projection, JSON report and independent source ZIP readback');





 // Build two multi-clause abilities using the real mobile form, not templates or model stubs.
 const abilityRecipeCases=[
  {name:'Audacity QA',description:'Sound rules.',rules:[
   {when:'move_used',condition:'sound_attack',target:'self',effect:'change_move_type',value:1,parameter:'primary_type'},
   {when:'move_used',condition:'sound_attack',target:'self',effect:'skip_accuracy',value:1,parameter:''},
   {when:'move_used',condition:'sound_attack',target:'enemy',effect:'bypass_soundproof',value:1,parameter:''}]},
  {name:'Storm Guard QA',description:'A mixed ability.',rules:[
   {when:'switch_in',condition:'always',target:'field',effect:'weather',value:5,parameter:'sandstorm'},
   {when:'turn_end',condition:'always',target:'self',effect:'stat_stage',value:2,parameter:'Sp. Defense'},
   {when:'damage_calculation',condition:'contact_dragon',target:'self',effect:'damage_multiplier',value:50,parameter:'incoming'}]}
 ];
 await page.evaluate(()=>__releaseQA.abilities().open());
 for(const recipe of abilityRecipeCases){
  await page.locator('#abilityMakerNew').click();
  await page.locator('#makerAbilityName').fill(recipe.name);
  await page.locator('#makerAbilityDescription').fill(recipe.description);
  for(const [i,r] of recipe.rules.entries()){
   await page.locator('#makerAbilityRuleAdd').click();
   for(const [key,control] of [['when','maWhen'],['condition','maIf'],['target','maTarget'],['effect','maEffect']])await page.locator('#'+control+i).selectOption(r[key]);
   await page.locator('#maValue'+i).fill(String(r.value));
   await page.locator('#maParam'+i).fill(r.parameter);
   await page.locator('#makerAbilityName').click();
  }
  assert.match(await page.locator('#makerAbilitySourcePlan').textContent(),/These clauses can be queued on the exact reviewed Emerald Expansion source/);
  assert.equal(await page.locator('#makerAbilityNative').isChecked(),false);
  assert(await page.locator('#dialogBody').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Ability form overflows phone width');
  await page.locator('#submitDialog').click();
  await page.locator('#abilityMakerNew').waitFor({state:'visible'});
 }
 const recipeDownload=page.waitForEvent('download');await page.locator('#abilityMakerExportPack').click();
 const recipePack=JSON.parse(fs.readFileSync(await (await recipeDownload).path(),'utf8'));
 for(const recipe of abilityRecipeCases)assert.deepEqual(recipePack.abilities.find(a=>a.name===recipe.name),recipe);
 await page.locator('#abilityMakerRecipeFile').setInputFiles({name:'ability-recipes.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({kind:'pokebacon-ability-recipes',version:1,abilities:abilityRecipeCases}))});
 await page.waitForFunction(names=>names.every(name=>__releaseQA.project().abilityStudio.abilities.filter(a=>a.name===name).length===2),abilityRecipeCases.map(a=>a.name));
 await page.evaluate(()=>__releaseQA.persist());await page.reload();await page.waitForFunction(()=>globalThis.__releaseQA&&document.querySelector('#loading')?.hidden);await leaveHome();await page.evaluate(()=>__releaseQA.abilities().open());await page.locator('#abilityMakerNew').waitFor({state:'visible'});
 const actualAbilityRows=await page.evaluate(()=>__releaseQA.project().abilityStudio.abilities);
 for(const recipe of abilityRecipeCases){
  const rows=actualAbilityRows.filter(a=>a.name===recipe.name);assert.equal(rows.length,2);assert.notEqual(rows[0].id,rows[1].id);
  for(const row of rows){assert.deepEqual(row.rules,recipe.rules);assert.equal(row.description,recipe.description);assert(!row.native?.enabled);}
 }
 console.log('PASS actual mobile Ability Maker custom sound, weather, stat and typed contact recipes, JSON round trip and IndexedDB reload');

 assert.equal(errors.length,0,errors.join('\n'));
 console.log('PASS mobile sprite tools, IndexedDB reload, event search, named-state branch creation, saved structure after reload and shared-script confirmation. Screenshots: '+screens);
}finally{await context.close();await browser.close();await new Promise(resolve=>server.close(resolve));}
