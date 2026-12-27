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
test('static source tile rendering honors native index, flip and upper transparency with actual source files',async()=>{
 const {sourceMapArtwork,renderSourceMetatile}=await import('../dist/decomp-project.js'),{spritePNG}=await import('../dist/source-assets.js');
 const f=fixture(),enc=b,dec=x=>new TextDecoder().decode(x);
 const colors=['#000000','#ff0000','#00ff00',...Array(13).fill('#000000')],primary='data/tilesets/primary/test',secondary='data/tilesets/secondary/test';
 const sheet=new Uint8Array(16*8);for(let y=0;y<8;y++){sheet[y*16]=1;sheet[y*16+8]=2;}
 const sheets=[{width:16,height:8,pixels:sheet},{width:16,height:8,pixels:sheet}];
 const rgb=[[0,0,0],[255,0,0],[0,255,0],...Array(13).fill([0,0,0])];
 const art=renderSourceMetatile([0x400,0,0,0,1,0,0,0],sheets,new Map([[0,rgb]]),2);
 assert.deepEqual([...art.slice(0,4)],[0,255,0,255]);assert.deepEqual([...art.slice(7*4,8*4)],[255,0,0,255]);
 f.set('include/fieldmap.h',enc(dec(f.get('include/fieldmap.h'))+'#define NUM_TILES_IN_PRIMARY 2\n#define NUM_TILES_TOTAL 1024\n#define NUM_PALS_IN_PRIMARY 1\n#define NUM_PALS_TOTAL 2\n'));
 f.set('src/data/tilesets/headers.h',enc(dec(f.get('src/data/tilesets/headers.h')).replace('.isSecondary = FALSE,','.isSecondary = FALSE, .tiles = gPixels_A, .palettes = gPal_A,').replace('.isSecondary = TRUE,','.isSecondary = TRUE, .tiles = gPixels_B, .palettes = gPal_B,')));
 f.set('src/data/tilesets/graphics.h',enc('const u32 gPixels_A[] = INCGFX_U32("'+primary+'/tiles.png", ".4bpp");\nconst u32 gPixels_B[] = INCGFX_U32("'+secondary+'/tiles.png", ".4bpp");\nconst u16 gPal_A[][16] = { INCGFX_U16("'+primary+'/00.pal", ".gbapal"), };\nconst u16 gPal_B[][16] = { INCGFX_U16("'+secondary+'/00.pal", ".gbapal"), INCGFX_U16("'+secondary+'/01.pal", ".gbapal"), };'));
 const pal=enc('JASC-PAL\r\n0100\r\n16\r\n'+rgb.map(x=>x.join(' ')).join('\r\n')+'\r\n');
 for(const p of [primary,secondary]){f.set(p+'/tiles.png',spritePNG(sheet,16,8,colors));f.set(p+'/00.pal',pal);}f.set(secondary+'/01.pal',pal);
 const raw=new Uint8Array(32);const v=new DataView(raw.buffer);[0x400,0,0,0,1,0,0,0].forEach((x,i)=>v.setUint16(16+2*i,x,true));f.set(pt,raw);
 const out=await sourceMapArtwork(f,'Town',[1]);assert.deepEqual(out.get(1),art);assert.equal(f.get(pt),raw);
 await assert.rejects(sourceMapArtwork(f,'Town',[5]),/outside/);
 const gp='src/data/tilesets/graphics.h',direct=dec(f.get(gp));
 f.set('data/layouts/layouts.json',enc(dec(f.get('data/layouts/layouts.json')).replace('gTileset_A','gTileset_General')));
 f.set('src/data/tilesets/headers.h',enc(dec(f.get('src/data/tilesets/headers.h')).replace('gTileset_A','gTileset_General').replace('gPixels_A','gTilesetTiles_General').replace('gPal_A','gTilesetPalettes_General')));
 const split=direct.split('\n');f.set(gp,enc([split[1],split[3]].join('\n')));
 const general=enc([split[0].replace('gPixels_A','gTilesetTiles_General'),split[2].replace('gPal_A','ALIGNED(4) gTilesetPalettes_General')].join('\n'));
 f.set('src/graphics.c',general);
 const before=new Map(f);
 assert.deepEqual((await sourceMapArtwork(f,'Town',[1])).get(1),art);
 for(const [path,bytes] of before)assert.equal(f.get(path),bytes);
 const partial=raw.slice();new DataView(partial.buffer).setUint16(0,0xf000,true);f.set(pt,partial);
 await assert.rejects(sourceMapArtwork(f,'Town',[0,1]),/missing source/);
 assert.deepEqual([...await sourceMapArtwork(f,'Town',[0,1],{allowUnavailable:true})],[[1,art]]);
 await assert.rejects(sourceMapArtwork(f,'Town',[5],{allowUnavailable:true}),/outside/);
 f.set(pt,raw);
 f.set(gp,general);
 await assert.rejects(sourceMapArtwork(f,'Town',[1]),/Unsupported native source graphic declaration/);
 f.set(gp,before.get(gp));

 f.delete(primary+'/tiles.png');await assert.rejects(sourceMapArtwork(f,'Town',[1]),/indexed PNG/);
});
test('native per-metatile attribute fields preserve unknown bits, original graphics and adjacent attributes',async()=>{
 const {sourceMetatileAttributeFields,editSourceMetatileAttributes}=await import('../dist/decomp-project.js');
 for(const family of ['RSE ','FRLG']){
  const f=fixture(family),key='include/constants/metatile_behaviors.h';
  f.set(key,b('enum { MB_NORMAL, MB_TALL_GRASS = 2, MB_LONG_GRASS, NUM_METATILE_BEHAVIORS };'));
  const initial=sourceTilesetMetatiles(f,'Town').banks[1];assert.deepEqual(initial.behaviorLabels,[{value:0,name:'MB_NORMAL'},{value:2,name:'MB_TALL_GRASS'},{value:3,name:'MB_LONG_GRASS'}]);
  const d=parsePorymapBvd(initial.data),v=new DataView(d.attributes.buffer),fr=family==='FRLG',raw=fr?0xbda6012a:0x1a7f;
  if(fr)v.setUint32(0,raw,true);else v.setUint16(0,raw,true);
  f.set(sa,d.attributes);
  const bank=sourceTilesetMetatiles(f,'Town').banks[1],fields=sourceMetatileAttributeFields(bank.data,0);
  assert.equal(fields.raw,raw);assert.equal(fields.fields.length,fr?4:2);
  const changes=fr?{behavior:2,terrain:3,encounter:1,layer:2}:{behavior:2,layer:2};
  const edited=editSourceMetatileAttributes(bank.data,0,changes),after=sourceMetatileAttributeFields(edited,0),mask=fields.fields.reduce((n,f)=>n|f.mask,0);
  assert.equal((after.raw&~mask)>>>0,(raw&~mask)>>>0);
  assert.deepEqual(Object.fromEntries(after.fields.map(f=>[f.key,f.value])),changes);
  assert.deepEqual(parsePorymapBvd(edited).tiles,bank.tiles);assert.equal(sourceMetatileAttributeFields(edited,1).raw,sourceMetatileAttributeFields(bank.data,1).raw);
  assert.throws(()=>editSourceMetatileAttributes(bank.data,0,{layer:3}),/Invalid layer/);
  assert.throws(()=>editSourceMetatileAttributes(bank.data,0,{invented:1}),/Unknown/);
  assert.throws(()=>editSourceMetatileAttributes(bank.data,2,{behavior:1}),/existing/);
  const e=snapshotSourceBvdEdit(bank,edited,true),out=applySourceBvdEdits(f,{tilesetBvdEdits:[e]});
  assert.deepEqual([...f].filter(([p,v])=>out.files.get(p)!==v).map(([p])=>p),[sa]);assert.deepEqual(sourceTilesetMetatiles(out.files,'Alias').banks[1].data,edited);
 }
});
test('native individual field edit composes with BVD graphics import through existing project history and source ZIP',async()=>{
 const {sourceMetatileAttributeFields,editSourceMetatileAttributes}=await import('../dist/decomp-project.js');
 const {files,settings}=await importSourceEntries(fixture(),'Field editor'),p=newProject();p.sourceEngine=settings;const before=captureEdit(p),bank=sourceTilesetMetatiles(files,'Town').banks[1],d=parsePorymapBvd(bank.data);
 d.tiles[5]=42;const imported=encodePorymapBvd(d.family,d.tiles,d.attributes),local=editSourceMetatileAttributes(imported,1,{behavior:5,layer:2});
 assert.equal(parsePorymapBvd(local).tiles[5],42);settings.tilesetBvdEdits=[snapshotSourceBvdEdit(bank,local,true)];validateProject(p);const e=finishEdit(p,before);applyEdit(p,e);assert.equal(p.sourceEngine.tilesetBvdEdits,undefined);applyEdit(p,e,true);
 const next=newProject();restore(next,snapshot(p));const out=prepareSourceExport(files,next.sourceEngine,next);const zip=await readSourceZip(new Uint8Array(await makeZip([...out.files]).arrayBuffer()));
 assert.deepEqual(sourceTilesetMetatiles(zip,'Alias').banks[1].data,local);assert.deepEqual(out.report.changes.map(c=>c.path).sort(),[st,sa].sort());
 assert.equal(sourceMetatileAttributeFields(local,1).raw,0x2305);
});
test('native FireRed reserved empty layout slots remain untouched and do not block attribute editing',async()=>{
 const {editSourceMetatileAttributes}=await import('../dist/decomp-project.js'),f=fixture('FRLG'),p='data/layouts/layouts.json',j=JSON.parse(new TextDecoder().decode(f.get(p)));
 j.layouts.unshift({});j.layouts.push({});const raw=b(JSON.stringify(j));f.set(p,raw);
 const bank=sourceTilesetMetatiles(f,'Town').banks[1],edited=editSourceMetatileAttributes(bank.data,0,{behavior:3,layer:2}),out=applySourceBvdEdits(f,{tilesetBvdEdits:[snapshotSourceBvdEdit(bank,edited,true)]});
 assert.equal(out.files.get(p),raw);assert.deepEqual(sourceTilesetMetatiles(out.files,'Alias').banks[1].data,edited);
 const invalid=new Map(f);j.layouts.push({width:1});invalid.set(p,b(JSON.stringify(j)));assert.throws(()=>sourceTilesetMetatiles(invalid,'Town'),/Ambiguous layout IDs/);
});
test('native metatile usage resolves bank identity, alias layouts, standalone borders and unique physical cells',async()=>{
 const {sourceMetatileUsage}=await import('../dist/decomp-project.js'),f=fixture(),lp='data/layouts/layouts.json',j=JSON.parse(new TextDecoder().decode(f.get(lp))),orig=j.layouts[0];
 const p='data/layouts/Town/map.bin',border='data/layouts/Town/border.bin',stand='data/layouts/Standalone/map.bin',other='data/layouts/Other/map.bin';
 const h='src/data/tilesets/headers.h';f.set(h,b(new TextDecoder().decode(f.get(h))+'\nconst struct Tileset gTileset_BAlias = { .isSecondary = TRUE, .metatiles = gMetatiles_B, .metatileAttributes = gAttrs_B, };'));
 Object.assign(orig,{width:2,height:1,border_filepath:border,border_width:2,border_height:1});f.set(p,Uint8Array.of(2,0x30,3,0x34));f.set(border,Uint8Array.of(2,0,2,0x40));
 j.layouts.push({...orig,id:'LAYOUT_ALIAS_STANDALONE',secondary_tileset:'gTileset_BAlias'}, {...orig,id:'LAYOUT_STANDALONE',blockdata_filepath:stand,secondary_tileset:'gTileset_BAlias'}, {...orig,id:'LAYOUT_OTHER',blockdata_filepath:other,secondary_tileset:'gTileset_Unrelated'});
 f.set(lp,b(JSON.stringify(j)));f.set(stand,Uint8Array.of(2,0x50,3,0));f.set(other,Uint8Array.of(2,0,2,0));
 const report=sourceMetatileUsage(f,'Town','secondary',0);assert.equal(report.globalId,2);assert.deepEqual(report.aliases,['gTileset_B','gTileset_BAlias']);assert.equal(report.count,4);assert.equal(report.scannedLayouts,3);assert.equal(report.scannedFiles,3);assert.equal(report.scannedCells,6);assert.deepEqual(report.used,[0,1]);assert.deepEqual(report.unused,[]);
 assert.deepEqual(report.rows[0].maps,['Town','Alias']);assert.deepEqual(report.rows[0].map.matches,[{x:0,y:0}]);assert.equal(report.rows[1].map.shared,true);assert.deepEqual(report.rows[1].maps,[]);assert.equal(report.rows[2].border.shared,true);assert.equal(report.problems.length,0);
 const primary=sourceMetatileUsage(f,'Town','primary',1);assert.equal(primary.count,0);assert.deepEqual(primary.unused,[0,1]);
 assert.throws(()=>sourceMetatileUsage(f,'Town','secondary',2),/verified bank/);
 const missing=new Map(f);missing.delete(stand);const partial=sourceMetatileUsage(missing,'Town','secondary',0);assert.equal(partial.unused,null);assert.equal(partial.problems[0].layout,'LAYOUT_STANDALONE');
});
test('metatile usage reports queued source grid edits without mutating original bytes',async()=>{
 const {sourceMetatileUsage,sourceMapView,snapshotSourceMapEdit,applySourceMapEdits}=await import('../dist/decomp-project.js'),f=fixture();
 const p='data/layouts/Town/map.bin';f.set(p,Uint8Array.of(0,0));const lp='data/layouts/layouts.json',j=JSON.parse(new TextDecoder().decode(f.get(lp)));j.layouts[0].width=2;f.set(lp,b(JSON.stringify(j)));f.set(p,Uint8Array.of(0,0,1,0));
 const v=sourceMapView(f,'Town'),blocks=v.blocks.slice();blocks[0]=1;const e=snapshotSourceMapEdit(v,{blocks,allowShared:true}),out=applySourceMapEdits(f,{mapEdits:[e]});
 assert.equal(sourceMetatileUsage(f,'Town','primary',1).count,1);const r=sourceMetatileUsage(out.files,'Town','primary',1);assert.equal(r.count,2);assert.deepEqual(r.unused,[0]);assert.deepEqual([...f.get(p)],[0,0,1,0]);
});
