import {studioQAContext} from './qa-browser-fixture.mjs';
// Actual phone-width Sprite workshop and native export. Serve only a private
// exact stock Emerald or FireRed fixture on loopback and never write the compiled ROM.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const runtime=process.env.MAP_STUDIO_QA_RUNTIME;
const fire=process.argv.includes('--firered');
const rom=fire?process.env.PBS_STOCK_FIRERED_ROM:process.env.PBS_STOCK_EMERALD_ROM;
const game=fire?'FireRed':'Emerald';
const command=fire?0x1cd995:0x2cfd5a;
if(!runtime||!rom)throw Error('Set MAP_STUDIO_QA_RUNTIME and PBS_STOCK_EMERALD_ROM (or PBS_STOCK_FIRERED_ROM with --firered).');
const {chromium}=createRequire(path.resolve(runtime,'playwright/package.json'))('playwright');
const root=path.resolve('dist'),bytes=fs.readFileSync(rom);
const hook=`
globalThis.__impactTest={
 async open(){const source=new Uint8Array(await (await fetch('/__rom')).arrayBuffer());
 const reader=await new GbaMaps(source).discover();romSession={reader,id:'private-impact-test'};
 await spriteTools.open();},
 reopen(){return spriteTools.open();},
 edits(){return structuredClone(project.romEdits??{});},
 async writes(){const source=romSession.reader.bytes,out=await buildRom(project,romSession.reader,
 {sourceId:romSession.id,renderMap:renderForRom,wallStyles:[],allowUnboundMaps:true});
 const writes=[];for(let i=0;i<out.bytes.length;i++)if(out.bytes[i]!==source[i])writes.push([i,out.bytes[i]]);return writes;}
};`;
const types={'.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.png':'image/png','.wasm':'application/wasm'};
const server=http.createServer((req,res)=>{
 const name=new URL(req.url,'http://localhost').pathname;
 if(name==='/__rom'){res.end(bytes);return;}
 if(name==='/assets/private-sprite-library.json'){res.setHeader('Content-Type','application/json');res.end('null');return;}
 const file=path.resolve(root,name.substring(1)||'index.html');
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
 res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');
 const data=fs.readFileSync(file);res.end(name==='/app.js'?data.toString()+hook:data);
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;
try{
 browser=await chromium.launch({headless:true,executablePath:process.env.PBS_PREVIEW_CHROMIUM,args:['--no-sandbox','--disable-dev-shm-usage']});
 const ctx=await studioQAContext(browser,{viewport:{width:412,height:915},isMobile:true,hasTouch:true,serviceWorkers:'block'});
 const page=await ctx.newPage(),errors=[];
 page.on('pageerror',e=>{errors.push(e.message);console.log('BROWSER ERROR',e.message);});page.on('console',m=>{if(m.type()==='error')console.log('BROWSER CONSOLE',m.text());});
 await page.goto('http://127.0.0.1:'+server.address().port);
 await page.locator('#home').waitFor();
 await page.locator('#closeDialog').click();
 await page.evaluate(()=>__impactTest.open());
 const open=async()=>{
  const tool=page.getByRole('button',{name:'Move animation timing',exact:true});
  if(!await tool.isVisible())await page.getByRole('button',{name:/^Choose sprite:/}).click();
  await tool.click();
 };
 const before=await page.evaluate(()=>__impactTest.edits());
 await open();
 const steps=page.getByLabel('Impact steps',{exact:true}),spacing=page.getByLabel('Frames between shifts',{exact:true}),
    strength=page.getByLabel('Shake (pixels)',{exact:true}),timeline=page.locator('#impactStudioTimeline li');
 assert.equal(await page.locator('#moveAnimationPreview').getAttribute('data-game'),game);
 assert.equal(await timeline.count(),6);
 const play=page.getByRole('button',{name:'Preview animation',exact:true});
 const status=page.locator('#moveAnimationPreview [role="status"]');
 await page.evaluate(()=>{
  const c=document.querySelector('#moveAnimationPreview canvas'),ctx=c.getContext('2d');
  const draw=ctx.putImageData.bind(ctx);
  ctx.putImageData=(frame,...args)=>{
   let h=2166136261;
   for(let y=32;y<99;y++)for(let x=120;x<222;x++)for(let k=0;k<3;k++)
    h=Math.imul(h^frame.data[(y*frame.width+x)*4+k],16777619);
   globalThis.__impactFrames.add(h>>>0);
   return draw(frame,...args);
  };
 });
 async function run(){
  await page.evaluate(()=>globalThis.__impactFrames=new Set());
  await play.click();
  await page.waitForFunction(()=>{
   const play=document.querySelector('[data-preview-play]');
   return !play.disabled&&document.querySelector('#moveAnimationPreview [role="status"]').textContent.trim()!=='';
  },{},{timeout:180_000});
  assert.match(await status.textContent(),/Preview finished/);
  return await page.evaluate(()=>[...__impactFrames]);
 }
 const stock=await run();
 await steps.selectOption('12');await spacing.selectOption('5');await strength.selectOption('7');
 assert.equal(await timeline.count(),12);
 assert.match(await page.locator('#impactStudioSummary').textContent(),/12 shifts, 5 frames/);
 const edited=await run();
 assert.ok(edited.filter(x=>!stock.includes(x)).length>=2,'Edited impact must render different native target positions.');
 assert.deepEqual(await page.evaluate(()=>__impactTest.edits()),before);
 assert.ok(await page.locator('#scratchImpactStudio').evaluate(x=>x.scrollWidth<=x.clientWidth+2));
 const box=await page.locator('#moveAnimationPreview canvas').boundingBox();
 assert.ok(box&&box.x>=0&&box.x+box.width<=412,'Native preview fits phone width.');
 await page.getByRole('button',{name:'Save impact timing',exact:true}).click();
 const dialog=page.locator('#scratchImpactStudio');await dialog.waitFor({state:'hidden'});
 assert.deepEqual(await page.evaluate(()=>__impactTest.writes()),[[command+9,7],[command+13,12],[command+15,4]]);
 await page.evaluate(()=>__impactTest.reopen());
 await open();
 assert.equal(await steps.inputValue(),'12');
 assert.equal(await spacing.inputValue(),'5');
 assert.equal(await strength.inputValue(),'7');
 await page.getByRole('button',{name:'Set stock timing',exact:true}).click();
 assert.equal(await timeline.count(),6);
 await page.getByRole('button',{name:'Save impact timing',exact:true}).click();
 await dialog.waitFor({state:'hidden'});
 assert.deepEqual(await page.evaluate(()=>__impactTest.writes()),[]);
 assert.deepEqual(errors,[]);
 console.log('PASS native impact studio: Sprite workshop, unsaved animation, exact three-byte export, re-open, byte-identical reset.');
}finally{
 await browser?.close();
 await new Promise(resolve=>server.close(resolve));
}
