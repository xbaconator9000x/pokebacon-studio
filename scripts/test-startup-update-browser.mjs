import {studioQAContext} from './qa-browser-fixture.mjs';
// Actual 412-pixel app on a synthetic HTTPS origin. Only the public release
// metadata response and Android Java callback are substituted, never the UI.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const runtime=process.env.MAP_STUDIO_QA_RUNTIME;
if(!runtime)throw Error('Set MAP_STUDIO_QA_RUNTIME to the installed QA dependencies.');
const {chromium}=createRequire(path.resolve(runtime,'package.json'))('playwright');
const root=path.resolve('dist'),version=JSON.parse(fs.readFileSync('package.json')).version;
const api='https://api.github.com/repos/xbaconator9000x/pokebacon-studio/releases/latest';
const releases='https://github.com/xbaconator9000x/pokebacon-studio/releases';
const next=version.split('.').map(Number);next[2]++;const newer=next.join('.');
const old=version.split('.').map(Number);old[1]--;const older=old.join('.');
const info=(v,over={})=>({tag_name:'v'+v,html_url:releases+'/tag/v'+v,draft:false,prerelease:false,published_at:'2026-12-30T00:00:00Z',assets:[],...over});
const origin='https://studio-update-test.example';
const screens=process.env.MAP_STUDIO_SCREENSHOTS;
const args=process.env.PB_QA_LOCAL_CHROMIUM?['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--no-zygote','--use-gl=angle','--use-angle=swiftshader']:['--disable-dev-shm-usage'];
const browser=await chromium.launch({executablePath:process.env.MAP_STUDIO_CHROMIUM,headless:true,args});
const open=async(mode,opts={})=>{
  const context=await studioQAContext(browser,{viewport:{width:412,height:915},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block',offline:false});
  let calls=0;const errors=[];
  await context.route(origin+'/**',async route=>{
    const file=path.resolve(root,decodeURIComponent(new URL(route.request().url()).pathname.slice(1))||'index.html');
    if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())
      return route.fulfill({status:404,body:''});
    return route.fulfill({status:200,path:file,contentType:({'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.png':'image/png','.wasm':'application/wasm','.svg':'image/svg+xml'})[path.extname(file)]||'application/octet-stream'});
  });
  await context.route(api,async route=>{
    calls++;
    if(mode==='offline')return route.abort('internetdisconnected');
    const result=mode==='same'?info(version):mode==='older'?info(older):mode==='pre'?info(newer,{prerelease:true}):mode==='draft'?info(newer,{draft:true}):mode==='unsafe'?info(newer,{html_url:'https://malicious.invalid/'}):info(newer);
    await route.fulfill({json:result,headers:{'Access-Control-Allow-Origin':'*'}});
  });
  await context.route(api.replace('/latest','/tags/v'+version),route=>route.fulfill({json:info(version),headers:{'Access-Control-Allow-Origin':'*'}}));
  if(opts.native)await context.addInitScript(({version,page})=>{
    window.__automaticCalls=0;window.__manualCalls=0;
    window.NativeBridge={checkForUpdatesSilently(){window.__automaticCalls++;setTimeout(()=>window.dispatchEvent(new CustomEvent('native-update-result',{detail:{version,page}})),50)},checkForUpdates(){window.__manualCalls++;}};
  },{version:newer,page:releases+'/tag/v'+newer});
  const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));
  await page.goto(origin+'/',{waitUntil:'domcontentloaded'});
  await page.locator('#home').waitFor({timeout:60000});
  return {context,page,calls:()=>calls,errors};
};
try{
  let t=await open('newer');
  let notice=t.page.locator('#startupUpdateNotice');
  await notice.waitFor({timeout:12000});
  assert.match(await notice.innerText(),new RegExp(newer.replaceAll('.','\\.')));
  assert.equal(await notice.getByRole('link',{name:'View update'}).getAttribute('href'),releases+'/tag/v'+newer);
  const box=await notice.boundingBox(),dismiss=await notice.getByRole('button',{name:'Dismiss update notice'}).boundingBox();
  assert.ok(box.width<=412&&box.height<=65&&dismiss.width>=40&&dismiss.height>=40,JSON.stringify({box,dismiss}));
  assert.equal(await t.page.locator('#homeResume').isVisible(),true);
  if(screens){fs.mkdirSync(screens,{recursive:true});await t.page.screenshot({path:path.join(screens,'startup-update-mobile.png')});}
  await notice.getByRole('button',{name:'Dismiss update notice'}).click();assert.equal(await notice.count(),0);
  await t.page.locator('#homeResume').click();await t.page.getByRole('button',{name:'Map editor, switch workspace'}).click();
  await t.page.locator('#home').waitFor();assert.equal(await notice.count(),0);
  assert.equal(t.calls(),1);assert.deepEqual(t.errors,[]);
  await t.page.locator('#workspaceProjects').click();
  await t.page.getByRole('button',{name:'Check for updates',exact:true}).click();
  await t.page.getByText('Version '+newer+' is available.',{exact:true}).waitFor();
  assert.equal(t.calls(),2);assert.equal(await notice.count(),0);
  await t.page.reload({waitUntil:'domcontentloaded'});await notice.waitFor({timeout:60000});
  assert.equal(t.calls(),3);assert.equal(await notice.count(),1);await t.context.close();
  for(const mode of ['same','older','pre','draft','unsafe','offline']){
    t=await open(mode);await t.page.waitForTimeout(350);
    assert.equal(t.calls(),1,mode);assert.equal(await t.page.locator('#startupUpdateNotice').count(),0,mode);
    assert.equal(await t.page.locator('#homeResume').isVisible(),true,mode);assert.deepEqual(t.errors,[]);await t.context.close();
  }
  t=await open('newer',{native:true});notice=t.page.locator('#startupUpdateNotice');await notice.waitFor();
  assert.equal(t.calls(),0);assert.equal(await t.page.evaluate(()=>window.__automaticCalls),1);
  await notice.getByRole('link',{name:'View update'}).click();assert.equal(await t.page.evaluate(()=>window.__manualCalls),1);
  await notice.getByRole('button',{name:'Dismiss update notice'}).click();
  await t.page.locator('#homeResume').click();await t.page.getByRole('button',{name:'Map editor, switch workspace'}).click();
  await t.page.locator('#home').waitFor();assert.equal(await notice.count(),0);
  assert.equal(await t.page.evaluate(()=>window.__automaticCalls),1);assert.deepEqual(t.errors,[]);await t.context.close();
  console.log('PASS: actual 412px startup notice; dismiss + navigation, cold restart once, equal/older/prerelease/draft/foreign URL/offline silence, Android bridge callback and manual update handoff');
}finally{await browser.close();}
