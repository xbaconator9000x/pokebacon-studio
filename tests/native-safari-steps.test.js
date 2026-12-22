import test from 'node:test';
import assert from 'node:assert/strict';
import { findSafariSteps,safariStepWrites } from '../dist/native-safari-steps.js';
const FR='088001bc0047949903029699030200b5fff7e1ff04490020087003490020088001bc00470000949903029699030200b5fff7bfff002806d004490888013808800004002803d0002005e0969903020248';
const RS='088001bc0047088803020a88030200b5fff7dfff00f075f804490020087003490020088001bc00470000088803020a88030200b5fff7bbff002808d000f079f904490888013808800004002803d0002005e00a8803020248';
const profiles=[
 ['BPRE',0,0xa0ed8,600,'000000b51120b3f7e2fffff7eaff04491e2008700449',FR],
 ['BPRE',1,0xa0eec,600,'000000b51120b3f7e2fffff7eaff04491e2008700449',FR],
 ['BPGE',1,0xa0ec0,600,'000000b51120b3f7f8fffff7eaff04491e2008700449',FR],
 ['AXVE',1,0xc81f0,500,'11208af788fffff7eaff00f088f804491e2008700449',RS],
 ['AXPE',2,0xc81f0,500,'11208af788fffff7eaff00f088f804491e2008700449',RS],
 ['BPEE',0,0xfc0ec,500,'112088f774fbfff7eaff00f0b0f807491e2008700749','08800548002101700548017001bc004700004ca003024ea0030250a0030251a0030200b50948007809490978f2f795f9fff7cfff00f08df806490020087005490020088001bc0047000050a0030251a003024ca003024ea00302']
];
for(const [code,version,at,def,pre,post] of profiles){
 test(code+':'+version+' Safari initializer round-trip',()=>{
  const rom=new Uint8Array(0x100000);rom.set(Buffer.from(code),0xac);rom[0xbc]=version;
  rom.set(Buffer.from(pre,'hex'),at-pre.length/2);rom.set(Buffer.from(def===600?'96229200101c':'fa225200101c','hex'),at);rom.set(Buffer.from(post,'hex'),at+6);
  const orig=rom.slice(); const r=findSafariSteps(rom);assert.equal(r.length,1);assert.equal(r[0].id,'safari-steps');assert.equal(r[0].value,def);
  assert.deepEqual(safariStepWrites(rom,{}),[]);assert.deepEqual(safariStepWrites(rom,{'safari-steps':def}),[]);
  for(const v of [1,4,255,256,999,65535,def]){
   const [w]=safariStepWrites(rom,{'safari-steps':v});assert.equal(w.address,at);assert.equal(w.bytes.length,6);rom.set(w.bytes,w.address);
   assert.equal(findSafariSteps(rom)[0].value,v);
   assert.deepEqual(rom.slice(0,at),orig.slice(0,at));assert.deepEqual(rom.slice(at+6),orig.slice(at+6));
  }
  assert.deepEqual(rom,orig);
  for(const v of [0,-1,65536,3.5,'500',null,NaN])assert.throws(()=>safariStepWrites(rom,{'safari-steps':v}),/whole number/);
  for(const address of [at-1,at,at+6,0xbc]){
   const corrupt=orig.slice();corrupt[address]^=1;
   assert.deepEqual(findSafariSteps(corrupt),[]);assert.throws(()=>safariStepWrites(corrupt,{'safari-steps':99}),/not recognised/);
  }
 });
}
test('unknown and short ROMs fail closed',()=>{
 for(const rom of [null,new Uint8Array(12),new Uint8Array(0x100000)]){
  assert.deepEqual(findSafariSteps(rom),[]);assert.deepEqual(safariStepWrites(rom,{}),[]);
  assert.throws(()=>safariStepWrites(rom,{'safari-steps':99}),/not recognised/);
 }
});
