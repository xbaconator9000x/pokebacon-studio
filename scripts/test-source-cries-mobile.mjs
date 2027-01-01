import {studioQAPage} from './qa-browser-fixture.mjs';
// Actual mobile UI with reviewed stock Evolution source components and a
// minimal source-project envelope. No ROM or gameplay claim.
import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import http from 'node:http';import {createRequire} from 'node:module';import {createHash} from 'node:crypto';
import {readSourceZip} from '../dist/source-archive.js';import {renderCry} from '../dist/cry-workshop-dsp.js';import {readWAV,writeWAV} from '../dist/pcm-sample.js';import {fixture,P,Q,edited} from '../tests/fixtures/source-cries.mjs';
const imported={rate:10512,pcm:Uint8Array.from({length:6579},(_,i)=>edited.pcm[i%edited.pcm.length])};const recipe={independentTempo:true,pitch:3,reverse:true,gain:70},processed=renderCry(imported,recipe);
const files=new Map([...fixture()].map(([k,v])=>[k,Buffer.from(v)]));
const runtime=process.env.MAP_STUDIO_QA_RUNTIME;if(!runtime)throw Error('Set MAP_STUDIO_QA_RUNTIME');const{chromium}=createRequire(path.resolve(runtime,'package.json'))('playwright'),root=path.resolve('dist');
const server=http.createServer((req,res)=>{const name=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';if(name==='fixture.json'){res.setHeader('Content-Type','application/json');return res.end(JSON.stringify([...files].map(([k,v])=>[k,v.toString('base64')])));}if(name==='assets/private-sprite-library.json'){res.setHeader('Content-Type','application/json');return res.end('null');}const f=path.resolve(root,name);if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);return res.end();}res.setHeader('Content-Type',({'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.png':'image/png','.wasm':'application/wasm'})[path.extname(f)]||'application/octet-stream');const raw=fs.readFileSync(f);res.end(name==='app.js'?raw.toString()+'\nglobalThis.__safariQA={source:()=>sourceTools,project:()=>project,persist,undo,redo};':raw);});
let browser;try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));browser=await chromium.launch({executablePath:process.env.MAP_STUDIO_CHROMIUM||'/usr/bin/chromium',headless:true,args:[...(process.env.MAP_STUDIO_SINGLE_PROCESS==='1'?['--single-process']:[]),'--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--mute-audio']});const page=await studioQAPage(browser,{viewport:{width:412,height:915},deviceScaleFactor:1,isMobile:true,hasTouch:true,acceptDownloads:true,serviceWorkers:'block'}),errors=[];page.on('pageerror',e=>{errors.push(e.message);console.log('PAGE ERROR',e.message)});page.on('console',msg=>{if(msg.type()==='error')console.log('BROWSER ERROR',msg.text())});page.on('requestfailed',req=>console.log('REQUEST FAILED',req.url(),req.failure()?.errorText));const ready=()=>page.waitForFunction(()=>globalThis.__safariQA&&document.querySelector('#loading')?.hidden,{},{timeout:60000});
 await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'commit',timeout:60000});try{await ready();}catch(e){console.log('APP BODY', (await page.locator('body').innerText()).slice(0,1600),'LOADING',await page.locator('#loading').innerText());throw e;}await page.locator('#closeDialog').click();await page.evaluate(async()=>{const entries=await(await fetch('/fixture.json')).json();await __safariQA.source().attach(new Map(entries.map(([p,b])=>[p,Uint8Array.from(atob(b),c=>c.charCodeAt(0))])),'Reviewed cry fixture');await __safariQA.source().open('features');});
 await page.locator('#sourceToolsToggle').click();await page.locator('#sourceToolsSearch').fill('cry');await page.locator('[data-source-tool="cries"]').click();

 await page.locator('#sourceCryFind').fill('Pikachu');assert.match(await page.locator('#sourceCryAliasList').innerText(),/Pikachu Starter/);
 await page.locator('#sourceCryFile').setInputFiles({name:'replacement.wav',mimeType:'audio/wav',buffer:Buffer.from(writeWAV(imported))});
 await page.waitForFunction(()=>document.querySelector('#sourceCryStatus').textContent.includes('Imported preview: not queued'));
 assert.equal(await page.locator('#sourceCryEnd').inputValue(),'0.626');
 await page.locator('#sourceCryApply').click();assert.match(await page.locator('#sourceCryStatus').innerText(),/Edited preview: not queued/);
 assert.equal(await page.locator('#sourceCryEnd').inputValue(),'0.626');
 // Neutral deep effects are a true no-op on the already converted PCM.
 await page.locator('#sourceCryDeep').click();await page.locator('#cryFxApply').click();
 assert.match(await page.locator('#sourceCryStatus').innerText(),/Effects preview: not queued/);
 assert.equal(await page.locator('#sourceCryEnd').inputValue(),'0.626');
 await page.locator('#sourceCryQueue').click();assert.match(await page.locator('#sourceCryError').innerText(),/Confirm/);
 await page.locator('#sourceCryConfirm').check();await page.locator('#sourceCryQueue').click();
 assert.match(await page.locator('#sourceCryStatus').innerText(),/queued/);
 assert.deepEqual(await page.evaluate(()=>__safariQA.project().sourceEngine.cryEdits[0].pcm),[...imported.pcm]);
 // Source editor uses the same real browser AudioContext and disposal path.
 await page.evaluate(()=>{globalThis.sourceCryVoices=[];const create=AudioContext.prototype.createBufferSource;AudioContext.prototype.createBufferSource=function(){const node=create.call(this),start=node.start.bind(node),stop=node.stop.bind(node);node.start=(...a)=>{sourceCryVoices.push('start');return start(...a);};node.stop=(...a)=>{sourceCryVoices.push('stop');return stop(...a);};return node;};});
 await page.locator('#sourceCryDeep').click();await page.locator('#cryFxLive').click();await page.waitForFunction(()=>sourceCryVoices.includes('start'));
 await page.locator('#cryFxClose').click();assert(await page.evaluate(()=>sourceCryVoices.includes('stop')));
 assert.deepEqual(await page.evaluate(()=>__safariQA.project().sourceEngine.cryEdits[0].pcm),[...imported.pcm]);
 // The same effects panel edits the queued sample only as a local preview.
 const applyEffects=async()=>{
  await page.locator('#sourceCryDeep').click();await page.locator('#cryFxIndependent').check();
  await page.locator('#cryFx-pitch').evaluate(e=>{e.value=3;e.dispatchEvent(new Event('input',{bubbles:true}));});
  await page.locator('#cryFxReverse').check();
  await page.locator('details').filter({has:page.locator('#cryFx-gain')}).locator('summary').click();
  await page.locator('#cryFx-gain').evaluate(e=>{e.value=70;e.dispatchEvent(new Event('input',{bubbles:true}));});
  const dir=process.env.MAP_STUDIO_SCREENSHOTS;if(dir){fs.mkdirSync(dir,{recursive:true});await page.locator('#cryFxPad').scrollIntoViewIfNeeded();await page.screenshot({path:path.join(dir,'source-cry-effects-mobile.png')});}
  await page.locator('#cryFxApply').click();
 };
 await applyEffects();
 assert.match(await page.locator('#sourceCryStatus').innerText(),/Effects preview: not queued \(previous replacement still queued\)/);
 assert.deepEqual(await page.evaluate(()=>__safariQA.project().sourceEngine.cryEdits[0].pcm),[...imported.pcm]);
 await page.locator('#sourceCryUndo').click();
 assert.match(await page.locator('#sourceCryStatus').innerText(),/Replacement queued/);
 await applyEffects();await page.locator('#sourceCryQueue').click();assert.match(await page.locator('#sourceCryError').innerText(),/Confirm/);
 await page.locator('#sourceCryConfirm').check();await page.locator('#sourceCryQueue').click();
 assert.deepEqual(await page.evaluate(()=>__safariQA.project().sourceEngine.cryEdits[0].pcm),[...processed.pcm]);
 for(const size of [{width:915,height:412},{width:412,height:915}])await page.setViewportSize(size);
 await page.evaluate(()=>__safariQA.persist());await page.reload({waitUntil:'commit'});await ready();if(await page.locator('#closeDialog').isVisible())await page.locator('#closeDialog').click();await page.evaluate(()=>__safariQA.source().open('cries'));await page.locator('#sourceCryFind').fill('Pikachu');assert.match(await page.locator('#sourceCryStatus').innerText(),/queued/);
 await page.evaluate(()=>__safariQA.source().open('build'));const dl=page.waitForEvent('download');await page.locator('#sourceExport').click();const result=await readSourceZip(new Uint8Array(fs.readFileSync(await(await dl).path())));assert.deepEqual([...files].filter(([k,v])=>!v.equals(Buffer.from(result.get(k)))).map(([k])=>k),[P]);
 assert.deepEqual(readWAV(result.get(P)).pcm,processed.pcm);assert.deepEqual(result.get(Q),new Uint8Array(files.get(Q)));
 await page.evaluate(async entries=>{await __safariQA.source().attach(new Map(entries.map(([p,b])=>[p,Uint8Array.from(atob(b),c=>c.charCodeAt(0))])),'Reimported cry source',{confirmReplace:()=>true});await __safariQA.source().open('cries');},[...result].map(([p,b])=>[p,Buffer.from(b).toString('base64')]));await page.locator('#sourceCryFind').fill('Pikachu');assert.match(await page.locator('#sourceCryStatus').innerText(),/Original source unchanged/);
 assert.deepEqual(errors,[]);console.log('PASS actual mobile source cry: paired species alias confirmation, neutral effect PCM exact, independent tempo/pitch + reverse + gain, preview undo, queue, rotation, cold reopen and exact ZIP export/reimport.');
}finally{await browser?.close();server.close();}
