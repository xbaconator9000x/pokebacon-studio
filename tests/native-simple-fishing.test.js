import test from 'node:test';
import assert from 'node:assert/strict';
import {findSimpleFishing,simpleFishingWrites as writes} from '../dist/native-simple-fishing.js';
const cases=[
 ['BPEE',0,0x8cbfc,0x4975b0,'10b583b0041c174968460c225cf2e4fb00f0b4f92089013020812020215e2222a05e814217db012917dce2f7d1fc0004000c64215af2d6ff2023e25e52002623e15e890052186b4699180022895e00040014814201dd03202081002003b010bc02bc0847b0754908'],
 ['AXVE',1,0x5a66c,0x30fd20,'10b583b0041c174968460c2288f14cf800f07af92089013020812020215e2222a05e814217db012917dce6f705fc0004000c642186f13efc2023e25e52002623e15e890052186b4699180022895e00040014814201dd03202081002003b010bc02bc084720fd3008'],
 ['AXPE',2,0x5a670,0x30fcb0,'10b583b0041c174968460c2288f112f800f07af92089013020812020215e2222a05e814217db012917dce6f703fc0004000c642186f104fc2023e25e52002623e15e890052186b4699180022895e00040014814201dd03202081002003b010bc02bc0847b0fc3008']
];
for(const [code,revision,start,table,bytes] of cases)test(code+': first hook exits, round-trip and fail closed',()=>{
 const rom=new Uint8Array(table+12);rom.set(Buffer.from(code),0xac);rom[0xbc]=revision;
 rom.set(Buffer.from(bytes,'hex'),start);rom.set(Uint8Array.of(0,0,0,0,40,0,10,0,70,0,30,0),table);
 const original=rom.slice(), address=start+0x1a, values={'simple-fishing':1};
 assert.equal(findSimpleFishing(rom)[0].value,0);
 assert.deepEqual(writes(rom,{}),[]);assert.deepEqual(writes(rom,{'simple-fishing':0}),[]);
 assert.throws(()=>writes(rom,{'simple-fishing':2}),/0 or 1/);
 const patch=writes(rom,values);assert.equal(patch.length,1);assert.equal(patch[0].address,address);
 assert.deepEqual([...patch[0].bytes],[0x1e,0xe0]);
 rom.set(patch[0].bytes,address);assert.equal(findSimpleFishing(rom)[0].value,1);
 // Thumb unconditional branch uses signed imm11 * 2 relative to instruction+4.
 const op=rom[address]|rom[address+1]<<8;
 assert.equal(address+4+((op&0x7ff)<<1),start+0x5a);
 assert.equal(rom[start+0x5a],0);assert.equal(rom[start+0x5b],0x20); // movs r0,#0
 let changed=0;for(let i=0;i<rom.length;i++)if(rom[i]!==original[i])changed++;assert.equal(changed,2);
 assert.deepEqual(writes(rom,values),[]);
 for(const w of writes(rom,{'simple-fishing':0}))rom.set(w.bytes,w.address);assert.deepEqual(rom,original);
 for(const offset of [0xac,0xbc,start,table+4,address]){
   rom[offset]^=1;assert.deepEqual(findSimpleFishing(rom),[]);assert.throws(()=>writes(rom,values),/not verified/);rom[offset]^=1;
 }
});
test('unknown/truncated ROMs fail closed; FireRed has no feature row',()=>{
 const tiny=new Uint8Array(192);tiny.set(Buffer.from('BPRE'),0xac);
 assert.deepEqual(findSimpleFishing(tiny),[]);
 assert.throws(()=>writes(tiny,{'simple-fishing':1}),/not verified/);
 tiny.set(Buffer.from('BPEE'),0xac);assert.deepEqual(findSimpleFishing(tiny),[]);
});
