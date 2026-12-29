import test from 'node:test';import assert from 'node:assert/strict';
import {sourceLayerCloneCandidate,sourceSouthExitCloneCandidate,sourceNonAnimatedDoorwayCloneCandidate,applySourceLayerClones,sourceMapView,snapshotSourceMapEdit,applySourceMapEdits,validateSourceLayerClones,paintSourceMapBrush,sampleSourceMapBrush} from '../dist/decomp-project.js';
import {sourceMetatileFixture} from '../scripts/synthetic-source-metatile-banks.mjs';
import {newProject,validateProject,snapshot,restore} from '../dist/model.js';import {captureEdit,finishEdit,applyEdit} from '../dist/edit-history.js';
const tp='data/tilesets/secondary/synthetic/metatiles.bin',ap='data/tilesets/secondary/synthetic/metatile_attributes.bin',bp='data/layouts/EarlyTown/map.bin';
const enc=s=>new TextEncoder().encode(s),str=x=>new TextDecoder().decode(x);
function fixture(){const f=sourceMetatileFixture();const edit=(p,fn)=>f.set(p,enc(fn(str(f.get(p)))));edit('src/data/tilesets/headers.h',s=>s.replaceAll('gTileset_Secondary','gTileset_Lab_Frlg'));edit('data/layouts/layouts.json',s=>s.replaceAll('gTileset_Secondary','gTileset_Lab_Frlg').replace('"layout_version":"emerald"','"layout_version":"hns"'));edit('include/global.fieldmap.h',s=>s+'#define METATILE_ATTR_LAYER_MASK 0xF000\n');edit('src/fieldmap.c',s=>s+'\nif (gMapHeader.mapLayout->secondaryTileset == &gTileset_Lab_Frlg) { attribute = attributes[metatile]; attribute = (attribute & METATILE_ATTR_BEHAVIOR_MASK) | ((attribute & METATILE_ATTR_LAYER_MASK) << (METATILE_ATTR_LAYER_SHIFT_FRLG - METATILE_ATTR_LAYER_SHIFT)); }\n');f.set(ap,Uint8Array.of(0x1d,0x20,0x09,0,0x23,0));f.set(tp,Uint8Array.from({length:48},(_,i)=>i));f.set(bp,Uint8Array.of(128,0x36,129,0x32,130,0x32,1,0x30));return f;}
test('compact mixed lab copies append exact art and alter layer only, then ordinary brush edits target cell only',()=>{
 const f=fixture(),name='EarlyTown',clone=sourceLayerCloneCandidate(f,name,640,1),settings={sourceLayerClones:[clone.edit]};assert.equal(clone.id,643);const copied=applySourceLayerClones(f,settings);assert.deepEqual(copied.get(tp).slice(0,48),f.get(tp));assert.deepEqual(copied.get(tp).slice(48),f.get(tp).slice(0,16));assert.deepEqual([...copied.get(ap)],[0x1d,0x20,9,0,0x23,0,0x1d,0x10]);
 const view=sourceMapView(copied,name),blocks=view.blocks.slice(),brush=sampleSourceMapBrush(view,clone.id);blocks[0]=paintSourceMapBrush(view,blocks[0],brush);assert.equal(blocks[0],0x3600|643&1023);settings.mapEdits=[snapshotSourceMapEdit(view,{blocks})];const final=applySourceMapEdits(f,settings).files;assert.deepEqual(final.get(bp),Uint8Array.of(131,0x36,129,0x32,130,0x32,1,0x30));assert.deepEqual(final.get('data/layouts/EmeraldTown/map.bin'),f.get('data/layouts/EmeraldTown/map.bin'));assert.deepEqual(sourceLayerCloneCandidate(copied,name,640,1),{id:643,edit:null});assert.deepEqual([...f.get(ap)],[0x1d,0x20,9,0,0x23,0]);
});
test('saved layer-copy binding refuses stale art, stale attr, ambiguous owners, invalid references, wrong decoder and BVD conflict',()=>{
 const f=fixture(),name='EarlyTown',clone=sourceLayerCloneCandidate(f,name,640,1),s={sourceLayerClones:[clone.edit]};
 for(const p of [tp,ap]){const changed=new Map(f),bytes=f.get(p).slice();bytes[0]^=1;changed.set(p,bytes);assert.throws(()=>applySourceLayerClones(changed,s),/changed/);}
 assert.throws(()=>applySourceLayerClones(f,{sourceLayerClones:[{...clone.edit,newId:644}]}),/changed/);assert.throws(()=>sourceLayerCloneCandidate(f,name,640,3),/drawing layer/);
 const changed=new Map(f);changed.set('data/layouts/layouts.json',enc(str(f.get('data/layouts/layouts.json')).replace('"layout_version":"hns"','"layout_version":"emerald"')));assert.throws(()=>sourceLayerCloneCandidate(changed,name,640,1),/disagree/);
 changed.set('data/layouts/layouts.json',f.get('data/layouts/layouts.json'));const b=f.get('data/layouts/EmeraldTown/map.bin').slice();b[0]=131;b[1]=0x32;changed.set('data/layouts/EmeraldTown/map.bin',b);assert.throws(()=>sourceLayerCloneCandidate(changed,name,640,1),/beyond/);
 changed.set('src/fieldmap.c',enc(str(f.get('src/fieldmap.c')).replace('gMapHeader.mapLayout->secondaryTileset == &gTileset_Lab_Frlg','0')));assert.throws(()=>sourceLayerCloneCandidate(changed,name,640,1),/reviewed attribute/);
 assert.throws(()=>validateSourceLayerClones({...s,tilesetBvdEdits:[{tilePath:tp}]}),/separately/);
});
test('layer-copy queue participates in ordinary project history and JSON save/reopen',()=>{
 const f=fixture(),p=newProject(),c=sourceLayerCloneCandidate(f,'EarlyTown',640,1);p.sourceEngine={version:1,engine:'pokeemerald',archiveId:'source-'+'0'.repeat(64),name:'Synthetic',features:{},sprites:[],music:[]};const before=captureEdit(p);p.sourceEngine.sourceLayerClones=[c.edit];const copied=applySourceLayerClones(f,p.sourceEngine),view=sourceMapView(copied,'EarlyTown'),blocks=view.blocks.slice();blocks[0]=(blocks[0]&0xfc00)|c.id;p.sourceEngine.mapEdits=[snapshotSourceMapEdit(view,{blocks})];validateProject(p);const edit=finishEdit(p,before);applyEdit(p,edit);assert.equal(p.sourceEngine.sourceLayerClones,undefined);applyEdit(p,edit,true);assert.equal(p.sourceEngine.sourceLayerClones[0].newId,643);const next=newProject();restore(next,snapshot(p));assert.deepEqual(applySourceMapEdits(f,next.sourceEngine).files.get(bp),Uint8Array.of(131,0x36,129,0x32,130,0x32,1,0x30));
});
test('full native bank refuses a new copy without modifying any bytes',()=>{const f=fixture();f.set(tp,new Uint8Array(384*16));f.set(ap,new Uint8Array(384*2));assert.throws(()=>sourceLayerCloneCandidate(f,'EarlyTown',640,1),/No unused end-of-bank/);assert.equal(f.get(tp).length,384*16);assert.equal(f.get(ap).length,384*2);});
function warpFixture(){const f=fixture();for(const [name,other,x,y] of [['EarlyTown','EmeraldTown',0,1],['EmeraldTown','EarlyTown',0,0]]){const p='data/maps/'+name+'/map.json',j=JSON.parse(str(f.get(p)));j.warp_events=[{x,y,elevation:3,dest_map:'MAP_'+other,dest_warp_id:'0'}];f.set(p,enc(JSON.stringify(j)));}return f;}
test('south exit rule verifies both existing warp endpoints and preserves selected tile art, layer, collision and elevation',()=>{
 const f=warpFixture(),name='EarlyTown',clone=sourceSouthExitCloneCandidate(f,name,2),s={sourceLayerClones:[clone.edit]};assert.equal(clone.id,643);assert.equal(clone.block,0x3282);const out=applySourceLayerClones(f,s);assert.deepEqual(out.get(tp).slice(48),f.get(tp).slice(32,48));assert.deepEqual(out.get(ap).slice(6),Uint8Array.of(0x65,0));const view=sourceMapView(out,name),blocks=view.blocks.slice();blocks[2]=(blocks[2]&0xfc00)|clone.id;s.mapEdits=[snapshotSourceMapEdit(view,{blocks})];const z=applySourceMapEdits(f,s).files;assert.deepEqual(z.get(bp),Uint8Array.of(128,0x36,129,0x32,131,0x32,1,0x30));assert.equal(z.get('data/maps/EarlyTown/map.json'),f.get('data/maps/EarlyTown/map.json'));assert.deepEqual(sourceSouthExitCloneCandidate(out,name,2).edit,null);
 const invalid=blocks.slice();invalid[3]=0x3283;assert.throws(()=>applySourceMapEdits(f,{...s,mapEdits:[snapshotSourceMapEdit(view,{blocks:invalid})]}),/existing walkable warp/);const blocked=blocks.slice();blocked[2]|=0x400;assert.throws(()=>applySourceMapEdits(f,{...s,mapEdits:[snapshotSourceMapEdit(view,{blocks:blocked})]}),/preserves collision/);
});
test('south exit refuses nonwarp, direction mismatch, wrong elevation, absent return, and stale warp binding',()=>{
 const f=warpFixture(),name='EarlyTown',p='data/maps/EarlyTown/map.json',q='data/maps/EmeraldTown/map.json',clone=sourceSouthExitCloneCandidate(f,name,2),s={sourceLayerClones:[clone.edit]};assert.throws(()=>sourceSouthExitCloneCandidate(f,name,3),/existing walkable warp/);
 const change=(path,fn)=>{const map=new Map(f),j=JSON.parse(str(f.get(path)));fn(j);map.set(path,enc(JSON.stringify(j)));return map;};
 assert.throws(()=>sourceSouthExitCloneCandidate(change(p,j=>j.warp_events[0].elevation=4),name,2),/matching elevation/);
 assert.throws(()=>sourceSouthExitCloneCandidate(change(q,j=>j.warp_events[0].dest_map='MAP_OTHER'),name,2),/return warp/);
 assert.throws(()=>sourceSouthExitCloneCandidate(change(p,j=>j.warp_events[0].dest_warp_id='7'),name,2),/return warp/);
 assert.throws(()=>sourceSouthExitCloneCandidate(change(p,j=>{j.warp_events[0].x=1;j.warp_events[0].y=0;}),name,1),/south-facing exit threshold/);
 assert.throws(()=>applySourceLayerClones(change(p,j=>j.warp_events[0].elevation=0),s),/identity changed/);
});
test('south exit rejects simultaneous movement of the declared warp event',()=>{
 const f=warpFixture(),name='EarlyTown',c=sourceSouthExitCloneCandidate(f,name,2),s={sourceLayerClones:[c.edit]},out=applySourceLayerClones(f,s),view=sourceMapView(out,name),blocks=view.blocks.slice();blocks[2]=(blocks[2]&0xfc00)|c.id;const events=view.events.map(e=>({...e,properties:{...e.properties}}));events.find(e=>e.list==='warp_events').x=1;s.mapEdits=[snapshotSourceMapEdit(view,{blocks,events})];assert.throws(()=>applySourceMapEdits(f,s),/queued move or destination edit/);
});
function doorwayFixture(){
 const f=warpFixture(),q='data/layouts/EmeraldTown/map.bin',l='data/layouts/layouts.json',p='data/maps/EarlyTown/map.json',t='data/maps/EmeraldTown/map.json';
 f.set(l,enc(str(f.get(l)).replace('"layout_version":"hns"','"layout_version":"frlg"')));
 f.set('include/constants/metatile_behaviors.h',enc('#define MB_NORMAL 0x00\n#define MB_NON_ANIMATED_DOOR 0x60\n'));
 f.set(ap,Uint8Array.of(0x1d,0x20,0x65,0,0,0x10));
 f.set(bp,Uint8Array.of(128,0x36,130,0x32,130,0x32,1,0x30));
 f.set(q,Uint8Array.of(129,0x32,129,0x32,3,0x30,1,0x30));
 const a=JSON.parse(str(f.get(p))),b=JSON.parse(str(f.get(t)));
 a.warp_events.push({x:1,y:0,elevation:0,dest_map:'MAP_EmeraldTown',dest_warp_id:'1'});
 b.warp_events.push({x:1,y:0,elevation:3,dest_map:'MAP_EarlyTown',dest_warp_id:'1'});
 f.set(p,enc(JSON.stringify(a)));f.set(t,enc(JSON.stringify(b)));return f;
}
function queueDoorways(f){
 const a=sourceNonAnimatedDoorwayCloneCandidate(f,'EarlyTown',2),settings={sourceLayerClones:[a.edit],sourceDoorwayRuleEdits:[a.rule]},out=applySourceLayerClones(f,settings);
 const b=sourceNonAnimatedDoorwayCloneCandidate(out,'EarlyTown',1);assert.equal(b.edit,null);assert.equal(a.id,b.id);settings.sourceDoorwayRuleEdits.push(b.rule);
 const view=sourceMapView(out,'EarlyTown'),blocks=view.blocks.slice();
 for(const r of settings.sourceDoorwayRuleEdits)blocks[r.at]=(r.block&0xfc00)|r.newId;
 settings.mapEdits=[snapshotSourceMapEdit(view,{blocks})];return {settings,out,view,blocks,a,b};
}
test('non-animated doorway creates one exact art variant and binds each of two explicit warp endpoints even when ID is reused',()=>{
 const f=doorwayFixture(),{settings,out,a,b}=queueDoorways(f);
 assert.equal(a.id,643);assert.equal(b.id,643);assert.notEqual(a.rule.warpIdentity,b.rule.warpIdentity);
 assert.deepEqual(out.get(ap).slice(6),Uint8Array.of(0x60,0x10));assert.deepEqual(out.get(tp).slice(48),f.get(tp).slice(32,48));
 const final=applySourceMapEdits(f,settings).files;assert.deepEqual(final.get(bp),Uint8Array.of(128,0x36,131,0x32,131,0x32,1,0x30));
 assert.deepEqual(final.get('data/maps/EarlyTown/map.json'),f.get('data/maps/EarlyTown/map.json'));
 const p=newProject();p.sourceEngine={version:1,engine:'pokeemerald',archiveId:'source-'+'0'.repeat(64),name:'Synthetic',features:{},sprites:[],music:[],...settings};validateProject(p);const next=newProject();restore(next,snapshot(p));assert.deepEqual(next.sourceEngine.sourceDoorwayRuleEdits,settings.sourceDoorwayRuleEdits);assert.deepEqual(applySourceMapEdits(f,next.sourceEngine).files.get(bp),final.get(bp));
});
test('doorway rule refuses non-normal source, wrong return index, invalid native destination, gated script and ambiguous approach',()=>{
 const f=doorwayFixture(),name='EarlyTown',src='data/maps/EarlyTown/map.json',dst='data/maps/EmeraldTown/map.json';
 const json=(path,fn)=>{const map=new Map(f),j=JSON.parse(str(f.get(path)));fn(j);map.set(path,enc(JSON.stringify(j)));return map;};
 const attr=new Map(f);attr.set(ap,Uint8Array.of(0x1d,0x20,0x65,0,2,0x10));assert.throws(()=>sourceNonAnimatedDoorwayCloneCandidate(attr,name,2),/ordinary floor/);
 assert.throws(()=>sourceNonAnimatedDoorwayCloneCandidate(json(dst,j=>j.warp_events[0].dest_warp_id='1'),name,2),/return warp/);
 assert.throws(()=>sourceNonAnimatedDoorwayCloneCandidate(json(src,j=>j.warp_events[0].elevation=4),name,2),/matching elevation/);
 assert.throws(()=>sourceNonAnimatedDoorwayCloneCandidate(json(src,j=>j.coord_events.push({x:0,y:1})),name,2),/coordinate script/);
 const blocked=new Map(f);blocked.set(ap,Uint8Array.of(0x1d,0x20,0,0,0,0x10));assert.throws(()=>sourceNonAnimatedDoorwayCloneCandidate(blocked,name,2),/return cell/);
 const script=new Map(f);script.set('data/maps/EarlyTown/scripts.inc',enc('  setmetatile 0,1,0,0\n'));assert.throws(()=>sourceNonAnimatedDoorwayCloneCandidate(script,name,2),/scripted warp/);
 const open=new Map(f);open.set(bp,Uint8Array.of(128,0x32,130,0x32,130,0x32,1,0x30));assert.throws(()=>sourceNonAnimatedDoorwayCloneCandidate(open,name,2),/exactly one open approach/);
});
test('doorway shared clone cannot be painted without its own per-cell binding; stale endpoints and edits of return or approach fail',()=>{
 const f=doorwayFixture(),{settings,view,blocks,out}=queueDoorways(f);
 let s=structuredClone(settings);s.sourceDoorwayRuleEdits.pop();assert.throws(()=>applySourceMapEdits(f,s),/each declared warp/);
 s=structuredClone(settings);s.sourceDoorwayRuleEdits[1].warpIdentity=(s.sourceDoorwayRuleEdits[1].warpIdentity^1)>>>0;assert.throws(()=>applySourceMapEdits(f,s),/identity changed/);
 s=structuredClone(settings);const changed=blocks.slice();changed[3]|=0x400;s.mapEdits=[snapshotSourceMapEdit(view,{blocks:changed})];assert.throws(()=>applySourceMapEdits(f,s),/approach or return cell/);
 s=structuredClone(settings);const target=sourceMapView(out,'EmeraldTown'),cells=target.blocks.slice();cells[0]|=0x400;s.mapEdits.push(snapshotSourceMapEdit(target,{blocks:cells}));assert.throws(()=>applySourceMapEdits(f,s),/approach or return cell/);
});
