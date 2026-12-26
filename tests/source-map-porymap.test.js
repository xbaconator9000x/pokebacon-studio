import test from 'node:test';
import assert from 'node:assert/strict';
import {sourceMapSupported,sourceMapNames,sourceMapView,snapshotSourceMapEdit,applySourceMapEdits,validateSourceMapEdits} from '../dist/decomp-project.js';
import {importSourceEntries,prepareSourceExport} from '../dist/source-project.js';
import {newProject,validateProject,snapshot,restore} from '../dist/model.js';
import {captureEdit,finishEdit,applyEdit} from '../dist/edit-history.js';
import {makeZip} from '../dist/zip.js';
import {readSourceZip} from '../dist/source-archive.js';
const b=s=>new TextEncoder().encode(s),t=b=>new TextDecoder().decode(b);
const map='data/maps/Town/map.json',bin='data/layouts/Town/map.bin',layout='data/layouts/layouts.json';
const mapText='{\r\n  "id": "MAP_TOWN", "layout": "LAYOUT_TOWN", "allow_running": true,\r\n  "custom": {"long":"a\\u0041", "scientific":1e4, "array":[null,5]},\r\n  "object_events": [{"x":1,"y":0,"script":"Event_X","flag":"FLAG_UNKNOWN","custom":3}],\r\n  "warp_events": [{"x":0,"y":1,"dest_map":"MAP_OTHER","dest_warp_id":2}],\r\n  "coord_events": [], "bg_events": []\r\n}\r\n';
function fixture(shared=false){return new Map([
 ['Makefile',b('ROM_NAME = pokeemerald\n')],['src/main.c',b('void main(void) {}')],['include/global.h',b('')],
 ['include/global.fieldmap.h',b('// data/layouts/*/map.bin\n#define MAPGRID_METATILE_ID_MASK 0x03FF // bits\n#define MAPGRID_COLLISION_MASK 0xC00\n#define MAPGRID_ELEVATION_MASK 0xF000\n')],
 ['data/maps/map_groups.json',b(JSON.stringify({group_order:['gMapGroup_A'],gMapGroup_A:shared?['Town','Alias']:['Town']}))],
 [map,b(mapText)], [layout,b(JSON.stringify({layouts:[{id:'LAYOUT_TOWN',name:'Town_Layout',width:2,height:2,primary_tileset:'gTileset_G',secondary_tileset:'gTileset_T',blockdata_filepath:bin,border_filepath:'data/layouts/Town/border.bin'}]}))],
 [bin,Uint8Array.of(1,0x30,2,0x34,2,0x30,1,0x30)], ['data/layouts/Town/border.bin',Uint8Array.of(1,0,1,0,1,0,1,0)],
 ['data/maps/Town/scripts.inc',b('Event_X:\n end\n')],
 ...(shared?[['data/maps/Alias/map.json',b('{"id":"MAP_ALIAS","layout":"LAYOUT_TOWN","object_events":[]}')]]:[])
]);}
const stage=(f)=>{const v=sourceMapView(f,'Town');const a=v.blocks.slice();a[0]=0x5402;return snapshotSourceMapEdit(v,{blocks:a,header:{...v.header,allow_running:false},events:v.events.map(e=>e.list==='object_events'?{...e,x:0,y:1}:e),allowShared:true});};
test('source-map writes are exact and leave unedited JSON formatting, unknown fields, layout and scripts untouched',()=>{const f=fixture(),v=sourceMapView(f,'Town'),edit=stage(f);assert.ok(sourceMapSupported(f));assert.deepEqual(sourceMapNames(f),['Town']);assert.equal(v.blocks[0],0x3001);assert.deepEqual(v.owners,['Town']);const out=applySourceMapEdits(f,{mapEdits:[edit]});assert.deepEqual([...out.files.get(bin)],[2,0x54,2,0x34,2,0x30,1,0x30]);assert.equal(t(out.files.get(map)),mapText.replace('"allow_running": true','"allow_running": false').replace('"x":1,"y":0','"x":0,"y":1'));assert.equal(t(f.get(map)),mapText);assert.equal(f.get(bin)[0],1);for(const[p,bytes]of f)if(![map,bin].includes(p))assert.equal(out.files.get(p),bytes,p);assert.equal(out.changedMaps[0].cells,1);assert.equal(out.changedMaps[0].events,1);assert.equal(out.changedMaps[0].flags,1);assert.equal(sourceMapView(out.files,'Town').header.allow_running,false);});
test('shared layout edit requires acknowledgement, reports all owners and rejects overlapping staged writes',()=>{const f=fixture(true),v=sourceMapView(f,'Town'),a=v.blocks.slice();a[0]=0x3401;assert.deepEqual(v.owners,['Town','Alias']);assert.throws(()=>snapshotSourceMapEdit(v,{blocks:a}),/shared/);const e=snapshotSourceMapEdit(v,{blocks:a,allowShared:true});assert.deepEqual(applySourceMapEdits(f,{mapEdits:[e]}).changedMaps[0].affectedLayoutOwners,['Town','Alias']);const alias=sourceMapView(f,'Alias'),second=snapshotSourceMapEdit(alias,{blocks:a,allowShared:true});assert.throws(()=>applySourceMapEdits(f,{mapEdits:[e,second]}),/same shared layout/);assert.deepEqual([...f.get(bin)],[1,0x30,2,0x34,2,0x30,1,0x30]);});
test('ambiguity, out-of-bounds, changed masks, malformed JSON and unverified tile IDs fail closed',()=>{const f=fixture(),e=stage(f);const mutate=(p,bytes)=>new Map([...f,[p,bytes]]);assert.throws(()=>applySourceMapEdits(mutate(bin,Uint8Array.of(2,0x30,2,0x34,2,0x30,1,0x30)),{mapEdits:[e]}),/cell changed/);assert.throws(()=>applySourceMapEdits(mutate(map,b(mapText.replace('Event_X','Event_Changed'))),{mapEdits:[e]}),/event changed/);assert.throws(()=>applySourceMapEdits(mutate(map,b(mapText.replace('"allow_running": true','"allow_running": false'))),{mapEdits:[e]}),/JSON field changed/);assert.throws(()=>applySourceMapEdits(mutate(map,b(mapText.replace('"allow_running": true','"allow_running": true,"allow_running": true'))),{mapEdits:[e]}),/ambiguous JSON/);assert.equal(sourceMapSupported(mutate('include/global.fieldmap.h',b('#define MAPGRID_METATILE_ID_MASK 0x7FF'))),false);assert.throws(()=>sourceMapView(mutate(bin,Uint8Array.of(1,0)),'Town'),/size differs/);assert.throws(()=>applySourceMapEdits(f,{mapEdits:[{...e,cells:[{...e.cells[0],after:0x3333}]}]}),/already present/);assert.throws(()=>validateSourceMapEdits({mapEdits:[{...e,cells:[{...e.cells[0],at:4}]}]}),/Invalid cell/);assert.throws(()=>applySourceMapEdits(fixture(true),{mapEdits:[e]}),/ownership changed/);assert.throws(()=>sourceMapView(f,'../Town'),/original source groups/);});
test('staged native map settings use actual project history, source export, ZIP and reimport',async()=>{const f=fixture(),{files,settings}=await importSourceEntries(f,'Source maps'),p=newProject();p.sourceEngine=settings;const before=captureEdit(p);settings.mapEdits=[stage(files)];validateProject(p);const edit=finishEdit(p,before);applyEdit(p,edit);assert.equal(p.sourceEngine.mapEdits,undefined);applyEdit(p,edit,true);assert.equal(p.sourceEngine.mapEdits.length,1);const saved=snapshot(p),next=newProject();restore(next,saved);assert.deepEqual(next.sourceEngine.mapEdits,settings.mapEdits);const out=prepareSourceExport(files,next.sourceEngine,next);assert.equal(out.report.originalMapFilesPreserved,false);assert.deepEqual(out.report.changes.map(c=>c.path).sort(),[map,bin].sort());assert.equal(out.report.sourceMaps[0].events,1);const zipped=makeZip([...out.files]),raw=await readSourceZip(new Uint8Array(await zipped.arrayBuffer()));const view=sourceMapView(raw,'Town');assert.equal(view.blocks[0],0x5402);assert.equal(view.header.allow_running,false);assert.equal(view.events.find(v=>v.list==='object_events').x,0);assert.equal(t(raw.get(map)),t(out.files.get(map)));assert.equal(t(raw.get('data/maps/Town/scripts.inc')),'Event_X:\n end\n');});

const other='data/maps/Neighbor/map.json',otherBin='data/layouts/Neighbor/map.bin';
function connectedFixture(){
 const f=fixture(),base=JSON.parse(t(f.get(layout)));base.layouts.push({id:'LAYOUT_NEIGHBOR',width:3,height:2,primary_tileset:'gTileset_G',secondary_tileset:'gTileset_T',blockdata_filepath:otherBin});
 f.set(layout,b(JSON.stringify(base)));f.set('data/maps/map_groups.json',b('{"group_order":["gMapGroup_A"],"gMapGroup_A":["Town","Neighbor"]}'));
 f.set(map,b(mapText.replace('"object_events":','"connections": [{"map":"MAP_NEIGHBOR","offset":0,"direction":"up","custom":1e5}],\r\n  "object_events":')));
 f.set(other,b('{ "id":"MAP_NEIGHBOR", "layout":"LAYOUT_NEIGHBOR", "connections":[{"direction":"down","map":"MAP_TOWN","offset":0,"keep":"a\\u0041"}],"allow_running":false }\n'));
 f.set(otherBin,new Uint8Array(12));return f;
}
function seam(f,name,offset){const v=sourceMapView(f,name);return snapshotSourceMapEdit(v,{connections:v.connections.map(c=>({...c,offset}))});}
test('mirrored Porymap source offset writes both primitive tokens atomically and composes with other map edits',()=>{
 const f=connectedFixture(),v=sourceMapView(f,'Town'),r=sourceMapView(f,'Neighbor');
 assert.deepEqual(v.connections.map(c=>[c.direction,c.targetName,c.min,c.max]),[['up','Neighbor',-2,1]]);
 assert.deepEqual(r.connections.map(c=>[c.direction,c.targetName,c.min,c.max]),[['down','Town',-1,2]]);
 const e=seam(f,'Town',-2),h=snapshotSourceMapEdit(r,{header:{allow_running:true}});
 const out=applySourceMapEdits(f,{mapEdits:[e,h]});
 assert.equal(t(out.files.get(map)),t(f.get(map)).replace('"offset":0','"offset":-2'));
 assert.equal(t(out.files.get(other)),t(f.get(other)).replace('"offset":0','"offset":2').replace('"allow_running":false','"allow_running":true'));
 assert.deepEqual(out.changedMaps[0].mirroredMaps,['Neighbor']);assert.equal(out.changedMaps[0].connections,1);
 for(const [p,bytes] of f)if(![map,other].includes(p))assert.equal(out.files.get(p),bytes,p);
 assert.equal(sourceMapView(out.files,'Town').connections[0].offset,-2);assert.equal(sourceMapView(out.files,'Neighbor').connections[0].offset,2);
 assert.equal(sourceMapView(f,'Town').connections[0].offset,0);
});
test('mirrored seams refuse gap, conflicting double edits, stale neighbor, mismatched direction and duplicate rows',()=>{
 const f=connectedFixture(),e=seam(f,'Town',1);
 assert.throws(()=>seam(f,'Town',2),/Invalid connection/);assert.throws(()=>applySourceMapEdits(f,{mapEdits:[e,seam(f,'Neighbor',-1)]}),/Conflicting mirrored/);
 for(const text of [t(f.get(other)).replace('"offset":0','"offset":1'),t(f.get(other)).replace('"direction":"down"','"direction":"left"'),t(f.get(other)).replace('}],"allow_running"','},{"direction":"down","map":"MAP_TOWN","offset":0}],"allow_running"')]){
   const m=new Map(f);m.set(other,b(text));assert.equal(sourceMapView(m,'Town').connections.length,0);assert.throws(()=>applySourceMapEdits(m,{mapEdits:[e]}),/reciprocal connection changed/);
 }
 const stale=new Map(f);stale.set(other,b(t(f.get(other)).replace('a\\u0041','different')));assert.throws(()=>applySourceMapEdits(stale,{mapEdits:[e]}),/reciprocal connection changed/);
 assert.equal(sourceMapView(f,'Town').connections[0].offset,0);
});
test('mirrored source edits survive project history, export report and reimport without binary changes',async()=>{
 const {files,settings}=await importSourceEntries(connectedFixture(),'Connected maps'),p=newProject();p.sourceEngine=settings;
 const before=captureEdit(p);settings.mapEdits=[seam(files,'Town',1)];validateProject(p);const history=finishEdit(p,before);
 applyEdit(p,history);assert.equal(p.sourceEngine.mapEdits,undefined);applyEdit(p,history,true);
 const reopened=newProject();restore(reopened,snapshot(p));const out=prepareSourceExport(files,reopened.sourceEngine,reopened);
 assert.deepEqual(out.report.changes.map(c=>c.path).sort(),[map,other].sort());assert.equal(out.report.sourceMaps[0].connections,1);
 const raw=await readSourceZip(new Uint8Array(await makeZip([...out.files]).arrayBuffer()));assert.equal(sourceMapView(raw,'Town').connections[0].offset,1);assert.equal(sourceMapView(raw,'Neighbor').connections[0].offset,-1);
 for(const path of [bin,otherBin,layout])assert.deepEqual(raw.get(path),files.get(path));
});
test('explicit native border geometry, shared consent, stale and flag guards, exact ZIP roundtrip',async()=>{
 const f=fixture(true),p='data/layouts/Town/border.bin',l=JSON.parse(t(f.get(layout)));
 Object.assign(l.layouts[0],{border_width:2,border_height:2});f.set(layout,b(JSON.stringify(l)));
 f.set(p,Uint8Array.of(1,0x34,1,0,1,0,1,0));
 const v=sourceMapView(f,'Town');assert.deepEqual(v.border.owners,['Town','Alias']);
 const borderBlocks=v.border.blocks.slice();borderBlocks[0]=0x3402;
 assert.throws(()=>snapshotSourceMapEdit(v,{borderBlocks}),/shared border/);
 const e=snapshotSourceMapEdit(v,{borderBlocks,allowSharedBorder:true});
 const out=applySourceMapEdits(f,{mapEdits:[e]});assert.deepEqual([...out.files.get(p)],[2,0x34,1,0,1,0,1,0]);
 for(const [k,x] of f)if(k!==p)assert.equal(out.files.get(k),x,k);
 const bytes=await makeZip([...out.files]).arrayBuffer();assert.equal(sourceMapView(await readSourceZip(new Uint8Array(bytes)),'Alias').border.blocks[0],0x3402);
 assert.throws(()=>applySourceMapEdits(out.files,{mapEdits:[e]}),/border changed/);
 assert.throws(()=>applySourceMapEdits(f,{mapEdits:[{...e,border:{...e.border,cells:[{...e.border.cells[0],after:2}]}}]}),/unsupported metatile or flags/);
});
