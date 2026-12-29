import test from 'node:test';
import assert from 'node:assert/strict';
import {validateSourceBerryPatch,applySourceBerryPatch,prepareSourceBerryPatchArt} from '../dist/source-berry-patch.js';
import{validateSourceMapAdditions}from'../dist/source-map-additions.js';
const q={map:'PalletTown_Frlg',x:17,y:17,types:['ORAN','CHERI','PECHA','CHESTO'],art:{target:'A'.repeat(6828),donor:'A'.repeat(856)}};
test('berry garden settings preserve four distinct types; no arbitrary map, duplicate, coordinates or malformed art',()=>{
 assert.doesNotThrow(()=>validateSourceBerryPatch(q));
 for(const v of [{...q,map:'AnotherMap'},{...q,x:0},{...q,y:0},{...q,types:['ORAN','ORAN','PECHA','CHESTO']},{...q,types:['ORAN','CHERI','PECHA','LUM']},{...q,art:{target:'bad',donor:'bad'}}])assert.throws(()=>validateSourceBerryPatch(v),/Berry patch/);
 const a={version:1,pairs:[],objects:[],roaming:[]};assert.doesNotThrow(()=>validateSourceMapAdditions({sourceMapAdditions:a}));assert.doesNotThrow(()=>validateSourceMapAdditions({sourceMapAdditions:{...a,berries:[q]}}));assert.throws(()=>validateSourceMapAdditions({sourceMapAdditions:{...a,berries:[q,q]}}),/one reviewed/);
});
test('unreviewed source and art are refused before mutation',async()=>{
 const f=new Map([['include/constants/berry.h',new Uint8Array([1,2,3])]]),before=structuredClone(f);
 assert.throws(()=>applySourceBerryPatch(f,q),/Native profile differs/);await assert.rejects(()=>prepareSourceBerryPatchArt(f),/Native profile differs/);assert.deepEqual(f,before);
});


test('berry garden participates in the main source export and offline cache',async()=>{
 const {readFileSync}=await import('node:fs');const project=readFileSync(new URL('../dist/gba-source-project.js',import.meta.url),'utf8'),ui=readFileSync(new URL('../dist/source-map-additions-ui.js',import.meta.url),'utf8'),sw=readFileSync(new URL('../dist/sw.js',import.meta.url),'utf8');
 assert.match(project,/berries:s\.sourceMapAdditions\.berries\.length/);assert.match(ui,/Plant a native berry garden/);assert.match(sw,/source-berry-patch\.js/);
});
test('optional reviewed complete berry fixture matches native-tested source export', {skip:!process.env.PB_BERRY_SOURCE_FIXTURE||!process.env.PB_BERRY_EXPECTED_ROOT},async()=>{
 const {readFileSync}=await import('node:fs');const {readSourceZip}=await import('../dist/source-archive.js');const {importSourceEntries,prepareSourceExport}=await import('../dist/source-project.js');const {newProject}=await import('../dist/model.js');
 const raw=await readSourceZip(new Uint8Array(readFileSync(process.env.PB_BERRY_SOURCE_FIXTURE))),{files,settings}=await importSourceEntries(raw,'Berry practice');assert.equal(settings.engine,'pokeemerald');const p=newProject('Berry export check'),art=await prepareSourceBerryPatchArt(files);settings.sourceMapAdditions={version:1,pairs:[],objects:[],roaming:[],berries:[{...q,art}]};const out=prepareSourceExport(files,settings,p);assert.equal(out.report.changes.length,12);for(const row of out.report.changes){assert.deepEqual(out.files.get(row.path),new Uint8Array(readFileSync(process.env.PB_BERRY_EXPECTED_ROOT+'/'+row.path)),row.path);}assert.match(JSON.stringify(out.report),/"berries":1/);
});
