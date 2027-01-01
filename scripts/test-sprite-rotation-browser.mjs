import {studioQAContext} from './qa-browser-fixture.mjs';
// Real Studio entry points, CSS and event handlers; synthetic project only.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
const runtime=process.env.MAP_STUDIO_QA_RUNTIME;
if(!runtime)throw Error('Set MAP_STUDIO_QA_RUNTIME to the installed Playwright runtime.');
const {chromium}=createRequire(path.resolve(runtime,'package.json'))('playwright');
const root=path.resolve('dist');
const screens=path.resolve(process.env.MAP_STUDIO_SCREENSHOTS||'/tmp/pb-sprite-rotation');
fs.mkdirSync(screens,{recursive:true});
const base=process.env.PB_ROTATION_BASE;
const compare=new Set(['style.css','shell.css','sprite-ui.js']);
const snapshot=name=>base&&compare.has(name)?execFileSync('git',['show',base+':dist/'+name]):null;
const originals=new Map([...compare].map(name=>[name,snapshot(name)]));
const hook='\nglobalThis.__rotationQA={project:()=>project,change,openWorkspace};';
const server=http.createServer((req,res)=>{
 const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname.slice(1))||'index.html';
 if(name==='assets/private-sprite-library.json'){res.setHeader('Content-Type','application/json');res.end('null');return;}
 const file=path.resolve(root,name);
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
 const mime={'.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.png':'image/png','.wasm':'application/wasm'}[path.extname(file)]||'application/octet-stream';
 res.setHeader('Content-Type',mime);
 const bytes=originals.get(name)||fs.readFileSync(file);
 res.end(name==='app.js'?bytes.toString()+hook:bytes);
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const browser=await chromium.launch({
 executablePath:process.env.MAP_STUDIO_CHROMIUM||'/tmp/chromium',headless:true,
 args:process.env.MAP_STUDIO_SERVERLESS_CHROMIUM==='1'?['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--single-process']:['--disable-dev-shm-usage']
});
const errors=[];
const context=await studioQAContext(browser,{viewport:{width:393,height:852},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'});
const page=await context.newPage();
page.setDefaultTimeout(10000);
page.on('pageerror',e=>errors.push(e.message));
page.on('console',m=>{if(m.type()==='error')console.error(m.text());});
const baseUrl='http://127.0.0.1:'+server.address().port;
const waitLayout=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
const at=async(width,height)=>{await page.setViewportSize({width,height});await waitLayout();};
const inspect=()=>page.evaluate(()=>{
 const canvas=document.querySelector('#spriteCanvas'), vp=document.querySelector('#spriteViewport');
 const rail=document.querySelector('.sprite-mobile-rail'),top=document.querySelector('.sprite-mobile-top');
 const body=document.querySelector('#dialogBody'),shell=document.querySelector('.sprite-mobile-shell');
 const rect=n=>n?.getBoundingClientRect();
 const width=innerWidth, height=innerHeight;
 const vr=rect(vp), cr=rect(canvas), rr=rect(rail), tr=rect(top),br=rect(body),sr=rect(shell);
 return{
  same:canvas===globalThis.__beforeCanvas,
  dock:!!document.querySelector('#spriteWorkbenchDock'),
  mobile:!!shell,
  boxVisible:[vr?.width,vr?.height],
  canvasVisible:Math.min(vr.right,cr.right)>Math.max(vr.left,cr.left)&&Math.min(vr.bottom,cr.bottom)>Math.max(vr.top,cr.top),
  width,height, viewport:[vr.left,vr.right,vr.top,vr.bottom],
  shell:[sr?.left,sr?.right,sr?.width],body:[br.left,br.right],
  rail:[rr?.left,rr?.right,rr?.bottom],top:[tr?.left,tr?.right],
  scroll:[vp.scrollLeft,vp.scrollTop],maxScroll:[vp.scrollWidth-vp.clientWidth,vp.scrollHeight-vp.clientHeight],
  pixel:canvas.getContext('2d').getImageData(18,18,1,1).data.toString(),
  active:rail?.querySelector('[data-sprite-tool].active')?.dataset.spriteTool,
  selection:document.querySelector('#spriteSelectionStatus')?.textContent,
  pane:document.querySelector('.sprite-mobile-sheet.open .sprite-mobile-pane:not([hidden])')?.id,
  paletteInPane:!!document.querySelector('#sprite-mobile-palette #spritePalette'),
  transformsInPane:!!document.querySelector('#sprite-mobile-frames .sprite-view-tools')
 };
});
function assertStudio(d,label) {
 assert.deepEqual([d.same,d.dock,d.mobile,d.canvasVisible,d.paletteInPane,d.transformsInPane],[true,false,true,true,true,true],label+JSON.stringify(d));
 assert.ok(d.boxVisible.every(x=>x>40),label+JSON.stringify(d));
 for(const rect of [d.viewport,d.top,d.rail,d.shell,d.body]) {
  assert.ok(rect[0]>=-1&&rect[1]<=d.width+1,label+JSON.stringify(d));
 }
 assert.ok(d.rail[2]<=d.height+1,label+JSON.stringify(d));
 assert.ok(d.scroll.every((v,i)=>v>=0&&v<=d.maxScroll[i]+1),label+JSON.stringify(d));
}
try {
 await page.goto(baseUrl);
 await page.waitForLoadState('domcontentloaded');
 await page.waitForFunction(()=>globalThis.__rotationQA&&document.querySelector('#loading')?.hidden);
 await page.locator('#home').waitFor();
 await page.locator('#closeDialog').click();
 await page.evaluate(async()=>{
  const {makeSpriteGroup}=await import('/sprite-workbench.js');
  const g=makeSpriteGroup('Hitmonki rotation fixture');
  g.views.front.frames[0][3*64+3]=6;
  for(let y=14;y<43;y++)for(let x=12;x<52;x++)
   if(((x-31)/19)**2+((y-28)/14)**2<1)g.views.front.frames[0][y*64+x]=((x+y)%8<4)?4:6;
  __rotationQA.change(()=>{__rotationQA.project().spriteStudio={version:1,groups:[g],palettes:[],drafts:{}}});
  await __rotationQA.openWorkspace('creatures');
 });
 await page.locator('[data-creature]').click();
 await page.locator('#creatureSprites').waitFor();
 // The app uses a native summary/disclosure. Verify actual rectangle after wrapping.
 const summary=page.locator('summary[aria-label="More Pokémon tools"]');
 await summary.click();
 const menu=summary.locator('..').locator('.more-drop-list');
 await menu.waitFor({state:'visible'});
 for(const [w,h] of [[393,852],[320,700],[852,393],[393,852]]) {
  await at(w,h);
  const m=await menu.boundingBox();
  if(base&&m.x<0)console.log('REPRO base Pokémon More clipped at x='+m.x.toFixed(1)+' in '+w+'px viewport');
  if(!base)assert.ok(m.x>=0&&m.x+m.width<=w+1,'Pokémon More clipped: '+JSON.stringify(m));
 }
 await page.screenshot({path:path.join(screens,base?'base-more.png':'more-portrait.png')});
 await summary.click();
 await page.locator('#creatureSprites').click();
 await page.locator('.sprite-mobile-shell').waitFor();
 await page.evaluate(()=>globalThis.__beforeCanvas=document.querySelector('#spriteCanvas'));
 await page.getByRole('button',{name:'Tools',exact:true}).click();
 await page.locator('#spriteSelectAll').click();
 await page.getByRole('button',{name:'Done',exact:true}).click();
 await page.getByRole('button',{name:'Colours',exact:true}).click();
 const initial=await inspect();
 if(!base)assertStudio(initial,'initial');
 assert.match(initial.selection,/Selection: 64 × 64/);
 for(const [w,h] of [[852,393],[393,852],[915,412],[360,800],[393,852]]) {
  await at(w,h);
  // Force a real palette subtree mutation, as drawing or zooming would.
  // Old dock observes this and steals the phone's live nodes in landscape.
  await page.evaluate(()=>{const p=document.createElement('i');document.querySelector('#spritePalette').append(p);p.remove();});
  await waitLayout();
  const d=await inspect();
  if(base&&d.dock)console.log('REPRO base desktop dock stole live mobile controls at '+w+'×'+h);
  else if(!base) {
   assertStudio(d,`${w}×${h}`);
   assert.deepEqual([d.pixel,d.selection,d.pane],[initial.pixel,initial.selection,initial.pane]);
  }
 }
 if(base) {
  assert.ok(await page.locator('#spriteWorkbenchDock').count(),'expected old dock reparenting failure');
  await page.screenshot({path:path.join(screens,'base-rotated.png')});
 } else {
  await page.screenshot({path:path.join(screens,'rotated-colours.png')});
  await page.getByRole('button',{name:'Done',exact:true}).click();
  await page.screenshot({path:path.join(screens,'rotated-workshop.png')});
  await page.getByRole('button',{name:'Frames',exact:true}).click();
  for(let i=0;i<5;i++)await page.locator('#spriteZoomIn').click();
  await page.getByRole('button',{name:'Done',exact:true}).click();
  await page.evaluate(()=>{const v=document.querySelector('#spriteViewport');v.scrollLeft=0;v.scrollTop=0;});
  const upper=await inspect();
  const left=await page.evaluate(()=>{const v=document.querySelector('#spriteViewport'),c=document.querySelector('#spriteCanvas');return c.getBoundingClientRect().left-(v.getBoundingClientRect().left+v.clientLeft);});
  assert.ok(left>=-1&&upper.maxScroll[0]>0,'zoomed canvas left inaccessible: '+left);
  await page.evaluate(()=>{const v=document.querySelector('#spriteViewport');v.scrollLeft=v.scrollWidth;});
  await at(852,393);await at(393,852);
  assertStudio(await inspect(),'zoomed return');
  await page.screenshot({path:path.join(screens,'rotated-canvas.png')});
  // Land in the workshop on an already-landscape handset, then rotate back.
  await page.locator('#dialogBack').click();
  await at(852,393);
  await page.locator('#creatureSprites').click();
  await page.locator('.sprite-mobile-shell').waitFor();
  await page.evaluate(()=>globalThis.__beforeCanvas=document.querySelector('#spriteCanvas'));
  assertStudio(await inspect(),'landscape-open');
  await at(393,852);assertStudio(await inspect(),'landscape-open return');
 }
 assert.deepEqual(errors,[]);
 console.log(base?'Base reproduced (not a pass)':'PASS actual Pokémon More and Sprite workshop, repeated touch portrait/landscape, same canvas/selection/pane/commands, safe zoom-pan and landscape-open');
} finally{
 await context.close();await browser.close();await new Promise(r=>server.close(r));
}
