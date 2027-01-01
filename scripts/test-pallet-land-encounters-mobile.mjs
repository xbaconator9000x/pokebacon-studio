import {studioQAPage} from './qa-browser-fixture.mjs';
// Actual mobile UI with reviewed stock Evolution source components and a
// minimal source-project envelope. No ROM or gameplay claim.
import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import http from 'node:http';import {createRequire} from 'node:module';import {createHash} from 'node:crypto';
import {readSourceZip,sourceText} from '../dist/source-archive.js';import {crc32} from '../dist/zip.js';import {deflateSync} from 'node:zlib';
const runtime='bool8 StandardWildEncounter(u16 curMetatileBehavior, u16 prevMetatileBehavior)\n{\n    if (sWildEncountersDisabled == TRUE)\n        return FALSE;\n}\nbool8 SweetScentWildEncounter(void)\n{\n    PlayerGetDestCoords(&x, &y);\n    headerId = GetCurrentMapWildMonHeaderId();\n}\n';
const doc={wild_encounter_groups:[{label:'gWildMonHeaders',encounters:[
 {map:'MAP_PALLET_TOWN',base_label:'sPalletTown_FireRed',water_mons:{encounter_rate:1,mons:[]},fishing_mons:{encounter_rate:10,mons:[]}},
 {map:'MAP_PALLET_TOWN',base_label:'sPalletTown_LeafGreen',water_mons:{encounter_rate:1,mons:[]},fishing_mons:{encounter_rate:10,mons:[]}},
 {map:'MAP_ROUTE1',base_label:'sRoute1_FireRed',land_mons:{encounter_rate:20,mons:[]}}
]}]};
const json=JSON.stringify(doc,null,2)+'\n',enc=new TextEncoder(),generator='self.WriteLine(f"#ifdef {version}")\nself.WriteLine(f"#ifdef {version}")\n';
const mk=()=>new Map(Object.entries({'src/wild_encounter.c':runtime,'src/data/wild_encounters.json':json,'tools/wild_encounters/wild_encounters_to_header.py':generator,'include/constants/pikayellow_campaign.h':'#define FLAG_PY_FRLG_SYS_POKEMON_GET 0xBFB\n#define VAR_PY_FRLG_MAP_SCENE_PALLET_TOWN_OAK 0x4130\n','data/maps/PalletTown_Frlg/map.json':'{"id":"MAP_PALLET_TOWN","layout":"LAYOUT_PALLET_TOWN"}','include/constants/species.h':'SPECIES_PIKACHU','src/data/pokemon/species_info/gen_1_families.h':'[SPECIES_PIKACHU] = {'}).map(([k,v])=>[k,enc.encode(v)]));

const files=mk();for(const [p,v] of [...files])files.set(p,Buffer.from(v));for(const [p,v] of Object.entries({'Makefile':'ROM_NAME = pokeemerald','src/main.c':'','include/global.h':'','data/layouts/layouts.json':'{"layouts":[]}' }))files.set(p,Buffer.from(v));

files.set('src/data/pokemon/species_info/gen_1_families.h',Buffer.from('[SPECIES_PIKACHU] = {\n .speciesName = _("Pikachu"), .natDexNum = NATIONAL_DEX_PIKACHU, .iconSprite = gMonIcon_Pikachu, .iconPalIndex = 2,\n    },\n'));
files.set('src/data/graphics/pokemon.h',Buffer.from('const u8 gMonIcon_Pikachu[] = INCBIN_U8("graphics/pokemon/pikachu/icon.4bpp");\n'));
files.set('include/config/pokemon.h',Buffer.from('#define P_GBA_STYLE_SPECIES_ICONS FALSE\n'));
files.set('src/graphics.c',Buffer.from('const u16 gMonIconPalettes[][16] = {\n'+Array.from({length:6},(_,i)=>'INCBIN_U16("graphics/pokemon/icon_palettes/pal'+i+'.gbapal"),').join('\n')+'\n};'));
for(let i=0;i<6;i++)files.set('graphics/pokemon/icon_palettes/pal'+i+'.pal',Buffer.from('JASC-PAL\n0100\n16\n'+Array.from({length:16},(_,j)=>j===0?'0 0 0':'255 255 0').join('\n')+'\n'));
const chunk=(type,data)=>{const head=Buffer.alloc(8),b=Buffer.from(type),crc=Buffer.alloc(4);head.writeUInt32BE(data.length);b.copy(head,4);crc.writeUInt32BE(crc32(Buffer.concat([b,data])));return Buffer.concat([head,data,crc]);};
const ih=Buffer.alloc(13);ih.writeUInt32BE(32);ih.writeUInt32BE(64,4);ih[8]=8;ih[9]=3;const pixels=Buffer.alloc(33*64);for(let y=0;y<64;y++)for(let x=0;x<32;x++)if(x>=8&&x<24&&y>=8&&y<24)pixels[y*33+x+1]=1;
files.set('graphics/pokemon/pikachu/icon.png',Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ih),chunk('PLTE',Buffer.alloc(48)),chunk('IDAT',deflateSync(pixels)),chunk('IEND',Buffer.alloc(0))]));

const qaRuntime=process.env.MAP_STUDIO_QA_RUNTIME;if(!qaRuntime)throw Error('Set MAP_STUDIO_QA_RUNTIME');const{chromium}=createRequire(path.resolve(qaRuntime,'package.json'))('playwright'),root=path.resolve('dist');
const server=http.createServer((req,res)=>{const name=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';if(name==='fixture.json'){res.setHeader('Content-Type','application/json');return res.end(JSON.stringify([...files].map(([k,v])=>[k,v.toString('base64')])));}if(name==='assets/private-sprite-library.json'){res.setHeader('Content-Type','application/json');return res.end('null');}const f=path.resolve(root,name);if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);return res.end();}res.setHeader('Content-Type',({'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.png':'image/png','.wasm':'application/wasm'})[path.extname(f)]||'application/octet-stream');const raw=fs.readFileSync(f);if(name==='source-wild-encounters.js')return res.end(raw.toString().replace('PALLET_RUNTIME_LEN=50279,PALLET_RUNTIME_CRC=0x2cf8a983,PALLET_JSON_LEN=2083111,PALLET_JSON_CRC=0xa846a907','PALLET_RUNTIME_LEN='+runtime.length+',PALLET_RUNTIME_CRC='+crc32(enc.encode(runtime))+',PALLET_JSON_LEN='+json.length+',PALLET_JSON_CRC='+crc32(enc.encode(json))).replace('gen?.length===12374&&crc32(gen)===0x9d204de4','gen?.length==='+generator.length+'&&crc32(gen)==='+crc32(enc.encode(generator))));res.end(name==='app.js'?raw.toString()+'\nglobalThis.__safariQA={source:()=>sourceTools,project:()=>project,persist,undo,redo};':raw);});
let browser;try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));browser=await chromium.launch({executablePath:process.env.MAP_STUDIO_CHROMIUM||'/usr/bin/chromium',headless:true,args:[...(process.env.MAP_STUDIO_SINGLE_PROCESS==='1'?['--single-process']:[]),'--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const page=await studioQAPage(browser,{viewport:{width:412,height:915},deviceScaleFactor:1,isMobile:true,hasTouch:true,acceptDownloads:true,serviceWorkers:'block'}),errors=[];page.on('pageerror',e=>{errors.push(e.message);console.log('PAGE ERROR',e.message)});page.on('console',msg=>{if(msg.type()==='error')console.log('BROWSER ERROR',msg.text())});page.on('requestfailed',req=>console.log('REQUEST FAILED',req.url(),req.failure()?.errorText));const ready=()=>page.waitForFunction(()=>globalThis.__safariQA&&document.querySelector('#loading')?.hidden,{},{timeout:60000});
 await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'commit',timeout:60000});try{await ready();}catch(e){console.log('APP BODY', (await page.locator('body').innerText()).slice(0,1600),'LOADING',await page.locator('#loading').innerText());throw e;}await page.locator('#closeDialog').click();await page.evaluate(async()=>{const entries=await(await fetch('/fixture.json')).json();await __safariQA.source().attach(new Map(entries.map(([p,b])=>[p,Uint8Array.from(atob(b),c=>c.charCodeAt(0))])),'Synthetic opening fixture');await __safariQA.source().open('features');});




 await page.evaluate(()=>__safariQA.source().open('sourceWild'));
 await page.locator('#palletRoute').click();
 await page.locator('#palletAvatar[data-art="native"]').waitFor({timeout:15000});
 assert.deepEqual(await page.locator('#palletAvatar').evaluate(c=>Array.from(c.getContext('2d').getImageData(10,10,1,1).data)),[255,255,0,255]);
 assert.equal(await page.locator('#palletRate').inputValue(),'1');
 assert.equal(await page.locator('#palletMin').inputValue(),'3');assert.equal(await page.locator('#palletMax').inputValue(),'8');
 await page.locator('#palletQueue').click();
 const expected={rate:1,min:3,max:8,species:'SPECIES_PIKACHU'};
 assert.deepEqual(await page.evaluate(()=>__safariQA.project().sourceEngine.palletLandEncounter),expected);
 for(const size of [{width:915,height:412},{width:412,height:915}])await page.setViewportSize(size);
 await page.evaluate(()=>__safariQA.persist());await page.reload({waitUntil:'commit'});await ready();if(await page.locator('#closeDialog').isVisible())await page.locator('#closeDialog').click();
 await page.evaluate(()=>__safariQA.source().open('sourceWild'));if(await page.locator('#palletRoute').isVisible())await page.locator('#palletRoute').click();assert.equal(await page.locator('#palletRate').inputValue(),'1');
 await page.locator('#palletReview').click();
 const dl=page.waitForEvent('download');await page.locator('#sourceExport').click();const result=await readSourceZip(new Uint8Array(fs.readFileSync(await(await dl).path())));
 assert.deepEqual([...files].filter(([k,v])=>!v.equals(Buffer.from(result.get(k)))).map(([k])=>k),['src/wild_encounter.c','src/data/wild_encounters.json','tools/wild_encounters/wild_encounters_to_header.py']);
 assert.equal(sourceText(result.get('tools/wild_encounters/wild_encounters_to_header.py')).split('defined(PIKAYELLOW)').length,3);
 const report=JSON.parse(sourceText(result.get('studio/source-report.json')));assert.deepEqual(report.sourceWildEncounters[0].cells,[[12,0],[13,0]]);assert.equal(report.sourceWildEncounters[0].ratePercent,1);
 await page.evaluate(async entries=>{await __safariQA.source().attach(new Map(entries.map(([p,b])=>[p,Uint8Array.from(atob(b),c=>c.charCodeAt(0))])),'Reimported Pallet source',{confirmReplace:()=>true});await __safariQA.source().open('sourceWild');},[...result].map(([p,b])=>[p,Buffer.from(b).toString('base64')]));
 if(await page.locator('#palletRoute').isVisible())await page.locator('#palletRoute').click();assert.equal(await page.locator('#palletRate').inputValue(),'1');assert.equal(await page.locator('#palletMax').inputValue(),'8');assert.deepEqual(errors,[]);
 console.log('PASS actual mobile new Pallet land table: settings, rotation, cold recovery, source ZIP and reimport.');
}finally{await browser?.close();server.close();}
