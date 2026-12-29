import test from'node:test';import assert from'node:assert/strict';
import{validateNativeMapPlan,prepareNativeMapPlan,applyNativeMapPlan}from'../dist/source-native-map-plan.js';
import{validateSourceMapAdditions}from'../dist/source-map-additions.js';
const S='data/tilesets/secondary/pallet_town_frlg/',paths=['data/layouts/PalletTown_Frlg/map.bin','data/maps/PalletTown_Frlg/map.json',S+'metatile_attributes.bin',S+'metatiles.bin',S+'tiles.png'];
const q={format:'pokebacon-native-map-art-plan-v1',map:'PalletTown_Frlg',sourceRom:'0'.repeat(64),files:paths.map(path=>({path,before:0,after:0,bytes:'AA=='})),cells:[{at:12,before:0x3001,after:0x32e5}],moves:[{localId:7,from:[28,13],to:[28,11]}]};
test('reviewed source-map plan accepts native map/art files only; arbitrary paths, duplicate and invalid cells refused',()=>{
 assert.doesNotThrow(()=>validateNativeMapPlan(q));for(const v of [{...q,map:'AnyMap'},{...q,files:[...q.files,{path:'src/event_data.c',before:0,after:0,bytes:'AA=='}]},{...q,cells:[q.cells[0],q.cells[0]]},{...q,moves:[{localId:4,from:[28,13],to:[28,11]}]},{...q,files:q.files.slice(0,4)}])assert.throws(()=>validateNativeMapPlan(v),/Native map conversion/);
 const a={version:1,pairs:[],objects:[],roaming:[]};assert.doesNotThrow(()=>validateSourceMapAdditions({sourceMapAdditions:{...a,nativePlans:[q]}}));assert.throws(()=>validateSourceMapAdditions({sourceMapAdditions:{...a,nativePlans:[q,q]}}),/one reviewed/);
});
test('unchecked/stale native source plan refuses before touching source',async()=>{const f=new Map([[paths[0],new Uint8Array([0,0])]]),before=structuredClone(f);assert.throws(()=>applyNativeMapPlan(f,q),/Source changed/);await assert.rejects(()=>prepareNativeMapPlan(f,q),/Source changed/);assert.deepEqual(f,before);});


test('native plan art cannot be applied after a cold restore or unreviewed JSON edit; exact private fixture is optional', {skip:!process.env.PB_NATIVE_MAP_PLAN_FIXTURE||!process.env.PB_NATIVE_MAP_PLAN_JSON||!process.env.PB_NATIVE_MAP_PLAN_EXPECTED_ROOT},async()=>{
 const {readFileSync}=await import('node:fs');const {readSourceZip}=await import('../dist/source-archive.js');const {importSourceEntries,prepareSourceExport,prepareSourceNativeMapPlans}=await import('../dist/source-project.js');const {newProject}=await import('../dist/model.js');const {crc32}=await import('../dist/zip.js');const {prepareNativeMapPlan}=await import('../dist/source-native-map-plan.js');
 const raw=await readSourceZip(new Uint8Array(readFileSync(process.env.PB_NATIVE_MAP_PLAN_FIXTURE))),{files,settings}=await importSourceEntries(raw,'Reviewed map practice'),p=newProject('Plan review'),q=JSON.parse(readFileSync(process.env.PB_NATIVE_MAP_PLAN_JSON,'utf8'));
 assert.equal(settings.engine,'pokeemerald');settings.sourceMapAdditions={version:1,pairs:[],objects:[],roaming:[],nativePlans:[q]};
 assert.throws(()=>prepareSourceExport(files,settings,p),/Review the native map conversion again/);
 await prepareSourceNativeMapPlans(files,settings,p);const out=prepareSourceExport(files,settings,p);assert.equal(out.report.changes.length,7);assert.equal(out.report.originalMapFilesPreserved,false);for(const e of q.files)assert.deepEqual(out.files.get(e.path),new Uint8Array(readFileSync(process.env.PB_NATIVE_MAP_PLAN_EXPECTED_ROOT+'/'+e.path)),e.path);
 // A forged saved plan reuses the exact reviewed base and recomputes the
 // after-CRC for a different PNG, but cannot bypass decoded prefix review.
 const bad=structuredClone(q),e=bad.files.find(x=>x.path.endsWith('/tiles.png')),wrong=files.get('data/tilesets/primary/general_frlg/tiles.png');e.bytes=Array.from(wrong).map(n=>String.fromCharCode(n)).join('');e.bytes=btoa(e.bytes);e.after=crc32(wrong);assert.throws(()=>applyNativeMapPlan(files,bad),/Review the native map conversion again/);await assert.rejects(()=>prepareNativeMapPlan(files,bad),/Original shared graphics changed|native tile capacity/);
 // A successful review survives a clone of the exact plan, not a changed plan.
 assert.deepEqual(applyNativeMapPlan(files,structuredClone(q)).get(q.files[0].path),out.files.get(q.files[0].path));assert.throws(()=>validateNativeMapPlan({...q,unexpected:'x'}),/Invalid reviewed map plan fields/);
});
