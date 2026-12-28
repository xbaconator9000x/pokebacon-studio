import test from 'node:test';import assert from 'node:assert/strict';
import {sampleSourceMapBrush,sourceMapBrushCompatible,paintSourceMapBrush} from '../dist/decomp-project.js';
const view=(name='Town',secondary='TownBank',split=640)=>({name,primaryTileset:'General',secondaryTileset:secondary,blocks:[0x3001],metatileChoices:{verified:true,split,ids:[1,13,640]}});
test('source brush preserves destination metadata unless complete sample explicitly selected',()=>{const v=view(),b=sampleSourceMapBrush(v,0x300d,'grass');assert.equal(paintSourceMapBrush(v,0xac01,b),0xac0d);assert.equal(paintSourceMapBrush(v,0xac01,b,true),0x300d);assert.throws(()=>sampleSourceMapBrush(v,99));});
test('primary brush transfers only across matching bank splits and matching rendered art when secondary differs',()=>{const b=sampleSourceMapBrush(view('Route','RouteBank'),0x300d,'grass');assert(sourceMapBrushCompatible(view(),b,'grass'));assert(!sourceMapBrushCompatible(view(),b,'different'));assert(!sourceMapBrushCompatible(view('Town','TownBank',512),b,'grass'));assert(!sourceMapBrushCompatible({...view(),primaryTileset:'Other'},b,'grass'));assert.equal(paintSourceMapBrush(view(),0x3001,b,false,'grass'),0x300d);assert.throws(()=>paintSourceMapBrush(view(),0x3001,b,false,'wrong'));});
test('secondary sample is never transferred across different secondary banks',()=>{const b=sampleSourceMapBrush(view('Route','RouteBank'),0x3280,'tile');assert(!sourceMapBrushCompatible(view(),b,'tile'));assert(sourceMapBrushCompatible(view('Other','RouteBank'),b,'tile'));});

import {sourceMapLineCells,paintSourceMapLine} from '../dist/decomp-project.js';
const lineView=()=>({...view(),width:5,height:4,blocks:Array.from({length:20},(_,i)=>((i%4)<<12)|((i%3)<<10)|1),events:[]});
test('line snaps horizontal/vertical and visits only bounded cells including both endpoints',()=>{
 const v=lineView();
 assert.deepEqual(sourceMapLineCells(v,0,9),{cells:[0,1,2,3,4],end:4});
 assert.deepEqual(sourceMapLineCells(v,19,8),{cells:[19,14,9],end:9});
 assert.deepEqual(sourceMapLineCells(v,7,7),{cells:[7],end:7});
 assert.deepEqual(sourceMapLineCells(v,0,19,{axis:false}),{cells:[0,6,12,13,19],end:19});
 assert.throws(()=>sourceMapLineCells(v,0,20),/in-bounds/);
 assert.throws(()=>sourceMapLineCells(v,1,2,{axis:'free'}),/in-bounds/);
});
test('line paints exact native tile words with destination metadata preserved by default',()=>{
 const v=lineView(),original=v.blocks.slice(),brush=sampleSourceMapBrush(v,0x300d,'art');
 const result=paintSourceMapLine(v,original,0,9,brush);
 assert.equal(result.changed,5);assert.equal(result.end,4);
 for(let i=0;i<original.length;i++)assert.equal(result.blocks[i],i<5?(original[i]&0xfc00)|13:original[i]);
 const clone=paintSourceMapLine(v,original,0,9,brush,{cloneMetadata:true});
 assert.ok(clone.blocks.slice(0,5).every(b=>b===0x300d));assert.deepEqual(original,v.blocks);
});
test('line refuses an original or moved warp atomically, not unrelated off-map events',()=>{
 const v=lineView(),original=v.blocks.slice(),brush=sampleSourceMapBrush(v,0x300d);
 v.events=[{list:'warp_events',x:2,y:0}];
 assert.throws(()=>paintSourceMapLine(v,original,0,9,brush),/declared warp at 2, 0/);
 v.events=[{list:'warp_events',x:5,y:-1}];
 assert.throws(()=>paintSourceMapLine(v,original,0,9,brush,{events:[{list:'warp_events',x:3,y:0}]}),/declared warp at 3, 0/);
 assert.equal(paintSourceMapLine(v,original,0,9,brush).changed,5);assert.deepEqual(original,v.blocks);
 assert.throws(()=>paintSourceMapLine(v,original,0,9,{...brush,map:'Other',primary:'different'}),/matching assigned/);
});
