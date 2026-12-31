import test from 'node:test';
import assert from 'node:assert/strict';
import {compiledTitleProfile,planCompiledTitle,packCompiledTitleLayer} from '../dist/compiled-title.js';
const profile={name:'synthetic',role:'foreground',tiles:0,tilesCap:256,tilesSize:128,map:256,mapCap:512,mapSize:1280,pal:768,bank:13,customPalette:true};
const source=new Uint8Array(800).fill(0x55);
const raster=()=>new Uint8ClampedArray(240*160*4);
test('unknown or spoofed ROM cannot be planned',async()=>{
 assert.equal(compiledTitleProfile('unknown'),null);
 await assert.rejects(planCompiledTitle(source,'unknown',raster()),/exact reviewed/);
 await assert.rejects(planCompiledTitle(source,'3d0c79f1627022e18765766f6cb5ea067f6b5bf7dca115552189ad65a5c3a8ac',raster()),/exact reviewed/);
});
test('native indexed layer uses fixed slots, deduplicates tiles and previews BGR555',()=>{
 const rgba=raster();rgba.set([255,255,0,255],0);rgba.set([255,255,0,255],32);
 const out=packCompiledTitleLayer(profile,source,rgba);
 assert.equal(out.tiles,2);assert.equal(out.matched,0);
 assert.deepEqual([...out.converted.slice(0,4)],[255,255,0,255]);
 assert.deepEqual(out.writes.map(w=>[w.at,w.bytes.length]),[[0,256],[256,512],[768,32]]);
 assert(source.every(v=>v===0x55));
});
test('bad alpha, colour count, tile capacity and compression fail closed',()=>{
 const rgba=raster();rgba.set([255,0,0,128]);assert.throws(()=>packCompiledTitleLayer(profile,source,rgba),/binary transparency/);
 rgba.fill(0);for(let i=0;i<16;i++)rgba.set([i*8,0,0,255],i*4);
 assert.throws(()=>packCompiledTitleLayer(profile,source,rgba),/15 visible/);
 rgba.fill(0);rgba.set([255,0,0,255]);assert.throws(()=>packCompiledTitleLayer({...profile,tilesSize:32},source,rgba),/tile slots/);
 assert.throws(()=>packCompiledTitleLayer({...profile,tilesCap:4},source,rgba),/reviewed slot/);
});
test('shared palette requires explicit matching and is not rewritten',()=>{
 const rgba=raster();rgba.set([255,0,0,255]);const p={...profile,customPalette:false};
 assert.throws(()=>packCompiledTitleLayer(p,source,rgba),/shares its native palette/);
 const out=packCompiledTitleLayer(p,source,rgba,{matchPalette:true});
 assert.equal(out.matched,1);assert.equal(out.writes.length,2);
});
