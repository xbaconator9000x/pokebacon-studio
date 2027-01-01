import {studioQAContext} from './qa-browser-fixture.mjs';
// Optional 412px browser check with a private stock ROM. The ROM is served to
// this isolated loopback test only. No game inputs or screenshots are published.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const runtime=process.env.MAP_STUDIO_QA_RUNTIME;
const leaf=process.argv.includes('--leafgreen'),ruby=process.argv.includes('--ruby'),sapphire=process.argv.includes('--sapphire');
const game=sapphire?'Sapphire':ruby?'Ruby':leaf?'LeafGreen':process.env.PBS_STOCK_FIRERED_ROM?'FireRed':'Emerald';
const rom=sapphire?process.env.PBS_STOCK_SAPPHIRE_ROM:ruby?process.env.PBS_STOCK_RUBY_ROM:leaf?process.env.PBS_STOCK_LEAFGREEN_ROM:process.env.PBS_STOCK_FIRERED_ROM||process.env.PBS_STOCK_EMERALD_ROM;
if(!runtime||!rom)throw Error('Set MAP_STUDIO_QA_RUNTIME and PBS_STOCK_EMERALD_ROM or PBS_STOCK_FIRERED_ROM (or PBS_STOCK_LEAFGREEN_ROM with --leafgreen, or PBS_STOCK_RUBY_ROM with --ruby, or PBS_STOCK_SAPPHIRE_ROM with --sapphire).');
const {chromium}=createRequire(path.resolve(runtime,'playwright/package.json'))('playwright');
const root=path.resolve('dist'),bytes=fs.readFileSync(rom);
const hook=`
globalThis.__movePreviewTest={
 async open(){const bytes=new Uint8Array(await (await fetch('/__rom')).arrayBuffer());
 const reader=await new GbaMaps(bytes).discover();romSession={reader,id:'private-preview-test'};
 await gameTools.open('moves');},
 showMoves(){return gameTools.open('moves');},
 edits(){return structuredClone(project.romEdits??{});},
 async differences(){
  const source=romSession.reader.bytes;
  const {bytes}=await buildRom(project,romSession.reader,{sourceId:romSession.id,renderMap:renderForRom,
   rasterTimeline:renderNativeOpening,wallStyles:world.walls(),allowUnboundMaps:true});
  if(bytes.length!==source.length)throw Error('Unexpected export size');
  const offsets=[];for(let i=0;i<bytes.length;i++)if(bytes[i]!==source[i]){offsets.push([i,bytes[i]]);if(offsets.length>8)break;}
  return offsets;
 }
};`;
const server=http.createServer((req,res)=>{
 const name=new URL(req.url,'http://localhost').pathname;
 if(name==='/__rom'){res.end(bytes);return;}
 if(name==='/assets/private-sprite-library.json'){res.setHeader('Content-Type','application/json');res.end('null');return;}
 const file=path.resolve(root,name.substring(1)||'index.html');
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
 res.setHeader('Content-Type',({'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.png':'image/png','.wasm':'application/wasm'})[path.extname(file)]||'application/octet-stream');
 const data=fs.readFileSync(file);res.end(name==='/app.js'?data.toString()+hook:data);
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;
try{
 browser=await chromium.launch({headless:true,executablePath:process.env.PBS_PREVIEW_CHROMIUM,args:['--no-sandbox','--disable-dev-shm-usage']});
 const ctx=await studioQAContext(browser,{viewport:{width:412,height:915},isMobile:true,hasTouch:true,serviceWorkers:'block'}),page=await ctx.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:'+server.address().port);
 await page.locator('#home').waitFor();
 await page.locator('#closeDialog').click();
 await page.evaluate(()=>__movePreviewTest.open());
 const edit=async (name,id)=>{await page.locator('#gameSearch').fill(name);await page.locator('[data-game-record="'+id+'"]').click();};
 await edit('scratch',10);
 const before=await page.evaluate(()=>__movePreviewTest.edits());
 const picker=page.locator('#moveAnimation'),play=page.getByRole('button',{name:'Preview animation',exact:true}),stop=page.locator('[data-preview-stop]'),
  status=page.locator('#moveAnimationPreview [role="status"]'),canvas=page.locator('#moveAnimationPreview canvas');
 assert.equal(await page.locator('#moveAnimationPreview').getAttribute('data-game'),game);
 assert.equal(await picker.inputValue(),'');
 assert.equal(await canvas.isVisible(),false);
 await play.click();await stop.click();
 assert.equal(await canvas.isVisible(),false);
 assert.match(await status.textContent(),/stopped/i);
 async function run(donor){
  await picker.selectOption(donor);
  await page.evaluate(()=>{globalThis.__frames=new Set();function capture(){const c=document.querySelector('#moveAnimationPreview canvas');if(c&&!c.hidden){const v=c.getContext('2d').getImageData(0,0,240,108).data;
    let h=2166136261;for(let i=0;i<v.length;i+=16)h=Math.imul(h^v[i],16777619);__frames.add(h>>>0);}
    if(document.querySelector('[data-preview-play]')?.disabled)requestAnimationFrame(capture);}
    requestAnimationFrame(()=>requestAnimationFrame(capture));document.querySelector('[data-preview-play]').click();});
  await page.waitForFunction(()=>/Preview finished/.test(document.querySelector('#moveAnimationPreview [role="status"]')?.textContent),{},{timeout:120_000});
  const frames=await page.evaluate(()=>[...__frames]);
  assert.ok(frames.length>5,'The native battle area must visibly animate.');
  assert.ok(await canvas.isVisible());
  const box=await canvas.boundingBox();assert.ok(box.x>=0&&box.x+box.width<=412,'Canvas fits phone width.');
  return frames;
 }
 const scratch=await run('');
 const thunder=await run('85');
 assert.ok(thunder.filter(h=>!scratch.includes(h)).length>=4,'A donor must render a different native sequence.');
 assert.deepEqual(await page.evaluate(()=>__movePreviewTest.edits()),before);
 if(leaf||ruby||sapphire){
  assert.deepEqual(await picker.locator('option').allTextContents(),['Default (Scratch)','Thunderbolt']);
  assert.equal(await page.locator('#moveAnimationSteps').count(),0);
  const save=()=>page.getByRole('button',{name:'Save move',exact:true}).click();
  await save();
  await page.locator('#moveAnimation').waitFor({state:'hidden'});
  const at=sapphire?0x1c70f8:ruby?0x1c7168:0x1c68d0;
  const expected=Array.from({length:4},(_,i)=>[at+40+i,bytes[at+85*4+i]]).filter(([offset,value])=>bytes[offset]!==value);
  assert.deepEqual(await page.evaluate(()=>__movePreviewTest.differences()),expected);
  await page.evaluate(()=>__movePreviewTest.showMoves());
  await edit('scratch',10);assert.equal(await picker.inputValue(),'85');
  await picker.selectOption('');await save();
  await page.locator('#moveAnimation').waitFor({state:'hidden'});
  assert.deepEqual(await page.evaluate(()=>__movePreviewTest.differences()),[]);
  await page.evaluate(()=>__movePreviewTest.showMoves());
  await edit('tackle',33);assert.equal(await play.count(),0);
 }else{
  const ember=await run('52'),water=await run('55');
  assert.ok(ember.filter(h=>!scratch.includes(h)).length>=4);
  assert.ok(water.filter(h=>!ember.includes(h)).length>=4);
  assert.deepEqual(await page.evaluate(()=>__movePreviewTest.edits()),before);
  await page.locator('#cancelDialog').click();await edit('tackle',33);
  await run('');
  assert.deepEqual(await page.evaluate(()=>__movePreviewTest.edits()),before);
 }
 assert.deepEqual(errors,[]);
 console.log(leaf||ruby||sapphire?`PASS ${game} mobile editor: Scratch and Thunderbolt preview, Stop, no preview writes, exact export, reopen and byte-identical reset.`:'PASS mobile editor: native Scratch, Tackle, Thunderbolt, Ember and Water Gun, Stop, unsaved selection and no project writes.');
}finally{
 await browser?.close();
 await new Promise(resolve=>server.close(resolve));
}
