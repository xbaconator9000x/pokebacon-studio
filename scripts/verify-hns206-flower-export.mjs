import fs from 'node:fs';
import assert from 'node:assert/strict';
import {GbaMaps} from '../dist/rom.js';
import {HNS206_ANIMATION_SOURCE} from '../dist/hns206-tile-animation.js';
import {HNS_FLOWERS,hns206FlowerFrames,verifiedHns206Tiles} from '../dist/hns206-tile-animation.js';

const [original,edited]=process.argv.slice(2);
if(!original||!edited)throw Error('Usage: node scripts/verify-hns206-flower-export.mjs ORIGINAL.gba EDITED.gba');
const a=new Uint8Array(fs.readFileSync(original)),b=new Uint8Array(fs.readFileSync(edited));
const ar=await new GbaMaps(a).discover(),br=await new GbaMaps(b).discover();
assert.ok(await verifiedHns206Tiles(ar,HNS206_ANIMATION_SOURCE));
const m=ar.byKey('0.21'),n=br.byKey('0.21');
assert.deepEqual(ar.blocks(m),br.blocks(n));
assert.deepEqual(ar.events(m),br.events(n));
const before=hns206FlowerFrames(ar,m,true),after=hns206FlowerFrames(br,n,true);
assert.equal(before?.length,5);assert.equal(after?.length,5);
const swap=n=>({9:12,10:13,11:14}[n]??n),allowed=new Set(),diff=[];
for(let i=0;i<5;i++){
 const call=HNS_FLOWERS.table+i*4,ptr=br.ptr(call);
 assert.notEqual(ar.ptr(call),ptr);
 assert.deepEqual(after[i],before[i].map(n=>swap(n&15)|swap(n>>4)<<4));
 for(let d=0;d<4;d++)allowed.add(call+d);
 for(let d=0;d<128;d++)allowed.add(ptr+d);
}
for(let at=0;at<a.length;at++)if(a[at]!==b[at]&&!allowed.has(at))diff.push(at);
assert.deepEqual(diff,[],'Only five private flower frames and their native table pointers may change');
console.log('All five flower frames replaced. Original animated callback, timing, other frame data and map bytes preserved.');
