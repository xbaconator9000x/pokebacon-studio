import {studioQAPage} from './qa-browser-fixture.mjs';
// Real mobile Studio entry point; original synthetic 8x8 three-frame artwork.
import assert from 'node:assert/strict';
import fs from 'node:fs';import path from 'node:path';import http from 'node:http';import {createRequire} from 'node:module';
const {chromium}=createRequire(path.join(process.env.MAP_STUDIO_QA_RUNTIME,'package.json'))('playwright');
const root=path.resolve('dist');
const server=http.createServer((req,res)=>{const n=decodeURIComponent(new URL(req.url,'http://localhost').pathname.slice(1))||'index.html';
 if(n==='assets/private-sprite-library.json'){res.setHeader('Content-Type','application/json');return res.end('null');}
 const f=path.resolve(root,n);if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);return res.end();}
 res.setHeader('Content-Type',({'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.png':'image/png','.wasm':'application/wasm'})[path.extname(f)]||'application/octet-stream');
 const b=fs.readFileSync(f);res.end(n==='app.js'?b.toString()+'\nglobalThis.__animationQA={project:()=>project,openWorkspace};':b);
});await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:process.env.MAP_STUDIO_CHROMIUM,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const page=await studioQAPage(browser,{viewport:{width:412,height:915},deviceScaleFactor:1,isMobile:true,hasTouch:true,acceptDownloads:true,serviceWorkers:'block'});const errors=[];page.on('pageerror',e=>errors.push(e.message));
const ready=()=>page.waitForFunction(()=>window.__animationQA&&document.querySelector('#loading')?.hidden,{}, {timeout:60000});
const readGroup=name=>page.evaluate(n=>window.__animationQA.project().spriteStudio.groups.find(g=>g.name===n),name);
const url='http://127.0.0.1:'+server.address().port;
async function sheet(layout){
 return Buffer.from(await page.evaluate(layout=>{const c=document.createElement('canvas');c.width=layout==='horizontal'?24:8;c.height=layout==='vertical'?24:8;const g=c.getContext('2d');for(let i=0;i<3;i++){g.fillStyle=['#ff0000','#00ff00','#0000ff'][i];g.fillRect((layout==='horizontal'?i*8:0)+i,(layout==='vertical'?i*8:0)+i,3,3);}return c.toDataURL().split(',')[1];},layout),'base64');
}
try{
 await page.goto(url);await ready();await page.locator('#closeDialog').click();await page.evaluate(()=>__animationQA.openWorkspace('sprites'));
 const snapshots={};
 for(const layout of ['horizontal','vertical']){
  const name='QA '+layout;
  if(!await page.locator('#newSpriteName').count()){await page.locator('.sprite-mobile-title').click();await page.locator('#newSpriteGroup').click();}await page.locator('#newSpriteName').fill(name);await page.locator('#newSpriteType').selectOption('animation');
  await page.locator('#newAnimationW').fill('8');await page.locator('#newAnimationH').fill('8');await page.locator('#newAnimationCount').fill('3');await page.locator('#newAnimationLayout').selectOption(layout);await page.locator('#newAnimationPlay').selectOption('pingpong');await page.locator('#newAnimationDelay').fill('120');if(layout==='horizontal'&&process.env.MAP_STUDIO_SCREENSHOTS){fs.mkdirSync(process.env.MAP_STUDIO_SCREENSHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.MAP_STUDIO_SCREENSHOTS,'custom-animation-practice-setup-4.86.0.png')});}await page.locator('#submitDialog').click();
  await page.locator('#spriteFile').setInputFiles({name:'art.png',mimeType:'image/png',buffer:await sheet(layout)});
  await page.locator('#spriteStripStatus').waitFor();if(layout==='horizontal'&&process.env.MAP_STUDIO_SCREENSHOTS)await page.screenshot({path:path.join(process.env.MAP_STUDIO_SCREENSHOTS,'custom-animation-practice-import-4.86.0.png')});assert.match(await page.locator('#spriteStripStatus').innerText(),/3 frames/);await page.locator('#submitDialog').click();
  await page.waitForFunction(n=>__animationQA.project().spriteStudio.groups.find(g=>g.name===n)?.views.animation.frames[2].some(Boolean),name);
  const g=await readGroup(name),view=g.views.animation;assert.deepEqual(g.animation,{layout,playback:'pingpong',delay:120});assert.equal(view.frames.length,3);
  const colors=['#ff0000','#00ff00','#0000ff'];view.frames.forEach((f,i)=>{assert.equal(f.filter(Boolean).length,9);assert.equal(view.normal[f[i*8+i]],colors[i]);});snapshots[name]=g;console.log('Imported '+name);
  // Play the real mobile preview and observe transitions in its pixels.
  await page.getByRole('button',{name:'Frames',exact:true}).click();
  assert.equal(await page.locator('#spriteFrameDelay').inputValue(),'120');
  await page.locator('#spriteAnimate').click();
  const transitions=await page.evaluate(async()=>{const sequence=[],c=document.querySelector('#spriteMini'),x=c.getContext('2d');const start=performance.now();while(performance.now()-start<12000&&!sequence.join(",").includes("0,1,2,1,0")){const p=x.getImageData(0,0,c.width,c.height).data;let color=-1;for(let i=0;i<p.length;i+=4){const t=[p[i],p[i+1],p[i+2]];if(t.includes(255)&&t.filter(v=>v===0).length===2){color=t.indexOf(255);break;}}if(color>=0&&sequence.at(-1)!==color)sequence.push(color);await new Promise(r=>setTimeout(r,20));}return sequence;});
  assert.ok(transitions.join(',').includes('0,1,2,1,0'),JSON.stringify(transitions));
  await page.locator('#spriteAnimate').click();await page.getByRole('button',{name:'Done',exact:true}).click();

  const downloads=[];const receive=d=>downloads.push(d);page.on('download',receive);
  await page.getByRole('button',{name:'File',exact:true}).click();await page.locator('#spriteSheet').click();await page.waitForFunction(()=>true);for(let i=0;downloads.length<2&&i<50;i++)await page.waitForTimeout(100);
  page.off('download',receive);assert.equal(downloads.length,2);
  const png=downloads.find(x=>x.suggestedFilename().endsWith('.png')),json=downloads.find(x=>x.suggestedFilename().endsWith('.json'));assert.ok(png&&json);
  const pngBytes=fs.readFileSync(await png.path());assert.equal(pngBytes.readUInt32BE(16),layout==='horizontal'?24:8);assert.equal(pngBytes.readUInt32BE(20),layout==='vertical'?24:8);
  const pixels=await page.evaluate(async b=>{const im=await createImageBitmap(new Blob([Uint8Array.from(atob(b),c=>c.charCodeAt(0))],{type:'image/png'}));const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const cx=c.getContext('2d');cx.drawImage(im,0,0);return Array.from(cx.getImageData(0,0,c.width,c.height).data);},pngBytes.toString('base64'));
  const wanted=await page.evaluate(async b=>{const im=await createImageBitmap(new Blob([Uint8Array.from(atob(b),c=>c.charCodeAt(0))],{type:'image/png'}));const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const cx=c.getContext('2d');cx.drawImage(im,0,0);return Array.from(cx.getImageData(0,0,c.width,c.height).data);},(await sheet(layout)).toString('base64'));
  assert.deepEqual(pixels,wanted);console.log('Exported '+name);
  const meta=JSON.parse(fs.readFileSync(await json.path(),'utf8'));assert.equal(meta.format,'pokebacon-animation-1');assert.deepEqual([meta.frameWidth,meta.frameHeight,meta.frameCount,meta.layout,meta.playback,meta.delay,meta.order],[8,8,3,layout,'pingpong',120,[0,1,2,1]]);
  if(await page.getByRole('button',{name:'Done',exact:true}).isVisible())await page.getByRole('button',{name:'Done',exact:true}).click();
  if(layout==='vertical'){
   // A differently arranged source sheet may not silently replace a painted animation.
   await page.locator('#spriteFile').setInputFiles({name:'wrong-layout.png',mimeType:'image/png',buffer:await sheet('horizontal')});
   await page.locator('#spriteStripOverwrite').check();await page.locator('#submitDialog').click();
   assert.match(await page.locator('#spriteStripStatus').innerText(),/dimensions and frame count must match/);
   assert.deepEqual((await readGroup(name)).views,g.views);await page.locator('#cancelDialog').click();
  }
 }
 await page.waitForTimeout(1500);await page.reload();await ready();for(const [name,g] of Object.entries(snapshots)){const reopened=await readGroup(name);for(const key of ['id','name','kind','animation','views','normal','shiny'])assert.deepEqual(reopened[key],g[key]);}
 await page.locator('#closeDialog').click();await page.evaluate(()=>__animationQA.openWorkspace('sprites'));await page.locator('.sprite-mobile-title').waitFor();
 await page.getByRole('button',{name:'Frames',exact:true}).click();assert.equal(await page.locator('#spriteFrameDelay').inputValue(),'120');assert.equal(await page.locator('#animationPlayback').inputValue(),'pingpong');
 assert.deepEqual(errors,[]);console.log('PASS actual mobile custom animations: horizontal and vertical 3-frame import, exact transparent PNG+timing JSON export, cold project reopen');
}finally{await browser.close();server.close();}
