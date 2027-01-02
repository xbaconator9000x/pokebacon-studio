import{studioQAPage}from'./qa-browser-fixture.mjs';
import{readSourceZip,sourceText}from'../dist/source-archive.js';
import{makeZip}from'../dist/zip.js';
import{applyRocketPairCampaign,importRocketPairActors,ROCKET_PAIR_STAGES}from'../dist/source-rocket-pair-campaign.js';
import fs from'node:fs';import path from'node:path';import http from'node:http';import assert from'node:assert/strict';import{createRequire}from'node:module';
const exact=process.argv[2],assets=process.argv[3],runtime=process.env.MAP_STUDIO_QA_RUNTIME;
if(!exact||!runtime)throw Error('Pass reviewed installed source and MAP_STUDIO_QA_RUNTIME; optional creator artwork ZIP.');
const {chromium}=createRequire(path.resolve(runtime,'package.json'))('playwright'),root=path.resolve('dist');
const maps=['MtMoon_B2F_Frlg','RocketHideout_B4F_Frlg','PokemonTower_7F_Frlg','SilphCo_11F_Frlg'];
const keys=[...maps.flatMap(n=>['data/maps/'+n+'/map.json','data/pikayellow/maps/'+n+'/scripts.inc','data/layouts/'+n+'/map.bin']),
 'Makefile','src/main.c','include/global.h','include/global.fieldmap.h','include/fieldmap.h','include/config/battle.h','include/constants/global.h','include/constants/flags.h','include/constants/opponents.h','include/constants/opponents_frlg.h','include/constants/opponents_hns.h','include/constants/pikayellow_campaign.h','include/constants/event_objects.h','include/constants/trainers.h','data/layouts/layouts.json','data/event_scripts.s','src/data/trainers_pikayellow.party','src/data/graphics/trainers.h','src/data/object_events/object_event_graphics.h','src/data/object_events/object_event_pic_tables.h','src/data/object_events/object_event_graphics_info.h','src/data/object_events/object_event_graphics_info_pointers.h','src/event_object_movement.c','src/overworld.c','src/fonts.c','src/menu.c','src/text.c','charmap.txt'];
const files=new Map([...new Set(keys)].map(k=>[k,new Uint8Array(fs.readFileSync(path.join(exact,k)))]));
const enc=new TextEncoder();
const synthetic=await makeZip(['Jessie','James','Meowth'].flatMap((n,i)=>{const bytes=new Uint8Array(4608);for(let a=0;a<9;a++)for(let b=0;b<512;b++)if((b%32>=8&&b%32<24)&&(Math.floor(b/32)>=5&&Math.floor(b/32)<=10))bytes[a*512+b]=0x11;const pal='JASC-PAL\n0100\n16\n0 0 0\n'+['240 112 160','72 128 224','232 192 64'][i]+'\n'+'0 0 0\n'.repeat(14);return[[n+'/source.4bpp',bytes],[n+'/palette.pal',enc.encode(pal)]]; })).arrayBuffer();
const zip=assets?new Uint8Array(fs.readFileSync(assets)):new Uint8Array(synthetic);
const server=http.createServer((req,res)=>{const n=decodeURIComponent(new URL(req.url,'http://localhost').pathname.slice(1))||'index.html';
 if(n==='fixture.json'){res.setHeader('Content-Type','application/json');return res.end(JSON.stringify([...files].map(([p,b])=>[p,Buffer.from(b).toString('base64')])));}
 if(n==='assets/private-sprite-library.json'){res.setHeader('Content-Type','application/json');return res.end('null');}
 const f=path.resolve(root,n);if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile())return res.writeHead(404).end();
 res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.wasm':'application/wasm'})[path.extname(f)]||'application/octet-stream');
 const b=fs.readFileSync(f);res.end(n==='app.js'?b.toString()+'\nglobalThis.__pairQA={source:()=>sourceTools,project:()=>project,persist,undo,redo};':b);
});
let browser;try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));browser=await chromium.launch({executablePath:process.env.MAP_STUDIO_CHROMIUM||'/usr/bin/chromium',headless:true,args:[...(process.env.MAP_STUDIO_SINGLE_PROCESS==='1'?['--single-process']:[]),'--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await studioQAPage(browser,{viewport:{width:412,height:915},deviceScaleFactor:1,isMobile:true,hasTouch:true,acceptDownloads:true,serviceWorkers:'block'}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const ready=()=>page.waitForFunction(()=>globalThis.__pairQA&&document.querySelector('#loading')?.hidden,{},{timeout:60000});
 const tap=async sel=>{const el=page.locator(sel);await el.evaluate(e=>e.scrollIntoView({block:'center'}));await el.click();};
 const screenshot=async name=>{if(process.env.MAP_STUDIO_SCREENSHOTS){fs.mkdirSync(process.env.MAP_STUDIO_SCREENSHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.MAP_STUDIO_SCREENSHOTS,name),animations:'disabled'});}};
 const queued=()=>page.evaluate(()=>__pairQA.project().sourceEngine?.sourceRocketPairCampaign||null);
 await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'commit',timeout:60000});await ready();await page.locator('#closeDialog').click();
 await page.evaluate(async()=>{const entries=await(await fetch('/fixture.json')).json();await __pairQA.source().attach(new Map(entries.map(([p,b])=>[p,Uint8Array.from(atob(b),c=>c.charCodeAt(0))])),'Reviewed scripted pair practice');await __pairQA.source().open('sourcePairedBattle');});
 assert.match(await page.locator('#sourceContent').innerText(),/Scripted pair campaign/);
 await screenshot('rocket-pair-01-open.png');
 await page.locator('#rocketPairActors').setInputFiles({name:'trio.zip',mimeType:'application/zip',buffer:Buffer.from(zip)});await page.waitForSelector('#rocketPairPreview img[alt="Meowth native first frame"]');
 await screenshot('rocket-pair-02-import.png');
 await page.locator('[data-rocket-level="0,2"]').fill('16');
 await tap('#rocketPairQueue');assert.deepEqual((await queued()).levels,ROCKET_PAIR_STAGES.map(s=>s.levels));
 await page.evaluate(()=>__pairQA.undo());assert.equal(await queued(),null);await page.evaluate(()=>__pairQA.redo());assert.equal((await queued()).levels[0][0],16);
 await page.evaluate(()=>__pairQA.persist());await page.reload({waitUntil:'commit',timeout:60000});await ready();if(await page.locator('#closeDialog').isVisible())await page.locator('#closeDialog').click();assert.equal((await queued()).levels[0][0],16);
 await page.evaluate(()=>__pairQA.source().open('sourcePairedBattle'));
 await page.locator('[data-rocket-level="3,2"]').evaluate(e=>e.scrollIntoView({block:'center'}));await screenshot('rocket-pair-03-teams.png');
 await tap('#sourceReviewQuick');const dl=page.waitForEvent('download');await tap('#sourceExport');const result=await readSourceZip(new Uint8Array(fs.readFileSync(await(await dl).path())));
 const expected=applyRocketPairCampaign(files,files,'pokeemerald',{sourceRocketPairCampaign:{version:1,actors:await importRocketPairActors(zip),levels:ROCKET_PAIR_STAGES.map(s=>s.levels)}});
 for(const[k,b]of expected){assert.ok(result.has(k),k);assert.ok(Buffer.from(result.get(k)).equals(Buffer.from(b)),k);}
 assert.match(sourceText(result.get('src/data/trainers_pikayellow.party')),/TRAINER_PY_STUDIO_HIDEOUT_PAIR/);
 await screenshot('rocket-pair-04-review.png');assert.deepEqual(errors,[]);
 console.log('PASS: actual 412px pair campaign import, three actor previews, all four levels, queue undo/redo, cold reopen and byte-exact source ZIP export.');
}finally{await browser?.close();server.close();}
