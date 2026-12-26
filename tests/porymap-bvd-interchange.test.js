import test from 'node:test';
import assert from 'node:assert/strict';
import {parsePorymapBvd,encodePorymapBvd,sourceTilesetMetatiles,snapshotSourceBvdEdit,applySourceBvdEdits} from '../dist/decomp-project.js';
import {importSourceEntries,prepareSourceExport} from '../dist/source-project.js';
import {newProject,validateProject,snapshot,restore} from '../dist/model.js';
import {captureEdit,finishEdit,applyEdit} from '../dist/edit-history.js';
import {makeZip} from '../dist/zip.js';
import {readSourceZip} from '../dist/source-archive.js';
const b=s=>new TextEncoder().encode(s),pt='data/tilesets/primary/test/metatiles.bin',pa='data/tilesets/primary/test/metatile_attributes.bin',st='data/tilesets/secondary/test/metatiles.bin',sa='data/tilesets/secondary/test/metatile_attributes.bin';
function fixture(family='RSE '){
 const fr=family==='FRLG',w=fr?32:16;
 const header='#define MAPGRID_METATILE_ID_MASK 0x3ff\n#define MAPGRID_COLLISION_MASK 0xC00\n#define MAPGRID_ELEVATION_MASK 0xF000\n#define METATILE_ATTR_BEHAVIOR_MASK 0x00FF\n#define METATILE_ATTR_LAYER_MASK 0xF000\n';
 const masks='static const u32 sMetatileAttrMasks[METATILE_ATTRIBUTE_COUNT] = {\n'+['BEHAVIOR','TERRAIN','2','3','ENCOUNTER_TYPE','5','LAYER_TYPE','7'].map((k,i)=>'[METATILE_ATTRIBUTE_'+k+'] = '+['0x1ff','0x3e00','0x3c000','0xfc0000','0x07000000','0x18000000','0x60000000','0x80000000'][i]).join(',\n')+'\n};';
 return new Map([['Makefile',b('ROM_NAME = '+(fr?'pokefirered':'pokeemerald')+'\n')],['src/main.c',b('void main(void) {}')],['src/fieldmap.c',b(masks)],['include/global.h',b('')],['include/global.fieldmap.h',b(header)],['include/fieldmap.h',b('#define NUM_METATILES_IN_PRIMARY 2\n#define NUM_METATILES_TOTAL 4\n#define NUM_TILES_PER_METATILE 8\n')],['data/maps/map_groups.json',b('{"group_order":["G"],"G":["Town","Alias"]}')],['data/layouts/layouts.json',b(JSON.stringify({layouts:[{id:'LAYOUT_TOWN',width:1,height:1,primary_tileset:'gTileset_A',secondary_tileset:'gTileset_B',blockdata_filepath:'data/layouts/Town/map.bin'}]}))],['data/maps/Town/map.json',b('{"id":"MAP_TOWN","layout":"LAYOUT_TOWN"}')],['data/maps/Alias/map.json',b('{"id":"MAP_ALIAS","layout":"LAYOUT_TOWN"}')],['data/layouts/Town/map.bin',Uint8Array.of(1,0x30)],['src/data/tilesets/headers.h',b('const struct Tileset gTileset_A = { .isSecondary = FALSE, .metatiles = gMetatiles_A, .metatileAttributes = gAttrs_A, };\nconst struct Tileset gTileset_B = { .isSecondary = TRUE, .metatiles = gMetatiles_B, .metatileAttributes = gAttrs_B, };')],['src/data/tilesets/metatiles.h',b('const u16 gMetatiles_A[] = INCBIN_U16("'+pt+'");\nconst u'+w+' gAttrs_A[] = INCBIN_U'+w+'("'+pa+'");\nconst u16 gMetatiles_B[] = INCBIN_U16("'+st+'");\nconst u'+w+' gAttrs_B[] = INCBIN_U'+w+'("'+sa+'");')],[pt,Uint8Array.of(...Array(32).fill(0))],[st,Uint8Array.of(...Array(32).fill(1))],[pa,Uint8Array.of(...Array(w/4).fill(2))],[sa,Uint8Array.of(...Array(w/4).fill(3))]]);
}
test('AdvanceMap 1.92 raw RSE and FRLG pairs, little-endian count, full unknown attr bits, strict exact length',()=>{
 for(const [family,n] of [['RSE ',2],['FRLG',4]]){
  const tiles=Uint8Array.from({length:32},(_,i)=>i*7),attrs=new Uint8Array(n*2).fill(255),out=encodePorymapBvd(family,tiles,attrs);
  assert.deepEqual([...out.slice(0,4)],[2,0,0,0]);assert.deepEqual([...out.slice(-4)],[...b(family)]);
  const d=parsePorymapBvd(out);assert.deepEqual(d.tiles,tiles);assert.deepEqual(d.attributes,attrs);assert.deepEqual(encodePorymapBvd(d.family,d.tiles,d.attributes),out);
  assert.throws(()=>parsePorymapBvd(out.slice(1)),/Invalid BVD/);const bad=out.slice();bad[0]=3;assert.throws(()=>parsePorymapBvd(bad),/Invalid BVD/);
 }
});
test('both families resolve actual source bank symbols and all map owners, exact paired binary rewrite only',()=>{
 for(const family of ['RSE ','FRLG']){
  const f=fixture(family),{banks}=sourceTilesetMetatiles(f,'Town');assert.deepEqual(banks.map(x=>x.kind),['primary','secondary']);const bank=banks[1],d=parsePorymapBvd(bank.data);assert.deepEqual(bank.owners,['Town','Alias']);d.tiles[5]=0x80;d.attributes[0]=0xf3;
  const bytes=encodePorymapBvd(family,d.tiles,d.attributes);assert.throws(()=>snapshotSourceBvdEdit(bank,bytes),/Confirm/);const e=snapshotSourceBvdEdit(bank,bytes,true),out=applySourceBvdEdits(f,{tilesetBvdEdits:[e]});
  for(const [path,raw] of f)if(![st,sa].includes(path))assert.equal(out.files.get(path),raw);
  assert.deepEqual(out.files.get(st),d.tiles);assert.deepEqual(out.files.get(sa),d.attributes);assert.deepEqual(sourceTilesetMetatiles(out.files,'Alias').banks[1].data,bytes);assert.equal(f.get(st)[5],1);assert.equal(f.get(sa)[0],3);
 }
});
test('mismatch, custom masks, stale bytes, extra direct refs, duplicate targets and partial aliases refuse',()=>{
 const f=fixture(),bank=sourceTilesetMetatiles(f,'Town').banks[1],d=parsePorymapBvd(bank.data);d.tiles[0]=42;const bytes=encodePorymapBvd(d.family,d.tiles,d.attributes),e=snapshotSourceBvdEdit(bank,bytes,true),clone=(k,v)=>new Map([...f,[k,v]]);
 assert.throws(()=>snapshotSourceBvdEdit(bank,encodePorymapBvd('FRLG',d.tiles,new Uint8Array(8)),true),/same game/);
 assert.throws(()=>snapshotSourceBvdEdit(bank,encodePorymapBvd('RSE ',d.tiles.slice(0,16),new Uint8Array(2)),true),/same game/);
 assert.throws(()=>sourceTilesetMetatiles(clone('porymap.project.cfg',b('metatile_behavior_mask=0x7f\n')),'Town'),/Custom/);
 assert.throws(()=>applySourceBvdEdits(clone(st,d.tiles),{tilesetBvdEdits:[e]}),/binding, bytes or ownership/);
 assert.throws(()=>applySourceBvdEdits(clone('src/other.c',b('const u16 x[] = INCBIN_U16("'+st+'");')),{tilesetBvdEdits:[e]}),/Additional direct reference/);
 assert.throws(()=>applySourceBvdEdits(f,{tilesetBvdEdits:[e,{...e,name:'Alias'}]}),/Duplicate/);
 assert.throws(()=>sourceTilesetMetatiles(clone('include/fieldmap.h',b('#define NUM_METATILES_IN_PRIMARY 2\n#define NUM_METATILES_TOTAL 4\n#define NUM_TILES_PER_METATILE 12\n')),'Town'),/layer count/);
 const cfg=clone('porymap.project.cfg',b('metatile_attributes_size=2\nmetatile_behavior_mask=0xFF\nmetatile_layer_type_mask=0xF000\nenable_triple_layer_metatiles=0\n'));assert.equal(sourceTilesetMetatiles(cfg,'Town').banks.length,2);
});
test('real source draft history and ZIP reopen, unchanged attribute bytes kept identical on graphics-only edit',async()=>{
 const {files,settings}=await importSourceEntries(fixture(),'BVD'),p=newProject();p.sourceEngine=settings;const before=captureEdit(p),bank=sourceTilesetMetatiles(files,'Town').banks[1],d=parsePorymapBvd(bank.data);d.tiles[0]=42;const bytes=encodePorymapBvd(d.family,d.tiles,d.attributes);settings.tilesetBvdEdits=[snapshotSourceBvdEdit(bank,bytes,true)];validateProject(p);const e=finishEdit(p,before);applyEdit(p,e);assert.equal(p.sourceEngine.tilesetBvdEdits,undefined);applyEdit(p,e,true);const next=newProject();restore(next,snapshot(p));const out=prepareSourceExport(files,next.sourceEngine,next);assert.deepEqual(out.report.changes.map(x=>x.path),[st]);assert.equal(out.report.tilesetMetatiles[0].kind,'secondary');const zipped=await readSourceZip(new Uint8Array(await makeZip([...out.files]).arrayBuffer()));assert.deepEqual(sourceTilesetMetatiles(zipped,'Alias').banks[1].data,bytes);assert.deepEqual(zipped.get(sa),files.get(sa));
});
