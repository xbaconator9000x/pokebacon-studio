// Actual 412px editor, local synthetic species only. Run with Playwright and
// Chromium installed; no original ROM or external site needed.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {makeZip} from '../dist/zip.js';
import {speciesFramePNG,parseSpeciesPack,exportSpeciesPackZip} from '../dist/species-pack.js';
const require=createRequire(process.env.MAP_STUDIO_QA_RUNTIME?path.resolve(process.env.MAP_STUDIO_QA_RUNTIME,'package.json'):import.meta.url),{chromium}=require('playwright');
const root=path.resolve('dist'),hook='\nglobalThis.__speciesQA={project:()=>project,persist,openWorkspace,workspaceMenu};';
const server=http.createServer((req,res)=>{
 const name=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';
 if(name==='assets/private-sprite-library.json'){res.setHeader('Content-Type','application/json');res.end('null');return;}
 const file=path.resolve(root,name);
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
 res.setHeader('Content-Type',({'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.png':'image/png','.wasm':'application/wasm'})[path.extname(file)]||'application/octet-stream');
 const bytes=fs.readFileSync(file);res.end(name==='app.js'?bytes.toString()+hook:bytes);
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({executablePath:process.env.MAP_STUDIO_CHROMIUM||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',...(process.env.PB_SINGLE_PROCESS?['--single-process']:[])]});
const context=await browser.newContext({viewport:{width:412,height:915},deviceScaleFactor:1,isMobile:true,hasTouch:true,acceptDownloads:true,serviceWorkers:'block'}),page=await context.newPage(),errors=[];
page.on('pageerror',e=>{errors.push(e.message);console.log('pageerror',e.message);});page.on('requestfailed',r=>console.log('failed request',r.url(),r.failure()?.errorText));
const screenshots=process.env.MAP_STUDIO_SCREENSHOTS;if(screenshots)fs.mkdirSync(screenshots,{recursive:true});
const snap=async name=>{if(screenshots)await page.screenshot({path:path.join(screenshots,name),animations:'disabled'});};
const ready=async()=>{await page.waitForFunction(()=>globalThis.__speciesQA&&document.querySelector('#loading')?.hidden,{},{timeout:60000});await page.locator('#home').waitFor({state:'visible'});await page.locator('#closeDialog').click();await page.waitForFunction(()=>!document.querySelector('#dialog').open);};
const open=()=>page.evaluate(()=>__speciesQA.openWorkspace('creatures'));
const importFile=async(buffer,name)=>{const chooser=page.waitForEvent('filechooser');await page.locator('#creaturePackImport').click();await(await chooser).setFiles({name,mimeType:name.endsWith('.zip')?'application/zip':'application/json',buffer});await page.locator('#portableApply').waitFor();};
const projectView=()=>page.evaluate(()=>{const p=__speciesQA.project();return{id:p.id,groups:p.spriteStudio?.groups.map(g=>({id:g.id,key:g.portableSpecies?.key,name:g.name,metadata:g.portableSpecies,views:g.views,shiny:g.portableShinyRoles})),romEdits:p.romEdits||{}};});
try{
 const manifest=JSON.parse(fs.readFileSync('docs/examples/pokemon-species-line.json','utf8')),v={width:64,height:64,normal:['#000000','#ff0000','#33bb44'],shiny:['#000000','#3355ff','#ffcc55'],frames:[Array.from({length:4096},(_,i)=>i===2079?1:i===2080?2:0)]};
 manifest.species[0].art.front={width:64,height:64,frames:['sprites/front.png'],shinyFrames:['sprites/front-shiny.png']};
 const zip=Buffer.from(await makeZip([['pokemon.json',JSON.stringify(manifest)],['sprites/front.png',speciesFramePNG(v,0)],['sprites/front-shiny.png',speciesFramePNG(v,0,'shiny')]]).arrayBuffer());
 await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'commit',timeout:60000});console.log('Editor navigation started');await ready();await open();console.log('Actual Pokémon workshop opened');
 const before=await projectView();
 await importFile(zip,'external-line.zip');assert.match(await page.locator('#dialogBody').innerText(),/2 new/);assert.match(await page.locator('#dialogBody').innerText(),/Project drafts only/);await snap('portable-review.png');
 assert.deepEqual(await projectView(),before,'review does not mutate the project');
 await page.locator('#portableApply').click();await page.locator('[data-creature]').first().waitFor();let current=await projectView();
 assert.equal(current.groups.length,2);assert.equal(current.groups[0].views.front.frames[0][2079],1);assert.equal(current.groups[0].views.front.normal[2],'#33bb44');assert.equal(current.groups[0].views.front.shiny[2],'#ffcc55');assert.equal(current.groups[0].metadata.evolutions[0].target,'my-region:demoevo');assert.deepEqual(current.romEdits,before.romEdits);
 await page.locator('[data-creature]').first().click();await page.locator('#portableEditMetadata').click();await page.getByLabel('Display name',{exact:true}).fill('Demo Pup Edited');await page.getByLabel('HP',{exact:true}).fill('57');await page.locator('#portableFieldsSave').click();await page.locator('#portableSingleZIP').waitFor();assert.match(await page.locator('#dialogBody').innerText(),/Demo Pup|HP|hp 57/);await snap('portable-detail.png');
 // Native actions are not present even when legacy creature installation exists.
 assert.equal(await page.locator('#creatureInstall').count(),0);
 // Make a genuine exported PNG-containing ZIP via actual UI. Then reopen
 // project and import same package to verify identical review.
 const downloadPromise=page.waitForEvent('download');await page.locator('#portableSingleZIP').click();const download=await downloadPromise,filePath=await download.path(),exported=fs.readFileSync(filePath);
 assert.match(download.suggestedFilename(),/Demo_Pup_Edited.zip/);
 await page.locator('#portableEditBack').click();await page.evaluate(()=>__speciesQA.persist());current=await projectView();assert.equal(current.groups[0].metadata.stats.hp,57);assert.equal(current.groups[0].name,'Demo Pup Edited');
 await page.reload({waitUntil:'commit',timeout:60000});await ready();await open();assert.deepEqual(await projectView(),current,'actual IndexedDB project cold reload preserves species, metadata and sprite art');
 await importFile(exported,'same-line.zip');assert.match(await page.locator('#dialogBody').innerText(),/1 identical/);assert.equal(await page.locator('#portableApply').isEnabled(),false);await page.locator('#portableCancel').click();
 // JSON import is independent of the ZIP path.
 const other={format:'pokebacon-species-pack',version:1,species:[{key:'my-region:third',name:'Third',kind:'new',art:{}}]};
 await importFile(Buffer.from(JSON.stringify(other)),'third.json');assert.match(await page.locator('#dialogBody').innerText(),/1 new/);await page.locator('#portableApply').click();assert.equal((await projectView()).groups.length,3);
 // Start from the actual ordinary sprite group workflow, not a pre-authored package.
 await page.locator('#creatureNew').click();await page.locator('#newSpriteName').fill('Fresh Sprite');await page.getByRole('button',{name:'Create group',exact:true}).click();
 await page.locator('#spriteCanvas').waitFor();await page.locator('#spriteCanvas').click({position:{x:20,y:20}});
 await page.locator('.sprite-mobile-title').click();await page.locator('#spriteCreature').click();await page.locator('#creatureName').waitFor();
 await page.locator('#creatureStat0').fill('61');await page.locator('summary[aria-label="More Pokémon tools"]').click();
 await page.locator('#creaturePromote').click();assert.match(await page.locator('#promoteKey').inputValue(),/:fresh-sprite$/);await page.locator('#promoteKey').fill(' Test : Fresh Sprite ');
 await page.locator('#promoteShiny').check();await page.locator('#promoteReview').click();
 assert.match(await page.locator('#dialogBody').innerText(),/missing fields or artwork/);
 const legacy=(await projectView()).groups.at(-1);assert.equal(legacy.key,undefined);assert.ok(legacy.views.front.frames[0].some(Boolean));
 await page.locator('#promoteApply').click();await page.locator('#portableSingleZIP').waitFor();const promoted=(await projectView()).groups.at(-1);
 assert.equal(promoted.id,legacy.id);assert.deepEqual(promoted.views,legacy.views);assert.equal(promoted.key,'test:fresh-sprite');assert.equal(promoted.metadata.stats.hp,61);
 await page.locator('#closeDialog').click();
 await page.locator('#undoButton').click();assert.equal((await projectView()).groups.at(-1).key,undefined);assert.deepEqual((await projectView()).groups.at(-1).views,legacy.views);
 await page.locator('#redoButton').click();assert.deepEqual((await projectView()).groups.at(-1),promoted);
 await open();await page.locator('#portableSingleZIP').waitFor();
 const promotionDownload=page.waitForEvent('download');await page.locator('#portableSingleZIP').click();const promotedFile=fs.readFileSync(await(await promotionDownload).path());
 await page.locator('#portableEditBack').click();await page.evaluate(()=>__speciesQA.persist());const promotedProject=await projectView();
 await page.reload({waitUntil:'commit',timeout:60000});await ready();await open();assert.deepEqual(await projectView(),promotedProject);
 await importFile(promotedFile,'promoted.zip');assert.match(await page.locator('#dialogBody').innerText(),/1 identical/);await page.locator('#portableCancel').click();
 console.log('PASS 412px ordinary sprite group → native portable registration, artwork and UUID unchanged, saved HP retained, ZIP identical reimport and cold reopen.');
 // Guided authoring from the workshop: same portable group, actual canvas and typed form fields.
 await page.evaluate(()=>{__speciesQA.project().name='Gondara';});await page.locator('#creatureGuidedNew').click();await page.locator('#portableNewName').fill('Platy');assert.equal(await page.locator('#portableNewKey').inputValue(),'gondara:platy');await page.locator('#portableNewKey').fill('Gondara:Platy');assert.match(await page.locator('#portableNewKeyStatus').innerText(),/Will use: gondara:platy/);await page.locator('#portableNewNext').click();await page.locator('#portableApply').click();await page.locator('[data-pw-art="front"]').click();await page.locator('#spriteCanvas').click({position:{x:24,y:24}});
 await page.locator('.sprite-mobile-title').click();await page.locator('#spriteCreature').click();await page.locator('#portableGuided').click();await page.locator('[data-pw-confirm="front"]').check();await page.locator('[data-pw-step="identity"]').click();
 const fill=async(k,v)=>page.locator('#pw-'+k).fill(String(v)),sel=async(k,v)=>page.locator('#pw-'+k).selectOption(v);
 await sel('type1','bug');await sel('type2','steel');for(const [k,v]of Object.entries({hp:61,attack:48,defense:90,speed:35,specialAttack:65,specialDefense:72,primary:'Sturdy',secondary:'None',hidden:'None'}))await fill(k,v);
 await page.locator('#pw-next').click();await page.locator('#pw-evo-reviewed').check();await page.locator('#pw-add-evolution').click();const evo=page.locator('#pw-evolutions article');await evo.locator('[data-field="target"]').fill('my-region:third');await evo.locator('[data-field="level"]').fill('18');await page.locator('#pw-next').click();
 await page.locator('#pw-zero-ev').click();await fill('defense',2);await page.locator('#pw-held-reviewed').check();await page.locator('#pw-add-drop').click();const drop=page.locator('#pw-drops article');await drop.locator('[data-field="item"]').fill('Steel Dust');await drop.locator('[data-field="chance"]').fill('25');await drop.locator('[data-field="quantity"]').fill('2');await page.locator('#pw-next').click();
 await fill('levelUp','1: Tackle\n7: Metal Claw');await fill('tm','Protect');await fill('egg','Growl');for(const k of ['hm','tutor'])await page.locator('#pw-reviewed-'+k).check();await page.locator('#pw-next').click();
 for(const [k,v]of Object.entries({eggGroups:'Bug',genderRatio:50,eggCycles:20,category:'Test bug',entry:'A guide test bug.',heightDm:5,weightHg:72,catchRate:100,baseExperience:64,friendship:70,growthRate:'Medium Fast'}))await fill(k,v);
 await page.locator('#pw-next').click();await page.locator('#pw-detail').waitFor();assert.match(await page.locator('#dialogBody').innerText(),/Custom item drops are portable data only/);await page.locator('#pw-detail').click();
 const completed=(await projectView()).groups.at(-1);assert.equal(completed.key,'gondara:platy');assert.deepEqual(completed.metadata.types,['bug','steel']);assert.equal(completed.metadata.stats.hp,61);assert.equal(completed.metadata.evYield.defense,2);assert.equal(completed.metadata.drops[0].quantity,2);assert.equal(completed.metadata.evolutions[0].level,18);assert.equal(completed.metadata.learnsets.tm[0],'Protect');assert.equal(completed.metadata.breeding.eggGroups[0],'Bug');assert.ok(completed.views.front.frames[0].some(Boolean));assert.ok(completed.shiny.includes('front'));
 const guideDl=page.waitForEvent('download');await page.locator('#portableSingleZIP').click();const guideZip=fs.readFileSync(await(await guideDl).path());await page.locator('#portableEditBack').click();await importFile(guideZip,'guided.zip');assert.match(await page.locator('#dialogBody').innerText(),/1 identical/);await page.locator('#portableCancel').click();await page.evaluate(()=>__speciesQA.persist());const beforeCold=await projectView();await page.reload({waitUntil:'commit',timeout:60000});await ready();await open();assert.deepEqual(await projectView(),beforeCold);console.log('PASS guided Pokémon Workshop 412x915: real sprite canvas, shiny review, typing/stats, evolution, EV/drop rows, all learnsets, breeding/dex, review, portable ZIP and cold reopen.');
 // Duplicate creation in both dialogs must refuse without offering replacement.
 await page.locator('#creatureGuidedNew').click();await page.locator('#portableNewName').fill('Platy');assert.match(await page.locator('#portableNewKeyStatus').innerText(),/already in use/);await page.locator('#portableNewKey').fill(' Gondara : Platy ');await page.locator('#portableNewNext').click();assert.match(await page.locator('#dialogError').innerText(),/already in use/);assert.equal(await page.locator('#portableReplace').count(),0);assert.deepEqual(await projectView(),beforeCold);await page.locator('#portableNewBack').click();
 await page.locator('summary[aria-label="More Pokémon actions"]').click();await page.locator('#creaturePackNew').click();await page.locator('#portableNewName').fill('Platy');await page.locator('#portableNewNext').click();assert.match(await page.locator('#dialogError').innerText(),/already in use/);assert.deepEqual(await projectView(),beforeCold);
 await page.locator('#portableNewKey').fill(' Gondara : Second Mon ');await page.locator('#portableNewName').fill('Second renamed');assert.match(await page.locator('#portableNewKey').inputValue(),/Second Mon|second-mon/);await page.locator('#portableNewNext').click();await page.locator('#portableApply').click();const manual=(await projectView()).groups.at(-1);assert.equal(manual.key,'gondara:second-mon');assert.equal(manual.name,'Second renamed');await page.locator('[data-creature]').last().click();await page.locator('#portableEditMetadata').click();await page.getByLabel('Display name',{exact:true}).fill('Second Final');await page.locator('#portableFieldsSave').click();assert.equal((await projectView()).groups.at(-1).key,'gondara:second-mon');const manualDl=page.waitForEvent('download');await page.locator('#portableSingleZIP').click();const manualZip=fs.readFileSync(await(await manualDl).path());await page.locator('#portableEditBack').click();await importFile(manualZip,'normalised-key.zip');assert.match(await page.locator('#dialogBody').innerText(),/1 identical/);await page.locator('#portableCancel').click();await page.evaluate(()=>__speciesQA.persist());const manualCold=await projectView();await page.reload({waitUntil:'commit',timeout:60000});await ready();await open();assert.deepEqual(await projectView(),manualCold);console.log('PASS user Gondara:Platy capitalised key, automatic project suggestion, ordinary group whitespace/case normalization, guided/manual duplicate refusal, override retained on rename, ZIP and cold reopen.');
 await page.locator('#closeDialog').click();await page.locator('#menuButton').click();await page.locator('#renameProject').click();await page.locator('#projectName').fill('New Region');await page.locator('#submitDialog').click();await page.waitForFunction(()=>!document.querySelector('#dialog').open);assert.deepEqual(await projectView(),manualCold);await open();await page.locator('#creatureGuidedNew').click();await page.locator('#portableNewName').fill('Another Pup');assert.equal(await page.locator('#portableNewKey').inputValue(),'new-region:another-pup');await page.locator('#portableNewBack').click();await page.evaluate(()=>__speciesQA.persist());await page.reload({waitUntil:'commit',timeout:60000});await ready();await open();assert.deepEqual(await projectView(),manualCold);assert.equal(await page.evaluate(()=>__speciesQA.project().name),'New Region');console.log('PASS project rename via real settings changes suggestions for new species only; existing IDs remain byte-identical after cold reopen.');
 assert.deepEqual(errors,[]);console.log('PASS 412px actual Pokémon workshop: external PNG ZIP review/import, preview, edit fields, ZIP export, native install unavailable, IndexedDB cold reopen, identical review and JSON import.');
}finally{await browser.close();await new Promise(r=>server.close(r));}
