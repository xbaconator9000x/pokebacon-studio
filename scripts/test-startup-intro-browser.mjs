import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {createRequire} from 'node:module';
const runtime=process.env.MAP_STUDIO_QA_RUNTIME;
if(!runtime)throw Error('Set MAP_STUDIO_QA_RUNTIME');
const {chromium}=createRequire(path.resolve(runtime,'package.json'))('playwright');
const root=path.resolve('dist');
const server=http.createServer((req,res)=>{
  const requested=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';
  if(requested==='assets/private-sprite-library.json'){res.setHeader('Content-Type','application/json');return res.end('null');}
  const file=path.resolve(root,requested);
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end();}
  res.setHeader('Content-Type',({'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.png':'image/png','.wasm':'application/wasm'})[path.extname(file)]||'application/octet-stream');
  res.end(fs.readFileSync(file));
});
let browser;
try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const url='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({executablePath:process.env.MAP_STUDIO_CHROMIUM,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const mobile={viewport:{width:412,height:915},isMobile:true,hasTouch:true,deviceScaleFactor:1,serviceWorkers:'block'};
  const android=await browser.newPage(mobile),errors=[];
  android.on('pageerror',e=>errors.push(e.message));
  const next=JSON.parse(fs.readFileSync("package.json","utf8")).version.split(".").map(Number);next[2]++;
  await android.addInitScript(newer=>{
    window.__introAudio=0;
    const Audio=window.AudioContext;
    if(Audio)window.AudioContext=class extends Audio {constructor(){super();window.__introAudio++;}};
    window.NativeBridge={
      getSystemTheme:()=> 'dark',
      checkForUpdatesSilently:()=>setTimeout(()=>window.dispatchEvent(new CustomEvent('native-update-result',{detail:{
        version:newer,page:'https://github.com/xbaconator9000x/pokebacon-studio/releases/tag/v'+newer
      }})),50),
    };
  },next.join('.'));
  const ready=page=>page.waitForFunction(()=>window.mapStudioStartupReady&&document.querySelector('#loading')?.hidden,{},{timeout:60000});
  const startup=android.locator('#studioStartupIntro'),appearance=android.locator('#workspaceAppearance');
  const style=android.locator('#studioIntroStyle'),preview=android.locator('#studioIntroPreview'),sound=android.locator('#studioIntroSound');
  const notice=android.locator('#startupUpdateNotice');
  const open=()=>startup.getByRole('button',{name:'Open PokéBacon Studio'});
  const hidden=()=>startup.waitFor({state:'detached'});
  const boot=async()=>{await android.reload({waitUntil:'commit'});await ready(android);};
  await android.goto(url,{waitUntil:'commit'});await ready(android);assert.equal(await startup.count(),0);
  await notice.waitFor();await notice.getByRole('button',{name:'Dismiss update notice'}).click();
  await appearance.click();assert.equal(await style.inputValue(),'off');assert.equal(await preview.isDisabled(),true);
  for(const variant of ['classic','emerald','dusk']){
    await style.selectOption(variant);await preview.click();await startup.waitFor();
    assert.equal(await startup.getAttribute('data-style'),variant);assert.equal(await android.evaluate(()=>__introAudio),0);
    if(process.env.MAP_STUDIO_SCREENSHOTS){
      fs.mkdirSync(process.env.MAP_STUDIO_SCREENSHOTS,{recursive:true});
      await android.screenshot({path:path.join(process.env.MAP_STUDIO_SCREENSHOTS,'startup-intro-preview-'+variant+'.png')});
    }
    await android.keyboard.press('Escape');await hidden();
  }
  await sound.uncheck();await boot();await startup.waitFor();assert.equal(await startup.getAttribute('data-style'),'dusk');
  await open().press('Enter');await hidden();assert.equal(await android.evaluate(()=>__introAudio),0);
  await boot();await startup.waitFor();await startup.getByRole("button",{name:"Skip intro"}).click();await hidden();assert.equal(await android.evaluate(()=>__introAudio),0);
  await notice.waitFor();await notice.getByRole('button',{name:'Dismiss update notice'}).click();
  await appearance.click();assert.equal(await sound.isChecked(),false);await sound.check();await style.selectOption('emerald');
  await android.setViewportSize({width:915,height:412});await android.emulateMedia({reducedMotion:'reduce'});
  await boot();await startup.waitFor();
  assert.equal(await startup.getAttribute('data-style'),'emerald');
  assert.ok(await startup.evaluate(e=>e.scrollWidth-e.clientWidth<=2&&e.getBoundingClientRect().bottom<=innerHeight));
  await open().click();await hidden();assert.equal(await android.evaluate(()=>__introAudio),1);
  await appearance.click();await style.selectOption('off');await boot();assert.equal(await startup.count(),0);
  const web=await browser.newPage(mobile);
  await web.addInitScript(()=>localStorage.setItem('pokebacon-startup-intro','classic'));
  await web.goto(url,{waitUntil:'commit'});await ready(web);assert.equal(await web.locator('#studioStartupIntro').count(),0);
  await web.locator('#workspaceAppearance').click();await web.locator('#studioIntroPreview').click();await web.locator('#studioStartupIntro').waitFor();
  await web.getByRole('button',{name:'Close preview'}).click();assert.deepEqual(errors,[]);
  console.log('PASS actual mobile Chromium: disabled by default; three previews; Escape/keyboard/skip; persisted native-launch opt-in, mute, reduced motion, landscape; tap-only audio; unaffected update notice; web preview-only.');
}finally{await browser?.close();server.close();}
