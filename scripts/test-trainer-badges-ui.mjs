import {studioQAPage} from './qa-browser-fixture.mjs';
/* Private local browser test: actual Trainer Card editor at phone size.
 * The original legally held ROM is never included in the repository.
 */
import fs from 'node:fs';import path from 'node:path';import http from 'node:http';import assert from 'node:assert/strict';import {createRequire} from 'node:module';
const runtime=process.env.MAP_STUDIO_QA_RUNTIME,file=process.env.PB_BADGE_ROM;
if(!runtime||!file)throw Error('Set MAP_STUDIO_QA_RUNTIME and PB_BADGE_ROM');
const {chromium}=createRequire(path.resolve(runtime,'package.json'))('playwright'),root=path.resolve('dist'),raw=fs.readFileSync(file);
const html=`<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/shell.css"><link rel="stylesheet" href="/compact.css"></head><body><dialog id="dialog"><form><div id="dialogBody"></div></form></dialog><script type="module">
import {trainerCardEditor} from '/trainer-card-ui.js';
import {newProject,validateProject} from '/model.js';
import {GbaMaps} from '/rom.js';
import {buildRom} from '/rom-writer.js';
import {digestBytes} from '/playtest-core.js';
import {findBadgeArt} from '/trainer-badges.js';
import {ProjectStore,readProject,PARTS_STORE} from '/project-store.js';
const rom=new Uint8Array(await(await fetch('/__rom')).arrayBuffer()),reader=await new GbaMaps(rom).discover(),hash=await digestBytes(rom);
const request=indexedDB.open('native-badge-fixture',1);request.onupgradeneeded=()=>{const db=request.result;db.createObjectStore('projects',{keyPath:'id'});db.createObjectStore(PARTS_STORE,{keyPath:'id'});};
const db=await new Promise((ok,no)=>{request.onsuccess=()=>ok(request.result);request.onerror=()=>no(request.error);}),store=new ProjectStore(db);
let project=localStorage.getItem('fixture')?await readProject(db,localStorage.getItem('fixture')):null;
if(!project){project=newProject('Badge fixture');localStorage.setItem('fixture',project.id);await store.save(project);}
const errors=[],modal=(_t,h)=>document.querySelector('#dialogBody').innerHTML=h;modal.replace=modal;
let queue=Promise.resolve(),copy=null;
const api={project:()=>project,session:()=>({reader}),modal,change:fn=>{fn();const record=structuredClone(project);queue=queue.then(()=>store.save(record)).catch(e=>errors.push(e.message));},error:e=>errors.push(e.message),save:async blob=>{copy=new Uint8Array(await blob.arrayBuffer());},toast(){}};
document.querySelector('#dialog').showModal();const ui=trainerCardEditor(api);await ui.open();
globalThis.QA={errors,source:findBadgeArt(rom),project:()=>project,flush:()=>queue,copy:()=>copy?findBadgeArt(copy):null,async compile(){const result=await buildRom({...project,maps:[]},reader,{sourceId:hash,renderMap(){throw Error('Unexpected map render');}});return {art:findBadgeArt(result.bytes),reports:result.dataReports,integrity:result.romIntegrity.unchangedOutsideDeclaredWrites};},validate:()=>validateProject(project,[])};
window.ready=true;
</script></body></html>`;
const server=http.createServer((req,res)=>{const name=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';if(name==='index.html'){res.setHeader('Content-Type','text/html');return res.end(html);}if(name==='__rom'){res.setHeader('Content-Type','application/octet-stream');return res.end(raw);}const p=path.resolve(root,decodeURIComponent(name));if(!p.startsWith(root+path.sep)||!fs.existsSync(p)||!fs.statSync(p).isFile())return res.writeHead(404).end();res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png'})[path.extname(p)]||'application/octet-stream');res.end(fs.readFileSync(p));});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({executablePath:process.env.MAP_STUDIO_CHROMIUM,headless:true,args:['--no-sandbox','--disable-dev-shm-usage',...(process.env.PB_SERVERLESS?['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--single-process']:[])]});
try{
 const page=await studioQAPage(browser,{viewport:{width:412,height:915},isMobile:true,hasTouch:true,deviceScaleFactor:1}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>window.ready,{},{timeout:30000});
 if(await page.locator('#cardBadges').count())await page.locator('#cardBadges').click();await page.locator('[data-badge="0"]').click();
 const before=await page.evaluate(()=>QA.source.frames[0]);
 const index=before.findIndex((v,i)=>i>=80&&i<176&&i%16>=5&&i%16<=10&&v!==15);await page.locator('[data-badge-colour="15"]').click();
 const canvas=page.locator('#badgeCanvas');await canvas.scrollIntoViewIfNeeded();const b=await canvas.boundingBox();
 await canvas.tap({position:{x:(index%16+.5)*b.width/16,y:((index>>4)+.5)*b.height/16}});
 await page.locator('#badgeUndo').click();await page.locator('#badgeRedo').click();
 await page.locator('#badgeColour').fill('#00ff00');await page.locator('#badgeColour').dispatchEvent('change');
 await page.locator('#badgeMatch').click();
 await page.evaluate(()=>QA.flush());await page.evaluate(()=>QA.validate());
 const saved=await page.evaluate(()=>Object.values(QA.project().romEdits)[0].trainerCard.badges);assert.equal(saved.frames[0][index],15);assert.equal(saved.colours[15],'#00ff00');assert.equal(saved.recesses[0].length,256);
 if(process.env.PB_BADGE_SCREENSHOT)await page.screenshot({path:process.env.PB_BADGE_SCREENSHOT,fullPage:true});
 await page.reload();await page.waitForFunction(()=>window.ready,{},{timeout:30000});if(await page.locator('#cardBadges').count())await page.locator('#cardBadges').click();
 assert.deepEqual(await page.evaluate(()=>Object.values(QA.project().romEdits)[0].trainerCard.badges),saved);
 await page.locator('#badgeSaveROM').click();await page.waitForFunction(()=>QA.copy()!==null);
 const copy=await page.evaluate(()=>QA.copy());assert.equal(copy.frames[0][index],15);assert.equal(copy.colours[15],'#00ff00');assert.deepEqual(copy.recesses[0],saved.recesses[0]);
 const result=await page.evaluate(()=>QA.compile());assert.equal(result.integrity,true);assert.equal(result.art.frames[0][index],15);assert.equal(result.art.colours[15],'#00ff00');
 assert.ok(result.reports.some(t=>t.includes('badge recesses')));assert.deepEqual(result.art.recesses[0],saved.recesses[0]);
 await page.locator('#badgeResetAll').click();assert.equal(await page.evaluate(()=>Object.values(QA.project().romEdits)[0]?.trainerCard),undefined);
 assert.deepEqual(await page.evaluate(()=>QA.errors),[]);assert.deepEqual(errors,[]);console.log('PASS actual 412px Trainer Card badge editor, touch draw, colour, undo/redo, IndexedDB cold reopen, ROM copy, complete ROM export/re-import and reset.');
}finally{await browser.close();server.close();}
