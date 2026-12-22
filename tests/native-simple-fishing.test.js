import test from 'node:test';
import assert from 'node:assert/strict';
import{findSimpleFishing,simpleFishingWrites}from'../dist/native-simple-fishing.js';
const probe=[
 ['BPEE',0,0x8cbfc,0x4975b0,'10b583b0041c174968460c225cf2e4fb00f0b4f92089013020812020215e2222a05e814217db012917dce2f7d1fc0004000c64215af2d6ff2023e25e52002623e15e890052186b4699180022895e00040014814201dd03202081002003b010bc02bc0847b0754908'],
 ['AXVE',1,0x5a66c,0x30fd20,'10b583b0041c174968460c2288f14cf800f07af92089013020812020215e2222a05e814217db012917dce6f705fc0004000c642186f13efc2023e25e52002623e15e890052186b4699180022895e00040014814201dd03202081002003b010bc02bc084720fd3008'],
 ['AXPE',2,0x5a670,0x30fcb0,'10b583b0041c174968460c2288f112f800f07af92089013020812020215e2222a05e814217db012917dce6f703fc0004000c642186f104fc2023e25e52002623e15e890052186b4699180022895e00040014814201dd03202081002003b010bc02bc0847b0fc3008'],
];
function fixture([code,rev,start,table,hex]) {
 const b=new Uint8Array(table+12);
 b.set(new TextEncoder().encode(code),0xac);b[0xbc]=rev;
 b.set(Buffer.from(hex,'hex'),start);
 b.set([0,0,0,0,40,0,10,0,70,0,30,0],table);
 return b;
}
for(const row of probe)test(row[0]+': first hook exits, original toggle restores byte-identically',()=>{
 const b=fixture(row),original=b.slice();
 assert.equal(findSimpleFishing(b)[0].value,0);
 const w=simpleFishingWrites(b,{'simple-fishing':1});
 assert.equal(w.length,1);
 const {address,bytes}=w[0];assert.equal(address,row[2]+0x1a);
 assert.deepEqual([...bytes],[0x1e,0xe0]);
 const target=address+4+((bytes[0]|bytes[1]<<8)&0x7ff)*2;
 assert.equal(target,row[2]+0x5a);assert.deepEqual([...b.slice(target,target+2)],[0,0x20]);
 b.set(bytes,address);
 assert.equal(findSimpleFishing(b)[0].value,1);
 assert.deepEqual(simpleFishingWrites(b,{'simple-fishing':1}),[]);
 for(const w of simpleFishingWrites(b,{'simple-fishing':0}))b.set(w.bytes,w.address);
 assert.deepEqual(b,original);
 for(const at of [0xac,0xbc,row[2]+0x18,row[2]+0x1a,row[2]+0x5a,row[3]+4]){
 const corrupt=b.slice();corrupt[at]^=1;
 assert.deepEqual(findSimpleFishing(corrupt),[]);
 assert.throws(()=>simpleFishingWrites(corrupt,{'simple-fishing':1}));
 }
 for(const bad of [-1,2,1.2,true,'1'])assert.throws(()=>simpleFishingWrites(b,{'simple-fishing':bad}));
 assert.deepEqual(simpleFishingWrites(b,{'unrelated':2}),[]);
});
