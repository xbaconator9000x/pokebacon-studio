import test from 'node:test';import assert from 'node:assert/strict';
import{deflateSync}from'node:zlib';import{crc32}from'../dist/zip.js';import{exportAssetSet,importAssetSet}from'../dist/asset-set.js';
const chunk=(tag,data)=>{const name=Buffer.from(tag),b=Buffer.alloc(12+data.length);b.writeUInt32BE(data.length);name.copy(b,4);Buffer.from(data).copy(b,8);b.writeUInt32BE(crc32(b.subarray(4,8+data.length)),8+data.length);return b;};
const hdr=Buffer.alloc(13);hdr.writeUInt32BE(16);hdr.writeUInt32BE(16,4);hdr.set([8,6,0,0,0],8);
const raw=Buffer.alloc(16*65);raw.set([0,200,56,80,255,55,42,13,0]);
const image=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',hdr),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);
const asset={id:'sprite',name:'Tree',width:16,height:16,tileSize:16,category:'Plant',data:'data:image/png;base64,'+image.toString('base64')};
const prefab={id:'tree',name:'Tree',category:'Plant',assetId:asset.id,sx:0,sy:0,sw:16,sh:16,w:1,h:1,collisionChoice:'walk',renderRole:'foreground',provenance:{sourceAssetId:'native-example',sourceRegion:{sx:0,sy:0}}};
test('selected PNG set roundtrip preserves all image bytes, names, provenance, collision and visual metadata',async()=>{
 const result=await exportAssetSet({name:'Example',selection:[{key:'prefabs',item:prefab}],lookup:()=>asset,readImage:async()=>image});
 const recovered=await importAssetSet(new Uint8Array(await result.arrayBuffer()));
 assert.deepEqual(recovered.prefabs,[prefab]);assert.deepEqual(Buffer.from(recovered.assets[0].data.split(',')[1],'base64'),image);
 assert.equal(recovered.prefabs[0].collisionChoice,'walk');
});
test('rejects missing and dimension-mismatched source PNG',async()=>{
 const args={selection:[{key:'prefabs',item:prefab}],lookup:()=>({...asset,width:32}),readImage:async()=>image};
 await assert.rejects(exportAssetSet(args),/dimensions/);await assert.rejects(exportAssetSet({...args,lookup:()=>null}),/Missing/);
});
import{captureBankTemplate}from'../dist/asset-template-native.js';import{newMap}from'../dist/model.js';
test('exact native bank tile capture uses all native planes and real movement defaults without changing map',()=>{
 const map=newMap('Fixture',16,16),rule={mode:'block',collision:1,elevation:3,behavior:5,layerType:1};
 map.rom={nativeLayerSplit:true,atlasId:'atlas',layerAtlasIds:['lower','middle','upper'],metatileLayers:3,engine:'rse',sourceId:'reviewed',key:'1.2',tileDefaults:[rule],attributes:[0x1005]};
 const original=JSON.stringify(map),t=captureBankTemplate(map,{assetId:'atlas',tileSize:16,sx:0,sy:0,cols:1,rows:1});
 assert.equal(t.sourceId,'reviewed');assert.equal(t.sourceKey,'1.2');assert.equal(t.layerCount,3);assert.deepEqual(t.rules,[rule]);assert.equal(t.layers.ground[0].a,'lower');assert.equal(t.layers.details[0].a,'middle');assert.equal(t.layers.overhead[0].a,'upper');assert.equal(JSON.stringify(map),original);
 assert.throws(()=>captureBankTemplate(map,{assetId:'atlas',tileSize:16,sx:16,sy:0,cols:1,rows:1}),/No verified native default/);
});
import{newProject}from'../dist/model.js';import{placeAssembly}from'../dist/native-assemblies.js';
test('native copy survives set import and template placement with edited collision/elevation and untouched source planes',async()=>{
 const p=newProject('Native fixture'),m=newMap('Native',16,16),rule={mode:'walk',collision:0,elevation:3,behavior:0,layerType:1};
 p.maps=[m];p.activeMapId=m.id;p.assets=['lo','hi'].map(id=>({...asset,id}));
 m.rom={sourceId:'reviewed',atlasId:'atlas',layerAtlasIds:['lo','hi'],metatileLayers:2,nativeLayerSplit:true,engine:'frlg',key:'1.2',tileDefaults:[rule],attributes:[0x20000000],originalWidth:16,originalHeight:16,originalBlocks:Array(256).fill(0x3000),events:{npcs:[],warps:[],signs:[],triggers:[]}};
 for(let i=0;i<256;i++){m.layers.ground[i]={a:'lo',sx:0,sy:0,size:16};m.layers.details[i]={a:'hi',sx:0,sy:0,size:16};}
 const t=captureBankTemplate(m,{assetId:'atlas',tileSize:16,sx:0,sy:0,cols:1,rows:1}),original=structuredClone(t);
 const copy=structuredClone(t);copy.rules[0].collision=1;copy.rules[0].mode='block';copy.rules[0].elevation=5;
 const zip=await exportAssetSet({selection:[{key:'romObjects',item:copy}],lookup:id=>p.assets.find(a=>a.id===id),readImage:async()=>image});
 const result=await importAssetSet(new Uint8Array(await zip.arrayBuffer())),restored=result.romObjects[0];
 assert.deepEqual(restored,copy);p.romObjects=[restored];placeAssembly(p,m,restored,4,4);const i=4*m.width+4;assert.equal(m.movement[i].collision,1);assert.equal(m.movement[i].elevation,5);assert.deepEqual(m.layers.ground[i],copy.layers.ground[0]);assert.deepEqual(m.layers.details[i],copy.layers.details[0]);assert.deepEqual(t,original);
});
import{captureNativeAssembly}from'../dist/native-assemblies.js';
test('native map cell capture retains local movement overrides instead of bank defaults',()=>{
 const m=newMap('Native',16,16),rule={mode:'walk',collision:0,elevation:1,behavior:0,layerType:1};
 m.rom={sourceId:'reviewed',atlasId:'atlas',layerAtlasIds:['lo','hi'],metatileLayers:2,nativeLayerSplit:true,engine:'frlg',key:'1.2',tileDefaults:[rule],attributes:[0x20000000],originalWidth:16,originalHeight:16,originalBlocks:Array(256).fill(0x1000)};
 for(let i=0;i<256;i++){m.layers.ground[i]={a:'lo',sx:0,sy:0,size:16};m.layers.details[i]={a:'hi',sx:0,sy:0,size:16};}
 m.movement=Array(256).fill(null);m.movement[17]={...rule,collision:1,mode:'block',elevation:4};const source=JSON.stringify(m);
 const t=captureNativeAssembly(m,{x:1,y:1,w:1,h:1});assert.deepEqual(t.rules,[m.movement[17]]);assert.deepEqual(t.sourceRect,{x:1,y:1,w:1,h:1});assert.equal(t.layers.details[0].a,'hi');assert.equal(JSON.stringify(m),source);
});
import{importRawArtwork,exportRawArtwork}from'../dist/asset-set.js';import{makeZip}from'../dist/zip.js';import{objectDefaults}from'../dist/movement-defaults.js';
test('bulk artwork ZIP preserves full folder paths and exact PNG bytes without inferred rules',async()=>{
 const entries=Array.from({length:300},(_,i)=>['Plants/Leaf-'+i+'.png',image]);
 const zip=makeZip(entries),raw=await importRawArtwork(new Uint8Array(await zip.arrayBuffer()),'Fixture');
 assert.equal(raw.assets.length,300);assert.equal(raw.assets[0].provenance.sourcePath,'Plants/Leaf-0.png');
 assert.ok(raw.prefabs.every(p=>p.artworkOnly&&p.collisionChoice===undefined));assert.throws(()=>objectDefaults(raw.prefabs[0]),/explicit walking/);
 const selection=raw.prefabs.map(item=>({key:'prefabs',item})),map=new Map(raw.assets.map(a=>[a.id,a])),lookup=i=>map.get(i),readImage=async a=>Buffer.from(a.data.split(',')[1],'base64');
 const exported=await exportRawArtwork({selection,lookup,readImage}),again=await importRawArtwork(new Uint8Array(await exported.arrayBuffer()));
 assert.deepEqual(again.assets.map(a=>a.provenance.sourcePath),raw.assets.map(a=>a.provenance.sourcePath));assert.ok(again.assets.every(a=>Buffer.from(a.data.split(',')[1],'base64').equals(image)));
 const typed=await exportAssetSet({selection,lookup,readImage}),restored=await importAssetSet(new Uint8Array(await typed.arrayBuffer()));assert.equal(restored.prefabs.length,300);
 await assert.rejects(importRawArtwork(new Uint8Array(await typed.arrayBuffer())),/Import library/);
});
test('native artwork reference data survives raw export without becoming movement rules',async()=>{
 const path='Native-Metatiles/Above-player/0x015.png',ref={id:'0x015',attribute:'0x0015',refs:Array(8).fill('0x2002')},zip=makeZip([[path,image],['Native-Metatiles/manifest.json',JSON.stringify({metatiles:[{...ref,collision:0}]})]]);
 const a=await importRawArtwork(new Uint8Array(await zip.arrayBuffer())),item=a.prefabs[0],art=a.assets[0];
 assert.deepEqual(art.provenance.nativeReference,{...ref,plane:'Above-player'});assert.equal(item.collisionChoice,undefined);assert.equal(item.renderRole,undefined);
 const exp=await exportRawArtwork({selection:[{key:'prefabs',item}],lookup:()=>art,readImage:async()=>image});const round=await importRawArtwork(new Uint8Array(await exp.arrayBuffer()));
 assert.deepEqual(round.assets[0].provenance.nativeReference,art.provenance.nativeReference);
 assert.equal(round.prefabs[0].artworkOnly,true);
 const unsafe=makeZip([['../escape.png',image]]);await assert.rejects(importRawArtwork(new Uint8Array(await unsafe.arrayBuffer())),/Unsafe source path/);
});
test('raw PNG export refuses packs beyond its own reimport bounds',async()=>{
 const b=Buffer.from(image);b.writeUInt32BE(2048,16);b.writeUInt32BE(2048,20);
 await assert.rejects(exportRawArtwork({selection:[{key:'prefabs',item:{assetId:'too-large'}}],lookup:()=>({name:'Large',width:2048,height:2048}),readImage:async()=>b}),/native artwork limit/);
});
