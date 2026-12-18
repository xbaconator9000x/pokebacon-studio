import fs from 'node:fs';
import assert from 'node:assert/strict';
import {GbaMaps} from '../dist/rom.js';
import {HNS206_ANIMATION_SOURCE} from '../dist/hns206-tile-animation.js';
import {hns206JohtoLoops,verifiedHns206Tiles} from '../dist/hns206-tile-animation.js';

const [source,edited]=process.argv.slice(2);
if(!source||!edited)throw Error('Usage: node scripts/verify-hns206-water-export.mjs ORIGINAL.gba EDITED.gba');
const [a,b]=[source,edited].map(path=>new Uint8Array(fs.readFileSync(path)));
assert.equal(a.length,b.length);
const ar=await new GbaMaps(a).discover(),br=await new GbaMaps(b).discover();
assert.ok(await verifiedHns206Tiles(ar,HNS206_ANIMATION_SOURCE));
const m=ar.byKey('0.29'),n=br.byKey('0.29');
assert.ok(m&&n);
assert.deepEqual(ar.blocks(m),br.blocks(n));
assert.deepEqual(ar.events(m),br.events(n));
assert.deepEqual([m.layout.primary,m.layout.secondary],[n.layout.primary,n.layout.secondary]);
const original=hns206JohtoLoops(ar,m,true),reopened=hns206JohtoLoops(br,n,true);
assert.equal(original?.length,3);assert.equal(reopened?.length,3);
assert.deepEqual(original[0],reopened[0],'Flowers stay untouched');
const swap=n=>({1:9,2:10,3:11,4:12,5:13,6:14,7:15,8:2}[n]??n),allowed=new Set();
for(let j=1;j<original.length;j++){
 const old=original[j],next=reopened[j];
 assert.equal(new Set(next.frames.map(f=>f.join())).size,new Set(old.frames.map(f=>f.join())).size);
 for(let i=0;i<old.count;i++){
  const src=old.sources[i],dst=next.sources[i],call=old.table+i*4;
  assert.notEqual(src,dst);
  const expected=Uint8Array.from(old.frames[i],n=>swap(n&15)|swap(n>>4)<<4);
  assert.deepEqual(Uint8Array.from(next.frames[i]),expected);
  const complete=a.slice(src,src+old.storage);complete.set(expected,old.offset);
  assert.deepEqual(b.slice(dst,dst+old.storage),complete,'Original bytes outside the waterfall window must survive');
  assert.deepEqual(b.slice(src,src+old.storage),a.slice(src,src+old.storage),'Original frame storage must survive');
  for(let d=0;d<4;d++)allowed.add(call+d);
  for(let d=0;d<old.storage;d++)allowed.add(dst+d);
 }
}
for(let at=0;at<a.length;at++)if(a[at]!==b[at]&&!allowed.has(at))throw Error('Unexpected changed byte at '+at.toString(16));
console.log('Eight shore frames and eight waterfall frames reproduced exactly. Flower pointers, map, native code, frame suffixes and prefixes are unchanged.');
