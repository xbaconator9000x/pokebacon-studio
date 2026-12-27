import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import{createHash}from'node:crypto';
import{newWorldPage,validateWorldMapStudio}from'../dist/world-map-workshop.js';import{newProject,newMap,validateProject,usedAssetIds}from'../dist/model.js';
import{effectiveWorldGeography,effectiveMarkerMaps,assignWorldFolders}from'../dist/world-map-geography.js';
import{nativeRegionCatalog,makeNativeGeographyBinding,materializeWorldMapBindings,installWorldMapLocations,worldMapNativeBindingCount}from'../dist/world-map-native-bindings.js';
import{readNativeWorldSprites,nativeWorldTile,nativeWorldSamples}from'../dist/world-map-asset-bank.js';
import{GbaMaps}from'../dist/rom.js';import{readRegionMap}from'../dist/region-map.js';import{readTravel}from'../dist/travel-editor.js';import{RomOutput,buildRom}from'../dist/rom-writer.js';import{captureEdit,finishEdit,applyEdit}from'../dist/edit-history.js';
const marker=(id,name,x,y)=>({id,name,kind:'town',x,y,mapIds:[],folderIds:[]});
test('nested folder inheritance, explicit map override, no proximity or cyclic/double assignment',()=>{
 const p=newProject(),inside=newMap('Inside'),deep=newMap('Deep'),outside=p.maps[0];p.maps.push(inside,deep);const page=newWorldPage('Kanto'),town=marker('a','Town',1,2),other=marker('b','Other',2,2);
 page.markers.push(town,other);p.worldMapStudio={version:1,pages:[page],folders:[{id:'parent',name:'Town folder',parentId:null,mapIds:[outside.id]},{id:'child',name:'Inside folder',parentId:'parent',mapIds:[inside.id]},{id:'deep',name:'Deep folder',parentId:'child',mapIds:[deep.id]}]};
 assignWorldFolders(p.worldMapStudio,page.id,'a',['parent']);validateProject(p);assert.equal(effectiveMarkerMaps(p.worldMapStudio,'a',p.maps).length,3);assert.equal(effectiveWorldGeography(p.worldMapStudio,deep.id).mode,'inherited');
 other.mapIds.push(inside.id);assert.equal(effectiveWorldGeography(p.worldMapStudio,inside.id).marker.id,'b');assert.equal(effectiveWorldGeography(p.worldMapStudio,deep.id).marker.id,'a');
 other.mapIds=[];assignWorldFolders(p.worldMapStudio,page.id,'b',['child']);assert.equal(effectiveWorldGeography(p.worldMapStudio,deep.id).marker.id,'b');
 assert.throws(()=>assignWorldFolders(p.worldMapStudio,page.id,'a',['child']),/assigned/);const bad=structuredClone(p.worldMapStudio);bad.folders[0].parentId='deep';assert.throws(()=>validateWorldMapStudio(bad),/cyclic/);
 const dup=structuredClone(p.worldMapStudio);dup.folders[2].mapIds=[inside.id];assert.throws(()=>validateWorldMapStudio(dup),/more than one/);
});
test('world map marker and cursor asset ownership is preserved in project exports',()=>{
 const p=newProject(),page=newWorldPage('Test'),m=marker('a','Marker',1,1);page.markers=[m];page.cursorAssetId='cursor';page.playerAssetId='player';m.assetId='town';p.worldMapStudio={version:1,pages:[page]};
 assert.deepEqual([...usedAssetIds(p)].sort(),['cursor','player','town']);
 assert.throws(()=>validateProject(p),/missing world map artwork/i);
});
for(const [name,key,expected,outside,inside,section,assets]of [
 ['FireRed','PB_WM_FIRERED_ROM','3d0c79f1627022e18765766f6cb5ea067f6b5bf7dca115552189ad65a5c3a8ac','3.0','4.0',88,3],
 ['Emerald','PB_WM_EMERALD_ROM','a9dec84dfe7f62ab2220bafaef7479da0929d066ece16a6885f6226db19085af','0.9','1.0',0,5]
]){
 test('exact authorized '+name+' persistent section bindings, native asset bytes and compiled output',{skip:!process.env[key]},async()=>{
 const bytes=new Uint8Array(fs.readFileSync(process.env[key])),hash=createHash('sha256').update(bytes).digest('hex');assert.equal(hash,expected);const reader=new GbaMaps(bytes);await reader.discover();const cat=nativeRegionCatalog(reader,hash);
 const p=newProject(),page=newWorldPage('Native'),m=marker('town','Town',3,4);page.markers=[m];p.worldMapStudio={version:1,pages:[page]};page.nativeRegion={sourceId:hash,page:0};
 m.nativeBinding=makeNativeGeographyBinding(cat,m,{page:0,mapKeys:[outside]});assert(m.nativeBinding.maps.some(r=>r.key===inside&&r.section===section));assert.equal(m.nativeBinding.maps.length,name==='FireRed'?5:6);validateProject(p);
 const nativeArt=await readNativeWorldSprites(reader,hash);assert.equal(nativeArt.length,assets);for(const a of nativeArt){assert.equal(a.rgba.length,a.width*a.height*4);assert(a.rgba.some((v,i)=>i%4===3&&v===255));assert(a.rgba.some((v,i)=>i%4===3&&v===0));assert.equal(a.graphicsHash.length,64);}
 const samples=nativeWorldSamples(cat.native,hash);assert.equal(samples.length,name==='FireRed'?3:5);assert.equal(samples[0].tileWords[0],name==='FireRed'?0x1001:20);assert(samples.every(a=>a.rgba.length===a.width*a.height*4));const tile=nativeWorldTile(cat.native,0,0);assert.equal(tile.rgba.length,256);
 const before=captureEdit(p);m.x=5;const edit=finishEdit(p,before);applyEdit(p,edit);assert.equal(p.worldMapStudio.pages[0].markers[0].x,3);applyEdit(p,edit,true);assert.equal(p.worldMapStudio.pages[0].markers[0].x,5);assert.equal(worldMapNativeBindingCount(p,hash),1);
 const material=materializeWorldMapBindings(p,reader,hash);assert.equal(material.regionMaps[hash].locations[0].x,5);assert.equal(p.regionMaps,undefined);
 const result=await buildRom(p,reader,{sourceId:hash,allowUnboundMaps:true,renderMap:async()=>{throw Error('No map rendering expected');}});assert(result.bytes);const updated=readRegionMap({bytes:result.bytes},hash);assert.equal(updated.locations[0].x,5);assert.equal(updated.locations[0].y,4);assert.equal(updated.locations[0].name,cat.native.locations[0].name);assert.equal(createHash('sha256').update(bytes).digest('hex'),hash);
 for(const r of m.nativeBinding.maps){const native=reader.byKey(r.key);assert.equal(result.bytes[native.address+20],section);}
 assert.deepEqual(updated.pages,cat.native.pages);
 if(name==='FireRed'){const t=readTravel(reader,hash);for(const at of [...t.profile.grids,t.profile.heal])assert.deepEqual(result.bytes.slice(at,at+160),bytes.slice(at,at+160));}
 // A separate manual native edit conflicts instead of being overwritten.
 const conflict=structuredClone(p);conflict.regionMaps={[hash]:{pages:{},locations:{0:{name:'Conflict',x:6,y:4,width:1,height:1}}}};assert.throws(()=>materializeWorldMapBindings(conflict,reader,hash),/conflict/);
 // A per-map override cannot split an existing shared engine section.
 const split=structuredClone(p),s=split.worldMapStudio,pm=s.pages[0].markers[0],other=marker('other','Different',8,8);s.pages[0].markers.push(other);split.maps=[{id:'out',name:'Outdoor',rom:{key:outside,sourceId:hash}},{id:'in',name:'Interior',rom:{key:inside,sourceId:hash}}];s.folders=[{id:'parent',name:'Town',parentId:null,mapIds:['out','in']}];pm.folderIds=['parent'];other.mapIds=['in'];assert.throws(()=>materializeWorldMapBindings(split,reader,hash),/cannot split/);
 });
}
