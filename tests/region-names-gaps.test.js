import test from 'node:test';import assert from 'node:assert/strict';
import {GbaMaps} from '../dist/rom.js';
const L=c=>0xbb+(c.charCodeAt(0)-65);
// Region map names where sections are unnamed (empty text) and the table has a long hole, as in Heart & Soul.
test('region names survive empty names and long gaps',()=>{
  const size=0x10000,b=new Uint8Array(size),v=new DataView(b.buffer),TABLE=0x4000,TEXT=0x8000;
  let tp=TEXT;const put=s=>{const at=tp;for(const ch of s)b[tp++]=ch===' '?0:L(ch);b[tp++]=0xff;return 0x08000000+at;};
  const empty=put('');const entries=[];
  for(let i=0;i<30;i++)entries.push([1+i%7,1+i%5,1,1,put('PLACE '+String.fromCharCode(65+i%26)+String.fromCharCode(65+(i*3)%26))]);
  for(let i=0;i<3;i++)entries.push([2,2,1,1,empty]);
  for(let i=0;i<20;i++)entries.push([0,0,0,0,0]);
  for(let i=0;i<4;i++)entries.push([3,3,1,1,put('FAR '+String.fromCharCode(65+i)+'ZONE')]);
  entries.forEach((e,i)=>{const at=TABLE+i*8;b[at]=e[0];b[at+1]=e[1];b[at+2]=e[2];b[at+3]=e[3];v.setUint32(at+4,e[4],true);});
  v.setUint32(0x100,0x08000000+TABLE,true);
  const r=new GbaMaps(b.buffer,'t.gba');r.findRegionNames();
  assert.equal(r.nameTable,TABLE);
  assert.equal(r.names[0],'PLACE AA');
  assert.equal(r.names[30]??null,null);
  assert.equal(r.names[53],'FAR AZONE');
  assert.equal(r.names.filter(Boolean).length,34);
});
