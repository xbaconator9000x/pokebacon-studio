// Actual phone-width Sprite workshop and native export. Serve only a private
// exact stock Emerald fixture on loopback and never write the compiled ROM.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const runtime=process.env.MAP_STUDIO_QA_RUNTIME;
const rom=process.env.PBS_STOCK_EMERALD_ROM;
if(!runtime||!rom)throw Error('Set MAP_STUDIO_QA_RUNTIME and PBS_STOCK_EMERALD_ROM.');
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
 const ctx=await browser.newContext({viewport:{width:412,height:915},isMobile:true,hasTouch:true,serviceWorkers:'block'});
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
 assert.equal(await timeline.count(),6);
 await steps.selectOption('12');await spacing.selectOption('5');await strength.selectOption('7');
 assert.equal(await timeline.count(),12);
 assert.match(await page.locator('#impactStudioSummary').textContent(),/12 shifts, 5 frames/);
 await page.evaluate(()=>{globalThis.__impactFrames=new Set();
  function capture(){const c=document.querySelector('#moveAnimationPreview canvas');if(!c.hidden){
   const v=c.getContext('2d').getImageData(140,32,72,72).data;
   let h=2166136261;for(let i=0;i<v.length;i+=8)h=Math.imul(h^v[i],16777619);__impactFrames.add(h>>>0);}
   if(document.querySelector('[data-preview-play]')?.disabled)requestAnimationFrame(capture);}
  document.querySelector('[data-preview-play]').click();requestAnimationFrame(capture);});
 await page.waitForFunction(()=>/Preview finished/.test(document.querySelector('#moveAnimationPreview [role="status"]')?.textContent),{},{timeout:120_000});
 assert.ok(await page.evaluate(()=>__impactFrames.size>=4),'Changed native impact is animated');
 assert.deepEqual(await page.evaluate(()=>__impactTest.edits()),before);
 assert.ok(await page.locator('#scratchImpactStudio').evaluate(x=>x.scrollWidth<=x.clientWidth+2));
 await page.getByRole('button',{name:'Save impact timing',exact:true}).click();
 const dialog=page.locator('#scratchImpactStudio');await dialog.waitFor({state:'hidden'});
 assert.deepEqual(await page.evaluate(()=>__impactTest.writes()),[[0x2cfd63,7],[0x2cfd67,12],[0x2cfd69,4]]);
 await page.evaluate(()=>__impactTest.reopen());
 await open();
 assert.equal(await steps.inputValue(),'12');
 assert.equal(await spacing.inputValue(),'5');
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
