import {studioQAPage} from './qa-browser-fixture.mjs';
// Private native ROM acceptance; no ROM or donor artwork is committed.
import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import http from 'node:http';import{createRequire}from'node:module';
import{createHash}from'node:crypto';
const rom=path.resolve(process.argv[2]||'');assert.ok(fs.statSync(rom).isFile());
const {chromium}=createRequire(path.resolve(process.env.MAP_STUDIO_QA_RUNTIME,'package.json'))('playwright'),root=path.resolve('dist'),server=http.createServer((req,res)=>{const name=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';if(name==='assets/private-sprite-library.json'){res.setHeader('Content-Type','application/json');return res.end('null');}const file=path.resolve(root,name);if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end();}res.setHeader('Content-Type',({'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.png':'image/png','.wasm':'application/wasm'})[path.extname(file)]||'application/octet-stream');const bytes=fs.readFileSync(file);res.end(name==='app.js'?bytes.toString()+'\nglobalThis.__layoutQA={start:()=>startMenuTools.open(),options:()=>optionsScreenTools.open(),card:()=>trainerCardTools.open(),project:()=>project,map:()=>m(),session:()=>romSession,openWorkspace,setPanel,persist,undo,redo,exportDialog};':bytes);});

import {RomOutput} from '../dist/rom-writer.js';
import {findStartMenu,windowRect,installStartMenu} from '../dist/start-menu.js';
import {findOptionsScreen,optionsRect,installOptionsScreen} from '../dist/options-screen.js';
import {findTrainerCard,cardRect,installTrainerCard} from '../dist/trainer-card.js';
let browser;const screenshots=process.env.MAP_STUDIO_SCREENSHOTS,original=fs.readFileSync(rom);
assert.equal(createHash('sha256').update(original).digest('hex'),'3d0c79f1627022e18765766f6cb5ea067f6b5bf7dca115552189ad65a5c3a8ac');
try{await new Promise(r=>server.listen(0,'127.0.0.1',r));browser=await chromium.launch({executablePath:process.env.MAP_STUDIO_CHROMIUM,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--single-process','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const page=await studioQAPage(browser,{viewport:{width:412,height:915},deviceScaleFactor:1,isMobile:true,hasTouch:true,acceptDownloads:true,serviceWorkers:'block'}),errors=[];page.on('pageerror',e=>{errors.push(e.message);console.log('PAGE ERROR',e.message);});const ready=()=>page.waitForFunction(()=>globalThis.__layoutQA&&document.querySelector('#loading')?.hidden);
 const attach=async()=>{if(await page.locator('#closeDialog').isVisible())await page.locator('#closeDialog').click();await page.locator('#romInput').setInputFiles(rom);await page.locator('#romMapsList').waitFor({timeout:120000});await page.locator('#closeDialog').click();};
 await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'commit'});await ready();await attach();
 const screens=[['start','startCanvas','[data-start="left"]','startSaveROM'],['options','optionsCanvas','[data-options="title.top"]','optionsSaveROM'],['card','cardCanvas','[data-card="picture.left"]','cardSaveROM']];
 for(const [name,id,field,save] of screens){
  if(await page.locator('#closeDialog').isVisible())await page.locator('#closeDialog').click();
  await page.evaluate(n=>__layoutQA[n](),name);await page.locator('#'+id).waitFor({timeout:120000});
  const image=()=>page.locator('#'+id).evaluate(e=>e.toDataURL());
  const before=await image(),capture=async(label)=>{if(!screenshots)return;fs.mkdirSync(screenshots,{recursive:true});await page.locator('#'+id).evaluate(e=>e.scrollIntoView({block:'center'}));await page.screenshot({path:path.join(screenshots,name+'-'+label+'.png'),animations:'disabled'});await page.locator('#'+id).screenshot({path:path.join(screenshots,name+'-'+label+'-canvas.png')});};
  await capture('portrait');await page.setViewportSize({width:915,height:412});await capture('landscape');assert.equal(await page.locator('.screen-stage').evaluate(e=>e.scrollHeight<=e.clientHeight+2),true);assert.ok(await page.locator('#'+id).evaluate(e=>{const r=e.getBoundingClientRect();return r.height<=innerHeight&&r.top>=0&&r.bottom<=innerHeight+1;}));assert.equal(await image(),before);await page.setViewportSize({width:412,height:915});
  console.log(name,await page.locator('#'+id).evaluate(e=>({w:e.width,h:e.height,cssWidth:e.getBoundingClientRect().width,cssHeight:e.getBoundingClientRect().height})));
  const input=page.locator(field),value=Number(await input.inputValue())-1;assert.equal(await input.isDisabled(),false);await input.fill(String(value));await input.dispatchEvent('change');assert.equal(await page.locator(field).inputValue(),String(value));assert.notEqual(await image(),before);
  const download=page.waitForEvent('download');await page.locator('#'+save).click();const got=fs.readFileSync(await(await download).path()),bytes=new Uint8Array(original),out=new RomOutput(bytes);
  if(name==='start'){const old=windowRect(findStartMenu(bytes));installStartMenu(out,bytes,{window:{...old,left:value}});assert.equal(windowRect(findStartMenu(got)).left,value);}
  if(name==='options'){const old=optionsRect(findOptionsScreen(bytes),{},'title');installOptionsScreen(out,bytes,{title:{left:old.left,top:value}});assert.equal(optionsRect(findOptionsScreen(got),{},'title').top,value);}
  if(name==='card'){const old=cardRect(findTrainerCard(bytes),{},'picture');installTrainerCard(out,bytes,{picture:{left:value,top:old.top}});assert.equal(cardRect(findTrainerCard(got),{},'picture').left,value);}
  assert.deepEqual(got,Buffer.from(out.bytes.slice(0,got.length)));console.log('PASS '+name+' actual edit and ROM download exact expected writer bytes');screens.find(x=>x[0]===name).push(value);

 }
 await page.evaluate(()=>__layoutQA.persist());await page.reload({waitUntil:'commit'});await ready();await attach();for(const [name,id,field,save,value] of screens){if(await page.locator('#closeDialog').isVisible())await page.locator('#closeDialog').click();await page.evaluate(n=>__layoutQA[n](),name);await page.locator('#'+id).waitFor();assert.equal(await page.locator(field).inputValue(),String(value));}assert.deepEqual(errors,[]);console.log('PASS actual three FireRed layout editors mobile portrait/landscape, canvas pixels identical across orientation, exact writer and cold project reopen.');
}finally{await browser?.close();await new Promise(r=>server.close(r));}
