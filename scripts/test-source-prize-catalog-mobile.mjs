import{studioQAPage}from'./qa-browser-fixture.mjs';
import{readSourceZip,sourceText}from'../dist/source-archive.js';
import{makeZip}from'../dist/zip.js';
import{applySourcePrizeCatalog}from'../dist/source-prize-catalog.js';
import fs from'node:fs';import path from'node:path';import http from'node:http';import assert from'node:assert/strict';import{createRequire}from'node:module';
const exact=process.argv[2],assets=process.argv[3],runtime=process.env.MAP_STUDIO_QA_RUNTIME;
if(!exact||!runtime)throw Error('Pass reviewed installed source and MAP_STUDIO_QA_RUNTIME; optional creator artwork ZIP.');
const {chromium}=createRequire(path.resolve(runtime,'package.json'))('playwright'),root=path.resolve('dist');
const keys=['Makefile','src/main.c','include/global.h','include/global.fieldmap.h','include/fieldmap.h','include/config/battle.h','include/constants/global.h','include/constants/flags.h','include/constants/opponents.h','include/constants/opponents_frlg.h','include/constants/opponents_hns.h','include/constants/pikayellow_campaign.h','include/constants/event_objects.h','include/constants/trainers.h','include/constants/species.h','include/constants/items.h','include/constants/tms_hms.h','data/layouts/layouts.json','data/event_scripts.s','data/pikayellow/maps/CeladonCity_GameCorner_PrizeRoom_Frlg/scripts.inc','data/maps/CeladonCity_GameCorner_hns/map.json','data/maps/RuinsOfAlph_Lab_hns/scripts.inc','data/pikayellow/maps/CinnabarIsland_PokemonLab_ExperimentRoom_Frlg/scripts.inc','data/pikayellow/maps/ViridianCity_Mart_Frlg/scripts.inc','data/maps/ViridianCity_Mart_Frlg/map.json','src/data/trainers_pikayellow.party','src/data/items.h'];
const files=new Map(keys.map(k=>[k,new Uint8Array(fs.readFileSync(path.join(exact,k)))]));
const catalogue=JSON.parse(fs.readFileSync(assets,'utf8'));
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
 const queued=()=>page.evaluate(()=>__pairQA.project().sourceEngine?.sourcePrizeCatalog||null);
 await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'commit',timeout:60000});await ready();await page.locator('#closeDialog').click();
 await page.evaluate(async()=>{const entries=await(await fetch('/fixture.json')).json();await __pairQA.source().attach(new Map(entries.map(([p,b])=>[p,Uint8Array.from(atob(b),c=>c.charCodeAt(0))])),'Reviewed Celadon prize practice');await __pairQA.source().open('sourceMarts');});
 await page.getByRole('button',{name:'Game Corner prizes',exact:true}).click();
 await screenshot('prize-catalog-01-open.png');
 await page.locator('#prizeImport').setInputFiles({name:'catalogue.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(catalogue))});
 await page.waitForFunction(n=>document.querySelectorAll('#prizeRows details').length===n,catalogue.rows.length);
 await screenshot('prize-catalog-02-import.png');
 await page.locator('#prizeRows details').first().locator('summary').click();
 await screenshot('prize-catalog-03-edit.png');
 await tap('#prizeQueue');assert.deepEqual(await queued(),catalogue);
 await page.evaluate(()=>__pairQA.undo());assert.equal(await queued(),null);await page.evaluate(()=>__pairQA.redo());assert.deepEqual(await queued(),catalogue);
 await page.evaluate(()=>__pairQA.persist());await page.reload({waitUntil:'commit',timeout:60000});await ready();if(await page.locator('#closeDialog').isVisible())await page.locator('#closeDialog').click();assert.deepEqual(await queued(),catalogue);
 await page.evaluate(()=>__pairQA.source().open('sourceMarts'));await page.getByRole('button',{name:'Game Corner prizes',exact:true}).click();
 await tap('#sourceReviewQuick');const dl=page.waitForEvent('download');await tap('#sourceExport');const result=await readSourceZip(new Uint8Array(fs.readFileSync(await(await dl).path())));
 const expected=applySourcePrizeCatalog(files,files,{sourcePrizeCatalog:catalogue});
 for(const[k,b]of expected){assert.ok(result.has(k),k);assert.ok(Buffer.from(result.get(k)).equals(Buffer.from(b)),k);}
 await screenshot('prize-catalog-04-review.png');assert.deepEqual(errors,[]);
 console.log('PASS actual 412px App: catalogue import, edit preview, queue, undo/redo, cold reopen, export exact source.');
}finally{await browser?.close();server.close();}
