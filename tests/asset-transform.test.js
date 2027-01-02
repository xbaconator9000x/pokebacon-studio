import test from'node:test';
import assert from'node:assert/strict';
import{transformGrid,transformRules}from'../dist/asset-transform.js';
import{ruleRows,transformAsset}from'../dist/asset-transform-ui.js';

// 3×2 asymmetric art: a b c / d e f
const art=Uint8Array.from([1,2,3,4,5,6]);
test('quarter turns and mirrors move every pixel without changing values',()=>{
 assert.deepEqual([...transformGrid(art,3,2,'rotate-cw')],[4,1,5,2,6,3]);
 assert.deepEqual([...transformGrid(art,3,2,'rotate-ccw')],[3,6,2,5,1,4]);
 assert.deepEqual([...transformGrid(art,3,2,'mirror-x')],[3,2,1,6,5,4]);
 assert.deepEqual([...transformGrid(art,3,2,'mirror-y')],[4,5,6,1,2,3]);
 assert.deepEqual(transformGrid(transformGrid(art,3,2,'rotate-cw'),2,3,'rotate-ccw'),art);
});
test('RGBA pixels keep all four channels, including colour under transparency',()=>{
 const pixels=Uint8ClampedArray.from([9,8,7,0, 1,2,3,255]);
 assert.deepEqual([...transformGrid(pixels,2,1,'mirror-x',4)],[1,2,3,255,9,8,7,0]);
});
test('collision and layer cells follow the art, and the input is not edited',()=>{
 const source={w:3,h:2,collisionChoice:'mask',collisionMask:[[1,0,2],[null,0,1]],renderMask:[['foreground','behind','behind'],['behind','behind','ground']],name:'kept'};
 const{rules,review}=transformRules(source,'rotate-cw');
 assert.equal(review,false);assert.equal(rules.name,'kept');assert.deepEqual([rules.w,rules.h],[2,3]);
 assert.deepEqual(rules.collisionMask,[[null,1],[0,0],[1,2]]);
 assert.deepEqual(rules.renderMask,[['behind','foreground'],['behind','behind'],['ground','behind']]);
 assert.deepEqual(source.collisionMask[0],[1,0,2]);
});
test('bottom-of-art rules are cleared for review unless mirrored left to right',()=>{
 const tree={w:3,h:2,collisionChoice:'footprint',footprint:{x:0,y:1,w:1,h:1}};
 assert.deepEqual(transformRules(tree,'mirror-x').rules.footprint,{x:2,y:1,w:1,h:1});
 for(const op of['rotate-cw','rotate-ccw','mirror-y']){const r=transformRules(tree,op);assert.equal(r.review,true);assert.equal(r.rules.collisionChoice,undefined);assert.equal(r.rules.footprint,undefined);}
 assert.equal(transformRules({w:1,h:2,collisionChoice:'base'},'rotate-cw').review,true);
 assert.equal(transformRules({w:1,h:2,collisionChoice:'solid'},'rotate-cw').review,false);
});
test('cell rules that do not match whole tiles are refused before anything changes',()=>{
 globalThis.ImageData??=class{constructor(data,width,height){Object.assign(this,{data,width,height});}};
 const buffers={image:{width:2,height:1,data:new Uint8ClampedArray(8)},mask:new Uint8Array(2),initial:new Uint8ClampedArray(8),initialMask:new Uint8Array(2)};
 for(const base of[{collisionMask:[[1]]},{renderMask:[['behind']]}])assert.throws(()=>transformAsset({...buffers,base,w:2,h:1},'mirror-x'),/cannot be turned safely/);
 assert.throws(()=>transformRules({w:1.5,h:1,collisionMask:[[1]]},'mirror-x'),/Nothing was changed/);
});
test('preview uses the map walking rules',()=>{
 assert.deepEqual(ruleRows({collisionChoice:'mask',collisionMask:[[1,0],[2,null]]},2,2),['■ ·','▲ –']);
});
