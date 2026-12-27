import test from 'node:test';
import assert from 'node:assert/strict';
import {sourceMapSupported,sourceMapNames,sourceMapView,sourceMapObjectDuplicate,snapshotSourceMapEdit,applySourceMapEdits,validateSourceMapEdits} from '../dist/decomp-project.js';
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
test('existing event elevation and object movement bounds roundtrip exactly with stale and absent field refusal',async()=>{
 const f=fixture(),original=mapText.replace('"script":"Event_X"','"elevation":3,"movement_range_x":1,"movement_range_y":2,"script":"Event_X"').replace('"dest_map":"MAP_OTHER"','"elevation":0,"dest_map":"MAP_OTHER"');
 f.set(map,b(original));const v=sourceMapView(f,'Town'),[o,w]=v.events;
 assert.deepEqual(o.properties,{elevation:3,movement_range_x:1,movement_range_y:2});assert.deepEqual(w.properties,{elevation:0});
 const e=snapshotSourceMapEdit(v,{events:[{...o,properties:{...o.properties,elevation:4,movement_range_x:15}},{...w,properties:{elevation:3}}]});
 assert.equal(e.events.length,2);assert.equal(e.events[0].beforeX,e.events[0].afterX);
 const out=applySourceMapEdits(f,{mapEdits:[e]});assert.equal(t(out.files.get(map)),original.replace('"elevation":3,"movement_range_x":1','"elevation":4,"movement_range_x":15').replace('"elevation":0,"dest_map"','"elevation":3,"dest_map"'));
 for(const [p,bytes]of f)if(p!==map)assert.equal(out.files.get(p),bytes);
 assert.throws(()=>snapshotSourceMapEdit(v,{events:[o,{...w,properties:{elevation:3,movement_range_x:7}}]}),/Cannot add/);
 const bad=structuredClone(e);bad.events[0].fields[0].after=16;assert.throws(()=>applySourceMapEdits(f,{mapEdits:[bad]}),/Invalid event property/);
 const stale=new Map(f);stale.set(map,b(original.replace('"movement_range_y":2','"movement_range_y":3')));assert.throws(()=>applySourceMapEdits(stale,{mapEdits:[e]}),/Original event changed/);
 const forged=structuredClone(e);forged.events[0].fields[0].before=0;assert.throws(()=>applySourceMapEdits(f,{mapEdits:[forged]}),/Original event property changed/);
 const {files,settings}=await importSourceEntries(f,'event props');const p=newProject();p.sourceEngine=settings;const before=captureEdit(p);settings.mapEdits=[e];validateProject(p);const change=finishEdit(p,before);applyEdit(p,change);assert.equal(p.sourceEngine.mapEdits,undefined);applyEdit(p,change,true);const next=newProject();restore(next,snapshot(p));const zipped=await readSourceZip(new Uint8Array(await makeZip([...prepareSourceExport(files,next.sourceEngine,next).files]).arrayBuffer()));assert.deepEqual(sourceMapView(zipped,'Town').events.map(x=>x.properties),[{elevation:4,movement_range_x:15,movement_range_y:2},{elevation:3}]);
});

test('source bucket uses cardinal adjacency and selective masks, preserves other bits and queues exact bytes',async()=>{
 const {fillSourceMap}=await import('../dist/decomp-project.js'),f=fixture(),v=sourceMapView(f,'Town'),original=v.blocks.slice();
 const connected=fillSourceMap(v,original,0,2,{field:'metatile',region:'connected'});
 assert.deepEqual(connected,{blocks:[0x3002,0x3402,0x3002,0x3001],changed:1});
 const all=fillSourceMap(v,original,0,2,{field:'metatile',region:'all'});
 assert.deepEqual(all,{blocks:[0x3002,0x3402,0x3002,0x3002],changed:2});
 assert.deepEqual(fillSourceMap(v,original,0,0x0800,{field:'collision'}),{blocks:[0x3801,0x3402,0x3802,0x3801],changed:3});
 assert.deepEqual(fillSourceMap(v,original,0,0x9000,{field:'elevation'}),{blocks:[0x9001,0x9402,0x9002,0x9001],changed:4});
 assert.deepEqual(fillSourceMap(v,original,0,0x6402,{field:'block',region:'all'}),{blocks:[0x6402,0x3402,0x3002,0x6402],changed:2});
 assert.deepEqual(fillSourceMap(v,original,0,1),{blocks:original,changed:0});
 assert.deepEqual(v.blocks,original);
 const e=snapshotSourceMapEdit(v,{blocks:all.blocks});const out=applySourceMapEdits(f,{mapEdits:[e]});
 assert.deepEqual(sourceMapView(out.files,'Town').blocks,all.blocks);
 for(const [path,bytes] of f)if(path!==bin)assert.equal(out.files.get(path),bytes,path);
 assert.throws(()=>fillSourceMap(v,original,0,999),/original layout/);
 assert.throws(()=>fillSourceMap(v,original,4,1),/Invalid/);
 assert.throws(()=>fillSourceMap(v,[0,1],0,1),/Invalid/);
 assert.throws(()=>fillSourceMap(v,original,0,1,{field:'constructor'}),/Invalid/);
 assert.throws(()=>fillSourceMap(v,original,0,1,{region:'diagonal'}),/Invalid/);
 const shared=sourceMapView(fixture(true),'Town');assert.throws(()=>snapshotSourceMapEdit(shared,{blocks:all.blocks}),/shared/);
});

test('rectangle transforms preserve complete native cells, snapshot overlaps and refuse unsafe bounds',async()=>{
 const {transformSourceRectangle}=await import('../dist/decomp-project.js');
 const view={width:4,height:3,blocks:[0x1001,0x2402,0x3803,0x4c04,0x5005,0x6406,0x7807,0x8c08,0x9009,0xa40a,0xb80b,0xcc0c]},b=view.blocks;
 const op=(operation,extra={})=>transformSourceRectangle(view,b,{x:0,y:0,width:2,height:2,operation,...extra});
 assert.deepEqual(op('copy',{dx:1,dy:1}).blocks,[0x1001,0x2402,0x3803,0x4c04,0x5005,0x1001,0x2402,0x8c08,0x9009,0x5005,0x6406,0xcc0c]);
 assert.deepEqual(op('move',{dx:1,dy:1,fill:0xb80b}).blocks,[0xb80b,0xb80b,0x3803,0x4c04,0xb80b,0x1001,0x2402,0x8c08,0x9009,0x5005,0x6406,0xcc0c]);
 assert.deepEqual(op('mirror-x').blocks.slice(0,6),[0x2402,0x1001,0x3803,0x4c04,0x6406,0x5005]);
 assert.deepEqual(op('mirror-y').blocks.slice(0,6),[0x5005,0x6406,0x3803,0x4c04,0x1001,0x2402]);
 assert.deepEqual(op('rotate-180').blocks.slice(0,6),[0x6406,0x5005,0x3803,0x4c04,0x2402,0x1001]);
 assert.deepEqual(op('rotate-cw').blocks.slice(0,6),[0x5005,0x1001,0x3803,0x4c04,0x6406,0x2402]);
 assert.deepEqual(op('rotate-ccw').blocks.slice(0,6),[0x2402,0x6406,0x3803,0x4c04,0x1001,0x5005]);
 assert.equal(op('move',{dx:0,dy:0,fill:0x1001}).changed,0);
 assert.throws(()=>op('copy',{dx:3,dy:1}),/beyond/);assert.throws(()=>op('rotate-cw',{width:3}),/square/);assert.throws(()=>op('move',{dx:1,dy:1,fill:1023}),/fill cell/);
 const dirty=b.slice();dirty[0]=0x3ff;assert.throws(()=>transformSourceRectangle(view,dirty,{x:0,y:0,width:2,height:2,operation:'mirror-x'}),/unsupported metatile/);
 assert.equal(b[0],0x1001);
});
test('native map rectangle changes keep shared-review, source undo/reopen and binary-only export guarantees',async()=>{
 const {transformSourceRectangle}=await import('../dist/decomp-project.js');
 const {files,settings}=await importSourceEntries(fixture(true),'Rectangles'),p=newProject();p.sourceEngine=settings;
 const view=sourceMapView(files,'Town'),op=transformSourceRectangle(view,view.blocks,{x:0,y:0,width:2,height:2,operation:'rotate-cw'});
 assert.deepEqual(op.blocks,[0x3002,0x3001,0x3001,0x3402]);
 assert.throws(()=>snapshotSourceMapEdit(view,{blocks:op.blocks}),/shared/);
 const before=captureEdit(p);settings.mapEdits=[snapshotSourceMapEdit(view,{blocks:op.blocks,allowShared:true})];validateProject(p);
 const edit=finishEdit(p,before);applyEdit(p,edit);assert.equal(p.sourceEngine.mapEdits,undefined);applyEdit(p,edit,true);
 const next=newProject();restore(next,snapshot(p));const out=prepareSourceExport(files,next.sourceEngine,next);
 assert.deepEqual(out.report.changes.map(c=>c.path),[bin]);
 const raw=await readSourceZip(new Uint8Array(await makeZip([...out.files]).arrayBuffer()));
 assert.deepEqual(sourceMapView(raw,'Alias').blocks,op.blocks);assert.equal(t(raw.get(map)),mapText);assert.equal(t(raw.get('data/maps/Town/scripts.inc')),t(files.get('data/maps/Town/scripts.inc')));
});

test('create a native reciprocal connection atomically, preserve other rows and null/array source format',async()=>{
 const {sourceMapConnectionCandidate}=await import('../dist/decomp-project.js');
 const f=connectedFixture(), original=t(f.get(map)), neighbor=t(f.get(other));
 f.set(other,b(neighbor.replace('"connections":[{"direction":"down","map":"MAP_TOWN","offset":0,"keep":"a\\u0041"}]','"connections":null')));
 // Do not duplicate an already present direction, even if its mirror is absent.
 assert.throws(()=>sourceMapConnectionCandidate(f,'Town','Neighbor','up',0),/edge is already occupied/);
 const c=sourceMapConnectionCandidate(f,'Town','Neighbor','left',1);
 const v=sourceMapView(f,'Town'),e=snapshotSourceMapEdit(v,{newConnection:c,header:{...v.header,allow_running:false}});
 const out=applySourceMapEdits(f,{mapEdits:[e]});
 assert.equal(t(out.files.get(map)),original.replace('"allow_running": true','"allow_running": false').replace('"custom":1e5}]','"custom":1e5},{"map":"MAP_NEIGHBOR","offset":1,"direction":"left"}]'));
 assert.equal(t(out.files.get(other)),t(f.get(other)).replace('"connections":null','"connections":[{"map":"MAP_TOWN","offset":-1,"direction":"right"}]'));
 assert.deepEqual(out.changedMaps[0].mirroredMaps,['Neighbor']);
 assert.equal(out.changedMaps[0].connections,1);
 assert.deepEqual(sourceMapView(out.files,'Town').connections.map(x=>x.offset),[1]);
 assert.deepEqual(sourceMapView(out.files,'Neighbor').connections.map(x=>x.offset),[-1]);
 for(const [p,bytes] of f)if(p!==map&&p!==other)assert.equal(out.files.get(p),bytes,p);
 const duplicate=snapshotSourceMapEdit(sourceMapView(f,'Neighbor'),{newConnection:sourceMapConnectionCandidate(f,'Neighbor','Town','right',-1)});
 assert.throws(()=>applySourceMapEdits(f,{mapEdits:[e,duplicate]}),/only one new/);
 assert.throws(()=>applySourceMapEdits(out.files,{mapEdits:[e]}),/occupied/);
 assert.throws(()=>sourceMapConnectionCandidate(f,'Town','Neighbor','left',2),/overlap/);
 assert.throws(()=>sourceMapConnectionCandidate(f,'Town','Town','left',0),/another map/);
 assert.throws(()=>sourceMapConnectionCandidate(f,'Town','Neighbor','constructor',0),/cardinal/);
 const forged=structuredClone(e);forged.newConnection.width=3;assert.throws(()=>applySourceMapEdits(f,{mapEdits:[forged]}),/layout changed/);
 const settings=(await importSourceEntries(f,'New reciprocal routes')).settings,p=newProject();p.sourceEngine=settings;
 const before=captureEdit(p);settings.mapEdits=[e];validateProject(p);const history=finishEdit(p,before);applyEdit(p,history);assert.equal(p.sourceEngine.mapEdits,undefined);applyEdit(p,history,true);
 const next=newProject();restore(next,snapshot(p));
 const zipped=await readSourceZip(new Uint8Array(await makeZip([...prepareSourceExport(f,next.sourceEngine,next).files]).arrayBuffer()));assert.equal(sourceMapView(zipped,'Neighbor').connections[0].offset,-1);
});

test('remove exactly one existing reciprocal pair; preserve neighboring native rows and refuse ambiguity',async()=>{
 const f=connectedFixture(),original=t(f.get(map)),neighbor=t(f.get(other));
 const edit=()=>snapshotSourceMapEdit(sourceMapView(f,'Town'),{removeConnectionIndex:0});
 assert.throws(()=>applySourceMapEdits(f,{mapEdits:[edit()]}),/unknown metadata/);
 f.set(map,b(original.replace(',"custom":1e5','')));
 f.set(other,b(neighbor.replace(',"keep":"a\\u0041"','')));
 const one=edit(),single=applySourceMapEdits(f,{mapEdits:[one]});
 const external=new Map(f);external.set(other,b(t(f.get(other)).replace('{','{"connections_no_include":true,')));assert.throws(()=>applySourceMapEdits(external,{mapEdits:[one]}),/externally managed/);
 assert.equal(t(single.files.get(map)),t(f.get(map)).replace('{"map":"MAP_NEIGHBOR","offset":0,"direction":"up"}',''));
 assert.equal(t(single.files.get(other)),t(f.get(other)).replace('{"direction":"down","map":"MAP_TOWN","offset":0}',''));
 assert.equal(single.changedMaps[0].connections,1);
 const before=t(f.get(map)).replace('"connections": [','"connections": [{"map":"MAP_UNKNOWN","direction":"dive","offset":0,"custom":1e4},').replace('"direction":"up"}]','"direction":"up"},{"map":"MAP_UNKNOWN","direction":"emerge","offset":0}]');
 f.set(map,b(before));const e=snapshotSourceMapEdit(sourceMapView(f,'Town'),{removeConnectionIndex:1,header:{allow_running:false}});
 const out=applySourceMapEdits(f,{mapEdits:[e]});
 assert.equal(t(out.files.get(map)),before.replace('{"map":"MAP_NEIGHBOR","offset":0,"direction":"up"},','').replace('"allow_running": true','"allow_running": false'));
 for(const [p,x] of f)if(p!==map&&p!==other)assert.equal(out.files.get(p),x);
 assert.throws(()=>applySourceMapEdits(out.files,{mapEdits:[e]}),/reciprocal connection changed/);
 const otherEdit=snapshotSourceMapEdit(sourceMapView(f,'Neighbor'),{removeConnectionIndex:0});assert.throws(()=>applySourceMapEdits(f,{mapEdits:[e,otherEdit]}),/one structural/);
 const shifted=seam(f,'Neighbor',1);assert.throws(()=>applySourceMapEdits(f,{mapEdits:[e,shifted]}),/Conflicting JSON/);
 const bad=structuredClone(e);bad.removedConnection.targetIndex=1;assert.throws(()=>applySourceMapEdits(f,{mapEdits:[bad]}),/reciprocal connection changed/);
 const {settings}=await importSourceEntries(f,'Connection removal');const p=newProject();p.sourceEngine=settings;const snap=captureEdit(p);settings.mapEdits=[e];validateProject(p);const history=finishEdit(p,snap);applyEdit(p,history);assert.equal(p.sourceEngine.mapEdits,undefined);applyEdit(p,history,true);const next=newProject();restore(next,snapshot(p));const zipped=await readSourceZip(new Uint8Array(await makeZip([...prepareSourceExport(f,next.sourceEngine,next).files]).arrayBuffer()));assert.equal(sourceMapView(zipped,'Neighbor').connections.length,0);
});

test('native warp destination review changes only reviewed tokens, preserves target return routes and stale guards',async()=>{
 const {sourceMapWarpTargets}=await import('../dist/decomp-project.js'),f=connectedFixture();
 f.set(map,b(t(f.get(map)).replace('"dest_map":"MAP_OTHER","dest_warp_id":2','"dest_map":"MAP_NEIGHBOR","dest_warp_id":"0"')));
 f.set(other,b(t(f.get(other)).replace('"allow_running":false','"warp_events":[{"x":0,"y":0,"dest_map":"MAP_TOWN","dest_warp_id":"0"},{"x":2,"y":1,"dest_map":"MAP_TOWN","dest_warp_id":"1","custom":1e5}],"allow_running":false')));
 const [a,z]=sourceMapWarpTargets(f,'Town',0,'Neighbor');assert.equal(a.returns,true);assert.equal(z.returns,false);assert.deepEqual([z.targetIndex,z.x,z.y],[1,2,1]);
 const v=sourceMapView(f,'Town'),e=snapshotSourceMapEdit(v,{warpDestinations:[z]});
 const out=applySourceMapEdits(f,{mapEdits:[e]});
 assert.equal(t(out.files.get(map)),t(f.get(map)).replace('"dest_warp_id":"0"','"dest_warp_id":"1"'));
 for(const [p,x] of f)if(p!==map)assert.equal(out.files.get(p),x,p);
 assert.equal(out.changedMaps[0].warpDestinations,1);
 assert.throws(()=>applySourceMapEdits(out.files,{mapEdits:[e]}),/warp changed/);
 const stale=new Map(f);stale.set(other,b(t(f.get(other)).replace('"custom":1e5','"custom":1e6')));assert.throws(()=>applySourceMapEdits(stale,{mapEdits:[e]}),/warp changed/);
 const dynamic=new Map(f);dynamic.set(map,b(t(f.get(map)).replace('"dest_warp_id":"0"','"dest_warp_id":"WARP_ID_DYNAMIC"')));assert.throws(()=>sourceMapWarpTargets(dynamic,'Town',0,'Neighbor'),/fixed native warp/);
 const empty=new Map(f);empty.set(other,b(t(f.get(other)).replace('"x":2','"x":3')));assert.equal(sourceMapWarpTargets(empty,'Town',0,'Neighbor').length,1);
 const target=sourceMapView(f,'Neighbor'),editLanding=snapshotSourceMapEdit(target,{events:target.events.map(x=>x.list==='warp_events'&&x.index===1?{...x,x:1}:x)});
 assert.throws(()=>applySourceMapEdits(f,{mapEdits:[e,editLanding]}),/Destination warp also/);
 const {settings}=await importSourceEntries(f,'Warp routes'),p=newProject();p.sourceEngine=settings;const snap=captureEdit(p);settings.mapEdits=[e];validateProject(p);const history=finishEdit(p,snap);applyEdit(p,history);assert.equal(p.sourceEngine.mapEdits,undefined);applyEdit(p,history,true);
 const next=newProject();restore(next,snapshot(p));const zipped=await readSourceZip(new Uint8Array(await makeZip([...prepareSourceExport(f,next.sourceEngine,next).files]).arrayBuffer()));assert.equal(sourceMapView(zipped,'Town').events.find(v=>v.list==='warp_events').warp.index,'1');
});

test('reciprocal native warp pair rewrites only the reviewed endpoints, with repair-only and conflict guards',async()=>{
 const {sourceMapWarpTargets}=await import('../dist/decomp-project.js'),f=connectedFixture();
 f.set(map,b(t(f.get(map)).replace('"dest_map":"MAP_OTHER","dest_warp_id":2}','"dest_map":"MAP_NEIGHBOR","dest_warp_id":"0"},{"x":1,"y":1,"dest_map":"MAP_NEIGHBOR","dest_warp_id":"1"}')));
 f.set(other,b(t(f.get(other)).replace('"allow_running":false','"warp_events":[{"x":0,"y":0,"dest_map":"MAP_TOWN","dest_warp_id":0},{"x":2,"y":1,"dest_map":"MAP_TOWN","dest_warp_id":1,"custom":1e5}],"allow_running":false')));
 const pair=(files=f)=>{const w=sourceMapWarpTargets(files,'Town',0,'Neighbor').find(x=>x.targetIndex===1);return snapshotSourceMapEdit(sourceMapView(files,'Town'),{warpDestinations:[{...w,reciprocal:true}]});};
 const e=pair(),out=applySourceMapEdits(f,{mapEdits:[e]});
 assert.equal(t(out.files.get(map)),t(f.get(map)).replace('"dest_warp_id":"0"','"dest_warp_id":"1"'));
 assert.equal(t(out.files.get(other)),t(f.get(other)).replace('"dest_warp_id":1,"custom"','"dest_warp_id":0,"custom"'));
 for(const [p,bytes] of f)if(p!==map&&p!==other)assert.equal(out.files.get(p),bytes,p);
 assert.deepEqual(out.changedMaps[0].reciprocalWarps,[{sourceIndex:0,targetName:'Neighbor',targetIndex:1}]);
 assert.equal(sourceMapWarpTargets(out.files,'Town',0,'Neighbor').find(x=>x.targetIndex===1).returns,true);
 const repair=new Map(f);repair.set(map,out.files.get(map));assert.deepEqual([...applySourceMapEdits(repair,{mapEdits:[pair(repair)]}).files.get(map)], [...repair.get(map)]);assert.deepEqual([...applySourceMapEdits(repair,{mapEdits:[pair(repair)]}).files.get(other)],[...out.files.get(other)]);
 const reverse=sourceMapWarpTargets(f,'Neighbor',1,'Town').find(x=>x.targetIndex===0);
 const conflict=snapshotSourceMapEdit(sourceMapView(f,'Neighbor'),{warpDestinations:[reverse]});assert.throws(()=>applySourceMapEdits(f,{mapEdits:[e,conflict]}),/same endpoint/);
 const third=sourceMapWarpTargets(f,'Town',1,'Neighbor').find(x=>x.targetIndex===0);
 const otherPair=snapshotSourceMapEdit(sourceMapView(f,'Town'),{warpDestinations:[{...third,reciprocal:true}]});
 assert.throws(()=>applySourceMapEdits(f,{mapEdits:[e,otherPair]}),/Invalid saved map binding/);
 const dynamic=new Map(f);dynamic.set(other,b(t(f.get(other)).replace('"dest_warp_id":1,"custom"','"dest_warp_id":"WARP_ID_DYNAMIC","custom"')));
 assert.throws(()=>applySourceMapEdits(dynamic,{mapEdits:[pair(dynamic)]}),/fixed native warp/);
 const moved=snapshotSourceMapEdit(sourceMapView(f,'Town'),{events:sourceMapView(f,'Town').events.map(v=>v.list==='warp_events'&&v.index===0?{...v,x:1}:v),warpDestinations:e.warpDestinations});assert.throws(()=>applySourceMapEdits(f,{mapEdits:[moved]}),/Paired source landing/);
 const {settings}=await importSourceEntries(f,'Reciprocal warp pair'),p=newProject();p.sourceEngine=settings;const snap=captureEdit(p);settings.mapEdits=[e];validateProject(p);const history=finishEdit(p,snap);applyEdit(p,history);assert.equal(p.sourceEngine.mapEdits,undefined);applyEdit(p,history,true);const next=newProject();restore(next,snapshot(p));const zipped=await readSourceZip(new Uint8Array(await makeZip([...prepareSourceExport(f,next.sourceEngine,next).files]).arrayBuffer()));assert.deepEqual(sourceMapView(zipped,'Neighbor').events.find(v=>v.list==='warp_events'&&v.index===1).warp,{map:'MAP_TOWN',index:0});
});

test('native coordinate trigger comparison is 16-bit, preserves representation and unrelated bytes, and refuses symbolic/weather rows',async()=>{
 const f=fixture();const trigger='{"type":"trigger","x":0,"y":0,"elevation":3,"var":"VAR_STATE","var_value":"1","script":"Event_X","opaque":1e4}';
 const weather='{"type":"weather","x":1,"y":1,"elevation":0,"weather":"WEATHER_RAIN","var_value":"2"}';
 const dynamic=trigger.replace('"var_value":"1"','"var_value":"MY_CONSTANT"');
 const numeric=trigger.replace('"var_value":"1"','"var_value":1');
 f.set(map,b(mapText.replace('"coord_events": []','"coord_events": ['+[trigger,weather,dynamic,numeric].join(',')+']')));
 const v=sourceMapView(f,'Town'),rows=v.events.filter(x=>x.list==='coord_events');
 assert.deepEqual(rows.map(x=>x.properties.var_value),['1',undefined,undefined,1]);
 const changes=(s,n)=>v.events.map(e=>e.list==='coord_events'&&e.index===s?{...e,properties:{...e.properties,var_value:n}}:e);
 assert.throws(()=>snapshotSourceMapEdit(v,{events:changes(0,'65536')}),/Invalid event property/);
 assert.throws(()=>snapshotSourceMapEdit(v,{events:changes(0,2)}),/Invalid event property/);
 assert.throws(()=>snapshotSourceMapEdit(v,{events:changes(1,'3')}),/Cannot add event property/);
 const e=snapshotSourceMapEdit(v,{events:changes(0,'65535')});
 const result=applySourceMapEdits(f,{mapEdits:[e]});
 assert.equal(t(result.files.get(map)),t(f.get(map)).replace('"var_value":"1"','"var_value":"65535"'));
 assert.deepEqual([...f].filter(([k,v])=>t(v)!==t(result.files.get(k))).map(([k])=>k),[map]);
 const altered=new Map(f);altered.set(map,b(t(f.get(map)).replace('"var":"VAR_STATE"','"var":"VAR_OTHER"')));
 assert.throws(()=>applySourceMapEdits(altered,{mapEdits:[e]}),/Original event changed/);
 const {settings}=await importSourceEntries(f,'Coordinate trigger'),p=newProject();p.sourceEngine=settings;const before=captureEdit(p);settings.mapEdits=[e];validateProject(p);const history=finishEdit(p,before);applyEdit(p,history);assert.equal(p.sourceEngine.mapEdits,undefined);applyEdit(p,history,true);
 const next=newProject();restore(next,snapshot(p));const zipped=await readSourceZip(new Uint8Array(await makeZip([...prepareSourceExport(f,next.sourceEngine,next).files]).arrayBuffer()));
 assert.equal(sourceMapView(zipped,'Town').events.find(x=>x.list==='coord_events'&&x.index===0).properties.var_value,'65535');
});

test('native NPC duplicate appends a unique numeric ID and retains original JSON and script bytes',async()=>{
 const f=fixture(),donor='{"local_id":"LOCALID_TOWN_NPC","graphics_id":"OBJ_EVENT_GFX_BOY","x":1,"y":0,"elevation":3,"movement_type":"MOVEMENT_TYPE_FACE_DOWN","movement_range_x":0,"movement_range_y":0,"trainer_type":"TRAINER_TYPE_NONE","trainer_sight_or_berry_tree_id":"0","script":"Event_X","flag":"0"}';
 f.set(map,b(mapText.replace('{"x":1,"y":0,"script":"Event_X","flag":"FLAG_UNKNOWN","custom":3}',donor)));
 f.set('include/constants/global.h',b('#define OBJECT_EVENT_TEMPLATES_COUNT 64\n'));
 f.set('data/event_scripts.s',b('\t.include "data/maps/Town/scripts.inc"\n'));
 f.set('data/maps/Town/scripts.inc',b('Event_X::\n\tmsgbox Text_X, MSGBOX_NPC\n\tend\n'));
 const d=sourceMapObjectDuplicate(f,'Town',0,0,0);assert.equal(d.localId,2);
 const e=snapshotSourceMapEdit(sourceMapView(f,'Town'),{objectDuplicate:d});
 const result=applySourceMapEdits(f,{mapEdits:[e]});assert.equal(result.changedMaps[0].objectDuplicate,2);
 const out=JSON.parse(t(result.files.get(map))),old=JSON.parse(t(f.get(map)));
 assert.deepEqual(out.object_events[0],old.object_events[0]);assert.deepEqual(out.object_events[1],{...JSON.parse(d.objectRow),x:0,y:0});assert.equal(out.object_events[1].local_id,undefined);
 assert.equal(t(result.files.get(map)),t(f.get(map)).replace(donor,donor+','+d.objectRow));
 assert.deepEqual([...f].filter(([k,v])=>t(v)!==t(result.files.get(k))).map(([k])=>k),[map]);
 assert.throws(()=>sourceMapObjectDuplicate(f,'Town',0,1,0),/already contains an event/);
 const bad=new Map(f);bad.set('include/constants/global.h',b('#define OBJECT_EVENT_TEMPLATES_COUNT 1\n'));assert.throws(()=>sourceMapObjectDuplicate(bad,'Town',0,0,0),/capacity/);
 const stale=new Map(f);stale.set('data/maps/Town/scripts.inc',b('Event_X::\n setflag FLAG_X\n end\n'));assert.throws(()=>applySourceMapEdits(stale,{mapEdits:[e]}),/plain NPC message/);
 const forged=structuredClone(e);forged.objectDuplicate.objectRow='{"x":0,"y":0}';assert.throws(()=>applySourceMapEdits(f,{mapEdits:[forged]}),/changed/);
 const wrong=new Map(f);wrong.set(map,b(t(f.get(map)).replace('"flag":"0"','"flag":"FLAG_HIDDEN"')));assert.throws(()=>sourceMapObjectDuplicate(wrong,'Town',0,0,0),/ordinary NPCs/);
 const alias=new Map(f);alias.set('data/maps/map_groups.json',b(JSON.stringify({group_order:['gMapGroup_A'],gMapGroup_A:['Town','Alias']})));alias.set('data/maps/Alias/map.json',b('{"id":"MAP_ALIAS","layout":"LAYOUT_TOWN","shared_events_map":"Town"}'));assert.throws(()=>sourceMapObjectDuplicate(alias,'Town',0,0,0),/share this object list/);
 const edited=sourceMapView(f,'Town');const newBlocks=edited.blocks.slice();newBlocks[0]^=0x400;assert.throws(()=>snapshotSourceMapEdit(edited,{objectDuplicate:d,blocks:newBlocks}),/conflicting local changes/);
 const blocked=new Map(f);const cells=Uint8Array.from(f.get(bin));cells[1]|=4;blocked.set(bin,cells);assert.throws(()=>sourceMapObjectDuplicate(blocked,'Town',0,0,0),/passable/);
 const {settings}=await importSourceEntries(f,'NPC duplicate'),p=newProject();p.sourceEngine=settings;const before=captureEdit(p);settings.mapEdits=[e];validateProject(p);const history=finishEdit(p,before);applyEdit(p,history);assert.equal(p.sourceEngine.mapEdits,undefined);applyEdit(p,history,true);
 const next=newProject();restore(next,snapshot(p));const zipped=await readSourceZip(new Uint8Array(await makeZip([...prepareSourceExport(f,next.sourceEngine,next).files]).arrayBuffer()));assert.equal(sourceMapView(zipped,'Town').events.filter(x=>x.list==='object_events').length,2);
});
