import fs from 'node:fs';import path from 'node:path';import http from 'node:http';import assert from 'node:assert/strict';import {createRequire} from 'node:module';
const runtime=process.env.MAP_STUDIO_QA_RUNTIME||'/opt/codex/runtimes/codex-primary-runtime/dependencies/node';
const {chromium}=createRequire(path.resolve(runtime,'package.json'))('playwright'),root=path.resolve('dist');
const html=`<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/style.css"></head><body><dialog id="dialog"><header>Pokémon cries</header><div id="dialogBody"></div><footer><button id="save" type="button">Save cry edits</button></footer></dialog><script type="module">
import {cryWorkshop} from '/cry-ui.js';import {writeWave} from '/pcm-sample.js';import {newProject,validateProject} from '/model.js';
const id='a'.repeat(64),bytes=new Uint8Array(0x75000),v=new DataView(bytes.buffer),normal=0x73000,rev=normal+12,sample=0x74000;
v.setUint32(0x72114,0x08000000+normal,true);v.setUint32(0x72104,0x08000000+rev,true);
for(const [at,tone] of [[normal,0],[rev,0x10]]){v.setUint32(at,60*256+tone,true);v.setUint32(at+4,0x08000000+sample,true);v.setUint32(at+8,0x00ff00ff,true);}
const pcm=Uint8Array.from({length:4000},(_,i)=>Math.round(95*Math.sin(i*.23))&255);bytes.set(writeWave({rate:10512,pcm}),sample);
const reader={bytes},p=newProject('Cry effects fixture'),errors=[],saved=[];let submit;const nodes=[];
const create=AudioContext.prototype.createBufferSource;
AudioContext.prototype.createBufferSource=function(){const n=create.call(this);const start=n.start.bind(n),stop=n.stop.bind(n);n.addEventListener('ended',()=>nodes.push({ended:true}));n.start=(...a)=>{nodes.push({loop:n.loop,rate:n.buffer.sampleRate,frames:n.buffer.length,running:n.context.state==='running',peak:n.buffer.getChannelData(0).reduce((m,v)=>Math.max(m,Math.abs(v)),0)});return start(...a);};n.stop=(...a)=>{nodes.push({stop:true});return stop(...a);};return n;};
const api={project:()=>p,session:()=>({id,reader}),esc:s=>String(s),modal(t,h,f){document.querySelector('#dialogBody').innerHTML=h;submit=f;},change:f=>f(),toast(){},error:e=>errors.push(e.message),save:async(blob,name)=>{saved.push({name,bytes:Array.from(new Uint8Array(await blob.arrayBuffer()))});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();}};
const editor=cryWorkshop(api);document.querySelector('#dialog').showModal();document.querySelector('#save').onclick=()=>submit();editor.open();
globalThis.QA={p,id,pcm:Array.from(pcm),errors,saved,nodes,validate:()=>validateProject(p,[]),editor};window.ready=true;
</script></body></html>`;
const server=http.createServer((req,res)=>{const f=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';if(f==='index.html'){res.setHeader('Content-Type','text/html');return res.end(html);}const p=path.resolve(root,f);if(!p.startsWith(root+path.sep)||!fs.existsSync(p)||!fs.statSync(p).isFile())return res.writeHead(404).end();res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png'})[path.extname(p)]||'application/octet-stream');fs.createReadStream(p).pipe(res);});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({executablePath:process.env.MAP_STUDIO_CHROMIUM||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--mute-audio']});
try{
 const context=await browser.newContext({viewport:{width:412,height:915},hasTouch:true,isMobile:true,deviceScaleFactor:1,acceptDownloads:true});
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>window.ready);
 const get=id=>page.locator('#'+id),set=async(id,value)=>get(id).evaluate((e,v)=>{e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));},value);
 await context.setOffline(true);await get('cryDeep').click();await get('cryFxWave').waitFor();
 assert.equal(await get('cryFxApply').isEnabled(),true);const markerFits=()=>get('cryFxPad').evaluate(p=>{const r=p.getBoundingClientRect(),d=p.querySelector('i').getBoundingClientRect();return d.left>=r.left&&d.right<=r.right&&d.top>=r.top&&d.bottom<=r.bottom;});assert(await markerFits());await set('cryFx-vibratoRate',20);await set('cryFx-vibratoDepth',6);await page.waitForTimeout(120);assert(await markerFits());await get('cryFxReset').click();assert(await markerFits());assert.equal(await get('cryFxStatus').innerText(),'0.381 s · 10512 Hz · 4,000 bytes');
 const original=await page.evaluate(()=>JSON.stringify(QA.p.cryEdits??{}));
 await set('cryFx-pitch',-3);await page.waitForFunction(()=>document.querySelector('#cryFxStatus').textContent.includes('4,757'));
 await get('cryFxUndo').click();assert.equal(await get('cryFx-pitch').inputValue(),'0');
 await get('cryFxIndependent').check();await set('cryFx-pitch',7);await page.waitForTimeout(120);assert.equal(await get('cryFxStatus').innerText(),'0.381 s · 10512 Hz · 4,000 bytes');await get('cryFxReset').click();assert.equal(await get('cryFxIndependent').isChecked(),false);
 await get('cryFxLive').click();await page.waitForFunction(()=>QA.nodes.some(n=>n.loop&&n.running&&n.peak>0));
 await get('cryFxPad').scrollIntoViewIfNeeded();const rect=await get('cryFxPad').boundingBox(),cdp=await context.newCDPSession(page);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:rect.x+rect.width*.2,y:rect.y+rect.height*.8}]});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:rect.x+rect.width*.8,y:rect.y+rect.height*.25}]});
 await page.waitForFunction(()=>QA.nodes.filter(n=>n.loop).length>=2);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 assert(+await get('cryFx-vibratoDepth').inputValue()>2);assert(+await get('cryFx-vibratoRate').inputValue()>10);
 await get('cryFxStop').click();assert.equal(await get('cryFxLive').getAttribute('aria-pressed'),'false');await page.waitForFunction(()=>QA.nodes.filter(n=>n.ended).length===QA.nodes.filter(n=>n.frames).length);
 assert.equal(await page.evaluate(()=>JSON.stringify(QA.p.cryEdits??{})),original);
 const screen=process.env.MAP_STUDIO_SCREENSHOTS;if(screen){fs.mkdirSync(screen,{recursive:true});await get('cryFxPad').scrollIntoViewIfNeeded();await page.screenshot({path:path.join(screen,'cry-effects-mobile.png')});}
 // Preset and WAV downloads remain offline; import the exact parameter preset.
 let download=page.waitForEvent('download');await get('cryFxPreset').click();await download;
 const preset=await page.evaluate(()=>QA.saved.at(-1));assert(preset.name.endsWith('.json'));const params=JSON.parse(Buffer.from(preset.bytes).toString()).effects;
 await get('cryFxReset').click();assert.equal(await get('cryFx-vibratoDepth').inputValue(),'0');
 await get('cryFxFile').setInputFiles({name:'cry.json',mimeType:'application/json',buffer:Buffer.from(preset.bytes)});await page.waitForFunction(n=>+document.querySelector('#cryFx-vibratoDepth').value===n,params.vibratoDepth);
 download=page.waitForEvent('download');await get('cryFxExport').click();await download;
 assert(await page.evaluate(()=>QA.saved.at(-1).name.endsWith('.wav')));
 const expected=await page.evaluate(async params=>{const {renderCry}=await import('/cry-workshop-dsp.js');return [...renderCry({rate:10512,pcm:Uint8Array.from(QA.pcm)},params).pcm];},params);
 await page.setViewportSize({width:915,height:412});assert(await get('cryFxWave').evaluate(e=>e.getBoundingClientRect().width<=innerWidth));
 if(screen){await get('cryFxPad').scrollIntoViewIfNeeded();await page.screenshot({path:path.join(screen,'cry-effects-landscape.png')});}
 await get('cryFxLive').click();await page.waitForFunction(()=>QA.nodes.filter(n=>n.frames).length>QA.nodes.filter(n=>n.ended).length);await get('cryFxApply').click();assert.equal(await get('cryFxHost').isHidden(),true);const count=await page.evaluate(()=>QA.nodes.filter(n=>n.frames).length);await page.waitForTimeout(200);assert.equal(await page.evaluate(()=>QA.nodes.filter(n=>n.frames).length),count);assert(await page.evaluate(count=>QA.nodes.filter(n=>n.stop).length>=count,count));assert.equal(await page.evaluate(()=>JSON.stringify(QA.p.cryEdits??{})),original);
 await get('save').click();assert.deepEqual(await page.evaluate(()=>QA.p.cryEdits[QA.id][0].pcm),expected);assert.deepEqual(await page.evaluate(()=>QA.errors),[]);assert.deepEqual(errors,[]);
 await page.evaluate(()=>QA.validate());await get('cryUndo').click();await get('save').click();assert.deepEqual(await page.evaluate(()=>QA.p.cryEdits[QA.id]),{});
 await get('cryDeep').click();await get('cryFxLive').click();await page.waitForFunction(count=>QA.nodes.filter(n=>n.frames).length>count,count);const finalCount=await page.evaluate(()=>QA.nodes.filter(n=>n.frames).length);await page.evaluate(()=>document.querySelector('#dialogBody').replaceChildren());await page.waitForTimeout(100);await page.evaluate(()=>QA.editor.stop());assert.equal(await page.evaluate(()=>QA.nodes.filter(n=>n.frames).length),finalCount);assert(await page.evaluate(finalCount=>QA.nodes.filter(n=>n.stop).length>=finalCount,finalCount));assert.deepEqual(errors,[]);
 console.log('PASS actual offline mobile cry editing: linked and independent pitch/tempo, undo, real live WebAudio loop and touch pad shutdown, preset/WAV download and import, landscape, native sample save and undo.');
}finally{await browser.close();server.close();}
