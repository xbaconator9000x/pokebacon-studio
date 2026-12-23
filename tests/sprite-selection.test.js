import test from 'node:test';import assert from 'node:assert/strict';
import {rectangleFromPoints,selectionContains,extractSelectedPixels,clearSelectedPixels,remapClipboard,placeClipboard,moveSelectedPixels} from '../dist/sprite-selection.js';
import {DEFAULT_PALETTE,mergeLayers} from '../dist/sprite-workbench.js';
const w=8,h=8,at=(x,y)=>y*w+x,blank=()=>Array(w*h).fill(0);
const selection={x:1,y:1,w:2,h:2};
test('drag selection extracts indexes, overlap move is non-destructive and transparent holes preserve destination pixels',()=>{
 const original=blank();original[at(1,1)]=2;original[at(1,2)]=3;original[at(2,2)]=4;original[at(3,1)]=7;const before=[...original];
 assert.deepEqual(rectangleFromPoints({x:2,y:2},{x:1,y:1},w,h),selection);
 assert.deepEqual(rectangleFromPoints({x:-4,y:-8},{x:16,y:9},w,h),{x:0,y:0,w,h});
 assert.equal(selectionContains(selection,{x:2,y:2}),true);assert.equal(selectionContains(selection,{x:3,y:2}),false);
 assert.deepEqual(extractSelectedPixels(original,w,h,selection),[2,0,3,4]);
 const moved=moveSelectedPixels(original,w,h,selection,{dx:1});assert.deepEqual(moved.selection,{x:2,y:1,w:2,h:2});
 assert.deepEqual(extractSelectedPixels(moved.pixels,w,h,moved.selection),[2,7,3,4]);assert.equal(moved.pixels[at(1,1)],0);assert.equal(moved.pixels[at(1,2)],0);
 assert.deepEqual(original,before);assert.deepEqual(moveSelectedPixels(original,w,h,selection).pixels,original);
 const flipped=moveSelectedPixels(original,w,h,selection,{flipX:true});assert.deepEqual(extractSelectedPixels(flipped.pixels,w,h,selection),[0,2,4,3]);
});
test('clipboard placement clamps entire rectangle, leaves transparent holes, can flatten separate drawing layers',()=>{
 const base=blank();base[at(7,6)]=9;const clipboard={w:2,h:2,pixels:[2,0,3,4],palette:[...DEFAULT_PALETTE]};
 const result=placeClipboard(base,w,h,clipboard,DEFAULT_PALETTE,{x:12,y:20});
 assert.deepEqual(result.selection,{x:6,y:6,w:2,h:2});assert.deepEqual(extractSelectedPixels(result.pixels,w,h,result.selection),[2,9,3,4]);assert.equal(base[at(6,6)],0);
 const layer=placeClipboard(blank(),w,h,clipboard,DEFAULT_PALETTE,{x:6,y:6});assert.deepEqual(mergeLayers([{pixels:base},{pixels:layer.pixels}],w*h),result.pixels);
 assert.throws(()=>placeClipboard(base,1,1,clipboard,DEFAULT_PALETTE,{x:0,y:0}),/larger/);
});
test('cross-palette paste remaps only exact visible colours and retains zero transparency',()=>{
 const src=[...DEFAULT_PALETTE],dst=[...src];[dst[2],dst[5]]=[dst[5],dst[2]];const clipboard={w:2,h:1,pixels:[2,0],palette:src};
 assert.deepEqual(remapClipboard(clipboard,dst),[5,0]);assert.deepEqual(remapClipboard(clipboard,src),[2,0]);
 const missing=[...dst];missing[5]='#000000';missing[0]=src[2];assert.throws(()=>remapClipboard(clipboard,missing),/does not have all copied colours/);
});
test('clipped selection rejects any lost opaque destination atomically, clear only edits active clip',()=>{
 const pixels=blank(),clip=blank();pixels[at(1,1)]=2;clip[at(1,1)]=1;const before=[...pixels];
 assert.throws(()=>moveSelectedPixels(pixels,w,h,selection,{dx:3,clip}),/outside this clipped layer/);assert.deepEqual(pixels,before);
 assert.throws(()=>placeClipboard(pixels,w,h,{w:1,h:1,pixels:[2],palette:[...DEFAULT_PALETTE]},DEFAULT_PALETTE,{x:4,y:4},{clip}),/outside this clipped layer/);assert.deepEqual(pixels,before);
 assert.equal(clearSelectedPixels(pixels,w,h,selection,{clip})[at(1,1)],0);
});
