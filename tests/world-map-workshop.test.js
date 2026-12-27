import test from 'node:test';import fs from 'node:fs';import {createHash} from 'node:crypto';import assert from 'node:assert/strict';
import {newWorldPage,validateWorldMapStudio,assignWorldMaps,worldLine,stageWorldLocation} from '../dist/world-map-workshop.js';
import {newProject,newMap,validateProject,usedAssetIds,snapshot,restore} from '../dist/model.js';
import {captureEdit,finishEdit,applyEdit} from '../dist/edit-history.js';
import {saveScopeForEdit} from '../dist/project-store.js';
import {regionFixture} from './region-map.test.js';
import {STOCK_FIRE_RED_SHA as hash} from '../dist/verified-frlg.js';
import {RomOutput} from '../dist/rom-writer.js';import {installRegionMap,readRegionMap} from '../dist/region-map.js';
test('manual multipage geography, explicit route paths, grouping and reversible project backups',()=>{
 const p=newProject(),before=captureEdit(p),a=newWorldPage('Kanto'),b=newWorldPage('Sevii','diagonal'),id=p.maps[0].id;const interior=newMap('House');p.maps.push(interior);
 a.markers.push({id:'town',name:'Town',kind:'town',x:3,y:4,mapIds:[]},{id:'cave',name:'Cave',kind:'cave',x:8,y:10,mapIds:[]});a.terrain.push({x:3,y:4,kind:'land'});
 a.links.push({id:'link',from:'town',to:'cave',path:'curved',color:'#ffffff',width:3,bend:4,dashed:false});
 p.worldMapStudio={version:1,pages:[a,b]};assignWorldMaps(p.worldMapStudio,a.id,'town',[id,interior.id]);validateProject(p);assert.throws(()=>assignWorldMaps(p.worldMapStudio,a.id,'cave',[id]),/already assigned/);
 assert.deepEqual(worldLine(a.markers[0],a.markers[1],'orthogonal'),[['M',3.5,4.5],['L',8.5,4.5],['L',8.5,10.5]]);
 assert.equal(worldLine(a.markers[0],a.markers[1],'curved',4)[1][0],'Q');assert.equal(worldLine(a.markers[0],a.markers[1],'diagonal')[1][1],8.5);
 const edit=finishEdit(p,before);assert.equal(saveScopeForEdit(edit),null);applyEdit(p,edit);assert.equal(p.worldMapStudio,undefined);applyEdit(p,edit,true);assert.equal(p.worldMapStudio.pages.length,2);
 const backup=snapshot(p);delete p.worldMapStudio;restore(p,backup);assert.deepEqual(p.worldMapStudio.pages[0].markers[0].mapIds,[id,interior.id]);
 const bad=structuredClone(p.worldMapStudio);bad.pages[0].links[0].to='missing';assert.throws(()=>validateWorldMapStudio(bad),/connection/);
});
test('reviewed native location staging reaches existing writer and does not change artwork or source bytes',()=>{
 const p=newProject(),r=regionFixture(),original=r.bytes.slice(),before=captureEdit(p);stageWorldLocation(p,r,hash,0,{x:4,y:6,width:1,height:1},'New Town');validateProject(p);
 const edit=finishEdit(p,before);applyEdit(p,edit);assert.equal(p.regionMaps,undefined);applyEdit(p,edit,true);
 const out=new RomOutput(r.bytes);assert.equal(installRegionMap(p,r,hash,out).length,1);assert.deepEqual(r.bytes,original);const rewritten=readRegionMap({bytes:out.bytes},hash);assert.equal(rewritten.locations[0].name,'New Town');assert.equal(rewritten.locations[0].x,4);
 assert.throws(()=>stageWorldLocation(p,r,hash,0,{x:29,y:19,width:2,height:1},'Bad'),/bounds/);assert.equal(p.regionMaps[hash].locations[0].name,'New Town');
});

for(const [name,key,expected] of [['FireRed','PB_WM_FIRERED_ROM',hash],['Emerald','PB_WM_EMERALD_ROM','a9dec84dfe7f62ab2220bafaef7479da0929d066ece16a6885f6226db19085af']]){
 test('optional exact authorized '+name+' native location writer readback',{skip:!process.env[key]},()=>{
 const bytes=new Uint8Array(fs.readFileSync(process.env[key])),sha=createHash('sha256').update(bytes).digest('hex');assert.equal(sha,expected);const reader={bytes},native=readRegionMap(reader,sha),chosen=native.locations[0],p=newProject(),bounds={x:1,y:chosen.y,width:chosen.width,height:chosen.height};assert(chosen.width>0&&chosen.height>0);
 stageWorldLocation(p,reader,sha,0,bounds,'QA TOWN');const out=new RomOutput(bytes);assert.equal(installRegionMap(p,reader,sha,out).length,1);const row=readRegionMap({bytes:out.bytes},sha).locations[0];assert.deepEqual(row,{id:0,name:'QA TOWN',...bounds});assert.equal(createHash('sha256').update(bytes).digest('hex'),sha);
 });
}
