import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {createRequire} from 'node:module';
const runtime=process.env.MAP_STUDIO_QA_RUNTIME;
if(!runtime)throw Error('Set MAP_STUDIO_QA_RUNTIME');
const {chromium}=createRequire(path.resolve(runtime,'package.json'))('playwright');
const root=path.resolve('dist'),screens=process.env.MAP_STUDIO_THEME_SCREENSHOTS;
const server=http.createServer((req,res)=>{
 const n=decodeURIComponent(new URL(req.url,'http://localhost').pathname.slice(1))||'index.html';
 if(n==='assets/private-sprite-library.json'){res.setHeader('Content-Type','application/json');return res.end('null');}
 const f=path.resolve(root,n);
 if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile())return res.writeHead(404).end();
 res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.wasm':'application/wasm'})[path.extname(f)]||'application/octet-stream');
 res.end(fs.readFileSync(f));
});
let browser;try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({executablePath:process.env.MAP_STUDIO_CHROMIUM||'/usr/bin/chromium',headless:true,args:[...(process.env.MAP_STUDIO_SINGLE_PROCESS==='1'||process.env.MAP_STUDIO_CHROMIUM==='/tmp/chromium'?['--single-process']:[]),'--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:412,height:915},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'});
 const failures=[];page.on('pageerror',e=>{failures.push(e.message);console.log('PAGE ERROR',e.message)});page.on('console',m=>{if(m.type()==='error')console.log('CONSOLE',m.text())});await page.addInitScript(()=>{window.__introNative=[];window.NativeBridge={getSystemTheme:()=> 'dark',playStartupIntroSound:()=>{__introNative.push('ball');return true;},playStartupGroudonSound:()=>{__introNative.push('groudon');return true;},playStartupSnorlaxSound:()=>{__introNative.push('snorlax');return true;}};});
 const launcher=page.locator('#studioStartupIntro'),theme=page.locator('#studioIntroStyle'),preview=page.locator('#studioIntroPreview'),match=page.locator('#studioIntroAccent');
 const ready=()=>page.waitForFunction(()=>window.mapStudioStartupReady&&document.querySelector('#loading')?.hidden,{},{timeout:60000});
 await page.goto(url);await ready();await launcher.getByRole('button',{name:'Skip intro'}).click();await page.locator('#workspaceAppearance').click();
 const screenshot=async filename=>{if(screens){fs.mkdirSync(screens,{recursive:true});await page.screenshot({path:path.join(screens,filename+'.png')});}};
 const fixed=['classic','great','ultra','master','premier','luxury','dusk-ball','quick','moon','beast','heavy','timer','repeat','net','dive','heal','love','friend','dream','groudon','snorlax'];
 for(const id of fixed){
  await theme.selectOption(id);await preview.click();await launcher.waitFor();assert.equal(await launcher.getAttribute('data-style'),id);
  assert.equal(await launcher.locator('.studio-intro-stripes > g:not(.intro-theme-mark)').count(),0,'Unscoped artwork would leak into all skins');
  assert.ok(await launcher.evaluate(e=>e.scrollWidth<=e.clientWidth+1&&e.scrollHeight<=e.clientHeight+1));const latch=launcher.getByRole('button',{name:id==='snorlax'?'Wake Snorlax and open PokéBacon Studio':'Open PokéBacon Studio'});const b=await latch.boundingBox();assert.ok(b.width>=48&&b.height>=48);
  await launcher.evaluate(async e=>{for(const a of e.getAnimations({subtree:true}).filter(a=>/intro-latch-/.test(a.animationName))){a.pause();await a.ready;a.currentTime=1200;}});
  await screenshot('theme-'+id+'-closed');
  // Pause the true animation exactly as it begins so preview is deterministic.
  await page.evaluate(()=>{const original=setTimeout;window.__themeTimeout=original;window.setTimeout=(f,ms,...a)=>original(f,ms===780||ms===1080?30000:ms,...a);});
  await launcher.evaluate(e=>{window.__themeMotion=new Promise(resolve=>{const o=new MutationObserver(async()=>{if(!e.classList.contains('intro-opening'))return;o.disconnect();const a=e.getAnimations({subtree:true}).filter(x=>/^(intro-shell-|groudon-|snorlax-(upper|lower|lip-upper|lip-lower))/.test(x.animationName));for(const x of a){x.pause();await x.ready;}window.__themeFrames=a;resolve();});o.observe(e,{attributes:true,attributeFilter:['class']});});});
  await latch.click();await page.evaluate(()=>window.__themeMotion);
  assert.equal(await page.evaluate(()=>__themeFrames.length),id==='snorlax'?4:2);
  const expected=id==='groudon'?'groudon':id==='snorlax'?'snorlax':'ball';assert.equal(await page.evaluate(()=>__introNative.at(-1)),expected);
  await launcher.evaluate((e,t)=>{for(const a of __themeFrames)a.currentTime=t;},id==='groudon'?245:id==='snorlax'?300:155);
  await screenshot('theme-'+id+'-opening');
  await page.keyboard.press('Escape');await launcher.waitFor({state:'detached'});await page.evaluate(()=>{window.setTimeout=window.__themeTimeout;});
 }
 await theme.selectOption('master');await match.check();
 assert.deepEqual(await page.evaluate(()=>[document.documentElement.dataset.pbAccent,document.documentElement.dataset.pbTheme]),['master','dark']);
 await screenshot('accent-master-dark');
 await page.locator('input[name=appAppearance][value=light]').check();assert.deepEqual(await page.evaluate(()=>[document.documentElement.dataset.pbAccent,document.documentElement.dataset.pbTheme]),['master','light']);
 await screenshot('accent-master-light');
 const accent=await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--accent').trim());assert.equal(accent,'#69429b');
 await match.uncheck();assert.equal(await page.evaluate(()=>document.documentElement.hasAttribute('data-pb-accent')),false);await page.locator('input[name=appAppearance][value=dark]').check();await match.check();
 await theme.selectOption('random');assert.equal(await theme.inputValue(),'random');
 await preview.click();await launcher.waitFor();const firstPreview=await launcher.getAttribute('data-style');assert.ok(fixed.includes(firstPreview));await page.keyboard.press('Escape');await launcher.waitFor({state:'detached'});await preview.click();await launcher.waitFor();assert.notEqual(await launcher.getAttribute('data-style'),firstPreview);await page.keyboard.press('Escape');await launcher.waitFor({state:'detached'});
 // Delay catalog to inspect the real static first paint and prove its random
 // result is the same instance the interactive launcher uses.
 let last=null;
 for(let i=0;i<2;i++){
  let unblock;const hold=new Promise(r=>unblock=r);const handler=async route=>{await hold;await route.continue();};
  await page.route('**/assets/catalog.json',handler);await page.reload({waitUntil:'domcontentloaded'});await page.locator('#studioStartupBoot').waitFor({state:'visible'});
  const drawn=await page.locator('html').getAttribute('data-startup-boot');assert.ok(fixed.includes(drawn));if(last)assert.notEqual(last,drawn);last=drawn;
  assert.equal(await page.locator('#app').evaluate(e=>getComputedStyle(e).visibility),'hidden');assert.equal(await page.evaluate(()=>document.documentElement.dataset.pbAccent),drawn);
  unblock();await ready();await page.unroute('**/assets/catalog.json',handler);await launcher.waitFor();assert.equal(await launcher.getAttribute('data-style'),drawn);assert.equal(await page.evaluate(()=>localStorage.getItem('pokebacon-startup-intro')),'random');await launcher.getByRole('button',{name:'Skip intro'}).click();await launcher.waitFor({state:'detached'});
 }
 // The same actual app also starts the supplied cry on the browser path.
 await page.evaluate(()=>{window.NativeBridge=undefined;window.__webCry=null;
  const original=AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start=function(...args){
   if(this.buffer?.length===83817){const data=this.buffer.getChannelData(0);window.__webCry={frames:data.length,rate:this.buffer.sampleRate,peak:data.reduce((n,v)=>Math.max(n,Math.abs(v)),0),state:this.context.state};}
   return original.apply(this,args);
  };
 });
 await page.locator('#workspaceAppearance').click();await theme.selectOption('groudon');await preview.click();await launcher.waitFor();
 await launcher.getByRole('button',{name:'Open PokéBacon Studio'}).click();await page.waitForFunction(()=>window.__webCry);
 assert.equal(await page.evaluate(()=>__webCry.frames),83817);assert.equal(await page.evaluate(()=>__webCry.rate),48000);assert.equal(await page.evaluate(()=>__webCry.state),'running');assert.ok(await page.evaluate(()=>__webCry.peak>.8));
 await launcher.waitFor({state:'detached'});
 assert.deepEqual(failures,[]);console.log('PASS actual mobile all twenty-one launcher skins, shell opening frames, trusted theme-specific sound bridge, accent light/dark independence, random preview and prepaint/cold no-repeat handoff');
}finally{await browser?.close();server.close();}
