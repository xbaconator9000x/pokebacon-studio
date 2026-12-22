import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {findNationalMode,nationalModeWrites} from '../dist/native-national-mode.js';
import {findRomConstants,romConstantWrites} from '../dist/rom-constants.js';
const id='national-mode-new-game';
test('unknown ROM header alone fails closed',()=>{const r=new Uint8Array(0x100000);r.set(Buffer.from('BPRE'),0xac);assert.deepEqual(findNationalMode(r),[]);assert.throws(()=>nationalModeWrites(r,{[id]:1}),/no verified/);assert.throws(()=>romConstantWrites(r,{[id]:1}),/not have/);assert.deepEqual(nationalModeWrites(r,{}),[]);});
for(const path of (process.env.PB_NATIONAL_ROMS||'').split(';').filter(Boolean)) test('private native fixture '+path.split('/').pop(),()=>{
 const r=Uint8Array.from(fs.readFileSync(path));const row=findNationalMode(r)[0];assert.ok(row);assert.equal(row.value,0);assert.equal(findRomConstants(r).find(x=>x.id===id).value,0);
 const w=romConstantWrites(r,{[id]:1});assert.equal(w.length,1);assert.equal(w[0].bytes.length,6);const p=r.slice();p.set(w[0].bytes,w[0].address);assert.equal(findNationalMode(p)[0].value,1);assert.deepEqual(nationalModeWrites(p,{[id]:1}),[]);const revert=nationalModeWrites(p,{[id]:0});p.set(revert[0].bytes,revert[0].address);assert.deepEqual(p,r);assert.throws(()=>nationalModeWrites(r,{[id]:2}),/0 or 1/);for(const a of [row.address,row.address-1,row.address+6]){const bad=r.slice();bad[a]^=1;assert.deepEqual(findNationalMode(bad),[]);assert.throws(()=>nationalModeWrites(bad,{[id]:1}));}
});
