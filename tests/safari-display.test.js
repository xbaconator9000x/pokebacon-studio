import test from 'node:test';
import assert from 'node:assert/strict';
import {findSafariSteps,safariStepWrites} from '../dist/native-safari-steps.js';
// Synthetic FireRed 1.0 image: only the bytes the patch recognises. No game data.
const hex=h=>Uint8Array.from(h.match(/../g),x=>parseInt(x,16));
function image(){
 const rom=new Uint8Array(0x1000000);rom.set(new TextEncoder().encode('BPRE'),0xac);rom[0xbc]=0;
 const FR='088001bc0047949903029699030200b5fff7e1ff04490020087003490020088001bc00470000949903029699030200b5fff7bfff002806d004490888013808800004002803d0002005e0969903020248',pre='000000b51120b3f7e2fffff7eaff04491e2008700449';
 rom.set(hex(pre),0xa0ed8-pre.length/2);rom.set(hex('96229200101c'),0xa0ed8);rom.set(hex(FR),0xa0ed8+6);
 rom.set(hex('0323'),0x6eea0);rom.set(hex('962189000122032399f7e2ff'),0x6eea8);rom.fill(255,0xf02000,0xf03000);
 return rom;
}
const apply=(rom,writes)=>{const o=rom.slice();for(const w of writes)o.set(w.bytes,w.address);return o;};
test('FireRed 1.0 Start menu uses the real step limit and enough digits',()=>{
 const rom=image();assert.equal(findSafariSteps(rom)[0].value,600);
 const a=apply(rom,safariStepWrites(rom,{'safari-steps':1500}));
 assert.equal(findSafariSteps(a)[0].value,1500);assert.equal(a[0x6eea0],4);
 assert.deepEqual([...a.subarray(0x6eea8,0x6eeac)],[0,0x4b,0x18,0x47]);
 assert.equal(new DataView(a.buffer).getUint32(0x6eeac,true),0x8000000+0xf02000+1,'Thumb bit set');
 assert.equal(new DataView(a.buffer).getUint32(0xf02000+12,true),1500);assert.equal(new DataView(a.buffer).getUint32(0xf02000+16,true),0x806eeb1);
 assert.equal(safariStepWrites(a,{'safari-steps':1500}).length,0,'repeat is a no-op');
 assert.equal(apply(a,safariStepWrites(a,{'safari-steps':60000}))[0x6eea0],5);
 assert.deepEqual(apply(a,safariStepWrites(a,{'safari-steps':600})),rom,'600 restores stock bytes exactly');
});
test('display patch is skipped when its space is not erased',()=>{
 const rom=image();rom[0xf02005]=7;const w=safariStepWrites(rom,{'safari-steps':1500});
 assert.ok(w.every(x=>x.address!==0x6eea8&&x.address!==0xf02000));
});
