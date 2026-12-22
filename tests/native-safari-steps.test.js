import test from 'node:test';
import assert from 'node:assert/strict';
import {findSafariSteps,safariStepWrites} from '../dist/native-safari-steps.js';
const FR='088001bc0047949903029699030200b5fff7e1ff04490020087003490020088001bc00470000949903029699030200b5fff7bfff002806d004490888013808800004002803d0002005e0969903020248';
const RS='088001bc0047088803020a88030200b5fff7dfff00f075f804490020087003490020088001bc00470000088803020a88030200b5fff7bbff002808d000f079f904490888013808800004002803d0002005e00a8803020248';
const EM='08800548002101700548017001bc004700004ca003024ea0030250a0030251a0030200b50948007809490978f2f795f9fff7cfff00f08df806490020087005490020088001bc0047000050a0030251a003024ca003024ea00302';
const cases=[
 ['BPRE',0,0xa0ed8,600,'000000b51120b3f7e2fffff7eaff04491e2008700449',FR],
 ['BPRE',1,0xa0eec,600,'000000b51120b3f7e2fffff7eaff04491e2008700449',FR],
 ['BPGE',1,0xa0ec0,600,'000000b51120b3f7f8fffff7eaff04491e2008700449',FR],
 ['AXVE',1,0xc81f0,500,'11208af788fffff7eaff00f088f804491e2008700449',RS],
 ['AXPE',2,0xc81f0,500,'11208af788fffff7eaff00f088f804491e2008700449',RS],
 ['BPEE',0,0xfc0ec,500,'112088f774fbfff7eaff00f0b0f807491e2008700749',EM]
];
function fixture([code,rev,at,base,pre,post]){
 const rom=new Uint8Array(at+200);
 rom.set(new TextEncoder().encode(code),0xac);rom[0xbc]=rev;
 rom.set(Buffer.from(pre,'hex'),at-pre.length/2);
 rom.set(base===600?[0x96,0x22,0x92,0,0x10,0x1c]:[0xfa,0x22,0x52,0,0x10,0x1c],at);
 rom.set(Buffer.from(post,'hex'),at+6);return rom;
}
function apply(rom,writes){const c=rom.slice();for(const w of writes)c.set(w.bytes,w.address);return c;}
for(const entry of cases)test(entry[0]+':'+entry[1]+' Safari initializer round-trip',()=>{
 const rom=fixture(entry),at=entry[2],vanilla=entry[3];assert.equal(findSafariSteps(rom)[0].value,vanilla);
 for(const value of [1,255,256,257,1000,32768,65535]){
  const writes=safariStepWrites(rom,{'safari-steps':value});
  assert.equal(writes.length,1);assert.equal(writes[0].address,at);assert.equal(writes[0].bytes.length,6);
  const patched=apply(rom,writes);assert.equal(findSafariSteps(patched)[0].value,value);
  assert.deepEqual(patched.slice(0,at),rom.slice(0,at));assert.deepEqual(patched.slice(at+6),rom.slice(at+6));
  assert.deepEqual(apply(patched,safariStepWrites(patched,{'safari-steps':vanilla})),rom);
 }
 for(const value of [0,65536,1.5,'600',null,NaN])assert.throws(()=>safariStepWrites(rom,{'safari-steps':value}));
 for(const corruptAt of [at-1,at+3,at+6,0xbc]){
  const corrupt=rom.slice();corrupt[corruptAt]^=0x80;assert.deepEqual(findSafariSteps(corrupt),[]);
  assert.throws(()=>safariStepWrites(corrupt,{'safari-steps':10}));
 }
 assert.deepEqual(safariStepWrites(rom,{'safari-steps':vanilla}),[]);
 assert.deepEqual(safariStepWrites(rom,{'foo':2}),[]);
});
