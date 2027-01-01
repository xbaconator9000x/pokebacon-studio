import test from 'node:test';import assert from 'node:assert/strict';
import {trainerPreviewMap,trainerSightEndpoint,trainerPreviewOccupancy,trainerPreviewCell,trainerPreviewPath} from '../dist/source-trainer-preview.js';
import {newMap} from '../dist/model.js';
import {setMovement} from '../dist/world-model.js';
import {addFieldObject} from '../dist/field-model.js';
const source={name:'RockTunnelMagneticCave',width:8,height:8,primaryTileset:'gTileset_General',secondaryTileset:'gTileset_Cave',blocks:Array(64).fill(0x3008),events:[]},catalogue=new Map([[8,{behavior:8,label:'MB_FRLG_CAVE',encounter:1}]]),files=new Map([['data/maps/map_groups.json',new TextEncoder().encode(JSON.stringify({group_order:['group_Frlg'],group_Frlg:[source.name]}))]]);
const canvasMap=()=>{const m=newMap('Edited Magnetic Cave',8,8);m.sourceImport={name:source.name,primary:source.primaryTileset,secondary:source.secondaryTileset};return m;};
test('preview binds edited maps by original source identity even if the display name changes; no wrong copy fallback',()=>{
 const m=canvasMap(),other={...canvasMap(),sourceImport:{name:'Other',primary:source.primaryTileset,secondary:source.secondaryTileset}},p={maps:[m,other]};assert.equal(trainerPreviewMap(files,source,p,other.id),m);
 const duplicate=canvasMap();assert.equal(trainerPreviewMap(files,source,{maps:[m,duplicate]},'unknown'),null);assert.equal(trainerPreviewMap(files,source,{maps:[m,duplicate]},duplicate.id),duplicate);
 const rom={...newMap('Renamed ROM cave',8,8),rom:{bank:0,index:0,key:'0.0',originalWidth:8,originalHeight:8,originalBlocks:source.blocks.slice()}};assert.equal(trainerPreviewMap(files,source,{maps:[rom]},rom.id),rom);
 rom.rom.originalBlocks[0]=0x3009;assert.equal(trainerPreviewMap(files,source,{maps:[rom]},rom.id),null);
});
test('sight draw is cardinal and bounded by exactly the reviewed native source distance',()=>{
 const o={x:3,y:4,facing:'down'};for(const [end,ans] of [[{x:6,y:4},{facing:'right',sight:3}],[{x:1,y:4},{facing:'left',sight:2}],[{x:3,y:1},{facing:'up',sight:3}],[{x:3,y:6},{facing:'down',sight:2}],[{x:3,y:4},{facing:'down',sight:0}]])assert.deepEqual(trainerSightEndpoint(o,end),ans);
 assert.throws(()=>trainerSightEndpoint(o,{x:4,y:5}),/straight/);assert.throws(()=>trainerSightEndpoint(o,{x:3,y:0}),/at most 3/);
});
test('edited strength and ledge, collision, native events and queued trainer all appear as obstruction; sight-zero still checks approach',()=>{
 const map=canvasMap(),draft={map:source.name,x:2,y:4,facing:'right',sight:3};
 addFieldObject(map,'strength',3,4,{assetId:'boulder',name:'Strength boulder'});setMovement(map,4,4,{mode:'ledge_south',elevation:3});
 const v={...source,events:[{list:'warp_events',index:0,x:5,y:4}]},q=[{map:source.name,x:2,y:5}];
 setMovement(map,2,3,{mode:'block',elevation:3});const before=structuredClone(map),occ=trainerPreviewOccupancy(v,map,draft,q),cell=(x,y)=>trainerPreviewCell(v,catalogue,map,occ,x,y);
 const path=trainerPreviewPath(v,draft,cell);assert.deepEqual(path.map(p=>p.reason),[null,'Strength boulder','Ledge (south)','Native event']);assert.equal(cell(3,4).field.kind,'strength');assert.equal(cell(4,4).ledge,'south');assert.match(cell(2,3).reason,/Edited map/);assert.equal(cell(2,5).reason,'Queued trainer');
 assert.deepEqual(trainerPreviewPath(v,{...draft,sight:0},cell).map(p=>[p.approach,p.blocked]),[[false,false],[true,true]]);assert.equal(cell(2,4).blocked,false);assert.equal(cell(8,0).blocked,true);assert.deepEqual(map,before);
});
test('editing queued trainer excludes itself, and NPC conversion skips only its exact event',()=>{
 const map=canvasMap(),npc={list:'object_events',index:3,identity:'the exact native object',x:2,y:4},v={...source,events:[npc]},draft={map:source.name,x:2,y:4,facing:'right',sight:1,convert:{index:3,identity:npc.identity}};
 map.markers.push({id:'npc',kind:'npc',x:2,y:4,rom:{type:'npc',index:3},npc:{assetId:'npcart'}});
 const q=[{map:source.name,x:2,y:4}];const mock=trainerPreviewOccupancy(v,map,draft,q,0);assert.equal(trainerPreviewCell(v,catalogue,map,mock,2,4).blocked,false);
 const other=trainerPreviewOccupancy(v,map,{...draft,convert:{index:3,identity:'wrong'}},q,0);assert.equal(trainerPreviewCell(v,catalogue,map,other,2,4).blocked,true);
});

test('both queued trainer positions are obstacles, while editing excludes both',()=>{
 const map=canvasMap(),draft={map:source.name,x:2,y:4,facing:'up',sight:1},q=[{map:source.name,x:2,y:3,partner:{x:3,y:3}}];
 const occ=trainerPreviewOccupancy(source,map,draft,q),edit=trainerPreviewOccupancy(source,map,draft,q,0);
 for(const x of [2,3]){
  assert.equal(trainerPreviewCell(source,catalogue,map,occ,x,3).blocked,true);
  assert.equal(trainerPreviewCell(source,catalogue,map,edit,x,3).blocked,false);
 }
});
