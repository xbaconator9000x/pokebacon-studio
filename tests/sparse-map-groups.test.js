import test from'node:test';
import assert from'node:assert/strict';
import{recoverSparseMapGroupTable}from'../dist/sparse-map-groups.js';
const fixture=()=>{
 const mapTable=0x130,bankAddresses=[0x100,0x104,0x108,0x10c,0x110,0x114,0x118,0x120,0x124,0x128,0x12c],headers=new Map([[0x200,{id:'h0'}],[0x204,{id:'h1'}]]),b=new Uint8Array(0x300),v=new DataView(b.buffer),write=(p,x)=>v.setUint32(p,x,true),rom=p=>0x8000000+p;
 bankAddresses.forEach((p,i)=>write(mapTable+i*4,rom(p)));
 for(const p of [0x100,0x104,0x108,0x11c,0x120,0x124,0x128,0x12c])write(p,rom(0x200));
 write(0x11c,rom(0x204));write(0x110,0xffffffff);
 const reader={valid:(p,n)=>p>=0&&p+n<=b.length,u32:p=>v.getUint32(p,true),ptr:p=>{if(p<0||p+4>b.length)return -1;const x=v.getUint32(p,true)-0x8000000;return x>=0&&x<b.length?x:-1},headers};
 return{reader,write,seed:{start:mapTable,banks:bankAddresses.slice(0,3)},b,rom};
};
test('recover omitted bank slots and nonzero map index following null entries without renumbering',()=>{const f=fixture(),r=recoverSparseMapGroupTable(f.reader,f.seed);assert(r);assert.equal(r.banks.length,11);assert.deepEqual(r.blank,[3,4,5]);assert.deepEqual(r.maps.map(m=>m.key),['0.0','1.0','2.0','6.1','7.0','8.0','9.0','10.0']);assert.equal(r.maps[3].id,'h1');});
test('reject non-header non-sentinel cell anywhere within the proposed extended bank table',()=>{const f=fixture();f.write(0x110,0x12345678);assert.equal(recoverSparseMapGroupTable(f.reader,f.seed),null);});
test('reject reversed, duplicate or oversized bank boundaries and insufficient verified post-gap groups',()=>{const f=fixture();f.write(0x130+7*4,f.rom(0x118));assert.equal(recoverSparseMapGroupTable(f.reader,f.seed),null);const g=fixture();g.write(0x130+8*4,0);assert.equal(recoverSparseMapGroupTable(g.reader,g.seed),null);});
test('dense table stays on existing discovery path; mismatched seed refuses',()=>{const f=fixture();for(const p of [0x10c,0x110,0x114,0x118])f.write(p,f.rom(0x200));assert.equal(recoverSparseMapGroupTable(f.reader,f.seed),null);assert.equal(recoverSparseMapGroupTable(f.reader,{start:f.seed.start,banks:[0x100,0x108,0x10c]}),null);});

import{discoverNewMapSupport}from'../dist/rom-world.js';
test('sparse discovery alone never authorizes map-group append',()=>{assert.equal(discoverNewMapSupport({bankCount:106,mapGroupProfile:{sparse:true,appendSafe:false}}),null);});
