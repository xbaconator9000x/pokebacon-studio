import test from 'node:test';import assert from 'node:assert/strict';
import {sharedSouthFixture} from '../scripts/synthetic-shared-south-exit.mjs';
import {sourceSharedSouthExitCloneCandidate,sourceSouthExitCloneCandidate,sourceMapView,applySourceLayerClones,snapshotSourceMapEdit,applySourceMapEdits} from '../dist/decomp-project.js';
import {newProject,validateProject,snapshot,restore} from '../dist/model.js';import {captureEdit,finishEdit,applyEdit} from '../dist/edit-history.js';
const src='data/maps/EarlyTown/map.json',copy='data/maps/EarlyTownCopy/map.json',dstcopy='data/maps/EmeraldTownCopy/map.json',lp='data/layouts/layouts.json',bp='data/layouts/EarlyTown/map.bin',p='data/tilesets/primary/synthetic/metatiles.bin',q='data/tilesets/secondary/synthetic/metatiles.bin',a='data/tilesets/secondary/synthetic/metatile_attributes.bin';
const enc=s=>new TextEncoder().encode(s),str=b=>new TextDecoder().decode(b),json=(f,p,fn)=>{const j=JSON.parse(str(f.get(p)));fn(j);f.set(p,enc(JSON.stringify(j)));},u16=a=>Uint8Array.from(a.flatMap(x=>[x&255,x>>8]));
function queue(f){
 const c=sourceSharedSouthExitCloneCandidate(f,'EarlyTown',3),s={sourceLayerClones:[c.edit],sourceDoorwayRuleEdits:[c.rule]},out=applySourceLayerClones(f,s),view=sourceMapView(out,'EarlyTown'),blocks=view.blocks.slice();blocks[3]=(blocks[3]&0xfc00)|c.id;s.mapEdits=[snapshotSourceMapEdit(view,{blocks,allowShared:true})];return {c,s,out,view,blocks};
}
test('shared South exit verifies every owner and separate native return; appends once and updates only physical grid',()=>{
 const f=sharedSouthFixture(),{c,s,view,blocks,out}=queue(f);
 assert.throws(()=>sourceSouthExitCloneCandidate(f,'EarlyTown',3),/independent/);
 assert.equal(c.id,643);assert.equal(c.ownerReview.length,2);assert.deepEqual(c.ownerReview.map(x=>x.targetName),['EmeraldTown','EmeraldTownCopy']);assert.equal(c.rule.sharedOwners,'EarlyTown,EarlyTownCopy');assert.throws(()=>snapshotSourceMapEdit(view,{blocks}),/Confirm all/);
 const fin=applySourceMapEdits(f,s).files;
 assert.equal(sourceMapView(fin,'EarlyTown').blocks[3],0x3283);assert.equal(sourceMapView(fin,'EarlyTownCopy').blocks[3],0x3283);
 assert.deepEqual(fin.get(q).slice(48),f.get(p).slice(48,64));assert.deepEqual(fin.get(a).slice(12),Uint8Array.of(0x65,0,0,0x20));assert.deepEqual([...fin].filter(([k,v])=>v!==f.get(k)).map(([k])=>k).sort(),[bp,q,a].sort());assert.deepEqual(fin.get(src),f.get(src));assert.deepEqual(fin.get(copy),f.get(copy));
});
test('every additional shared threshold receives a separate complete owner binding even when native art variant is reused',()=>{
 const f=sharedSouthFixture(),{c,s,out,view,blocks}=queue(f),second=sourceSharedSouthExitCloneCandidate(out,'EarlyTown',5);assert.equal(second.id,c.id);assert.equal(second.edit,null);assert.notEqual(second.rule.warpIdentity,c.rule.warpIdentity);
 blocks[5]=(blocks[5]&0xfc00)|second.id;const both={...s,sourceDoorwayRuleEdits:[c.rule,second.rule],mapEdits:[snapshotSourceMapEdit(view,{blocks,allowShared:true})]};
 assert.deepEqual(sourceMapView(applySourceMapEdits(f,both).files,'EarlyTownCopy').blocks.slice(3),[0x3283,0x3002,0x3283]);assert.throws(()=>applySourceMapEdits(f,{...both,sourceDoorwayRuleEdits:[c.rule]}),/separately|every declared/);
 const p=newProject();p.sourceEngine={version:1,engine:'pokeemerald',archiveId:'source-'+'0'.repeat(64),name:'Synthetic',features:{},sprites:[],music:[]};const before=captureEdit(p);Object.assign(p.sourceEngine,both);validateProject(p);const edit=finishEdit(p,before);applyEdit(p,edit);assert.equal(p.sourceEngine.sourceDoorwayRuleEdits,undefined);applyEdit(p,edit,true);const next=newProject();restore(next,snapshot(p));assert.deepEqual(applySourceMapEdits(f,next.sourceEngine).files.get(bp),applySourceMapEdits(f,both).files.get(bp));
});
test('one missing warp, mismatched reciprocal destination, bad approach or script gates refuse the entire shared edit',()=>{
 let f=sharedSouthFixture();json(f,copy,j=>j.warp_events.shift());assert.throws(()=>sourceSharedSouthExitCloneCandidate(f,'EarlyTown',3),/EarlyTownCopy refused/);
 f=sharedSouthFixture();json(f,dstcopy,j=>{j.warp_events[0].dest_map='MAP_EarlyTown'});assert.throws(()=>sourceSharedSouthExitCloneCandidate(f,'EarlyTown',3),/EarlyTownCopy refused/);
 f=sharedSouthFixture();f.set(bp,u16([0x3401,0x3001,0x3001,0x3003,0x3002,0x3003]));assert.throws(()=>sourceSharedSouthExitCloneCandidate(f,'EarlyTown',3),/open north approach/);
 f=sharedSouthFixture();f.set('data/maps/EarlyTownCopy/scripts.inc',enc('EarlyTownCopy_MapScripts::\n map_script MAP_SCRIPT_ON_LOAD, Gate\n .byte 0\n'));assert.throws(()=>sourceSharedSouthExitCloneCandidate(f,'EarlyTown',3),/non-empty automatic/);
 f=sharedSouthFixture();f.set('data/maps/EarlyTownCopy/scripts.inc',enc('EarlyTownCopy_MapScripts::\n .byte 0\n setmetatile 0,1,0,0\n'));assert.throws(()=>sourceSharedSouthExitCloneCandidate(f,'EarlyTown',3),/scripted warp/);
 f=sharedSouthFixture();json(f,copy,j=>{j.shared_scripts_map='EarlyTown'});assert.throws(()=>sourceSharedSouthExitCloneCandidate(f,'EarlyTown',3),/ownership/);
});
test('conflicting physical layouts including same-size different geometry, incompatible bank and orphan alias refuse',()=>{
 let f=sharedSouthFixture();json(f,lp,j=>{j.layouts.push({...j.layouts[0],id:'LAYOUT_Alias',width:2,height:3});});json(f,copy,j=>{j.layout='LAYOUT_Alias'});assert.throws(()=>sourceSharedSouthExitCloneCandidate(f,'EarlyTown',3),/incompatible geometry/);
 f=sharedSouthFixture();json(f,lp,j=>{j.layouts.push({...j.layouts[0],id:'LAYOUT_Alias',secondary_tileset:'gTileset_Other'});});json(f,copy,j=>{j.layout='LAYOUT_Alias'});assert.throws(()=>sourceSharedSouthExitCloneCandidate(f,'EarlyTown',3),/incompatible geometry/);
 f=sharedSouthFixture();json(f,lp,j=>{j.layouts.push({...j.layouts[0],id:'LAYOUT_Orphan'});});assert.throws(()=>sourceSharedSouthExitCloneCandidate(f,'EarlyTown',3),/unregistered/);
});
test('cross allocation and every owner binding are revalidated; conflicting queued map/return edits fail closed',()=>{
 const f=sharedSouthFixture(),{s,view,blocks,out}=queue(f);
 assert.throws(()=>applySourceMapEdits(f,{...s,sourceDoorwayRuleEdits:[]}),/original queued selected cell/);
 const stale=sharedSouthFixture();json(stale,dstcopy,j=>j.warp_events[0].elevation=0);assert.throws(()=>applySourceMapEdits(stale,s),/identity changed/);
 const other=sourceMapView(out,'EarlyTownCopy'),g=other.blocks.slice();g[0]=0x3401;assert.throws(()=>applySourceMapEdits(f,{...s,mapEdits:[...s.mapEdits,snapshotSourceMapEdit(other,{blocks:g,allowShared:true})]}),/shared South exit owner/);
 const dest=sourceMapView(out,'EmeraldTownCopy'),b=dest.blocks.slice();b[0]=0x3001;assert.throws(()=>applySourceMapEdits(f,{...s,mapEdits:[...s.mapEdits,snapshotSourceMapEdit(dest,{blocks:b})]}),/return layout/);
 const mix=blocks.slice();mix[0]=0x3401;assert.throws(()=>applySourceMapEdits(f,{...s,mapEdits:[snapshotSourceMapEdit(view,{blocks:mix,allowShared:true})]}),/separately/);
});
