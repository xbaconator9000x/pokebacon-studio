import test from'node:test';
import assert from'node:assert/strict';
import{auditNativeLayerBank,planNativeLayerBankRepair}from'../dist/source-metatile-layer-audit.js';
const bytes=(n)=>Uint8Array.from({length:n},(_,i)=>i%251);
const attrs=(a,w)=>{const b=new Uint8Array(a.length*w),v=new DataView(b.buffer);a.forEach((x,i)=>w===2?v.setUint16(i*w,x,true):v.setUint32(i*w,x,true));return b;};
const fixture=()=>({reference:{tiles:bytes(16*16),attributes:attrs(Array.from({length:16},(_,i)=>0x20000000+i),4),attributeSize:4},target:{tiles:bytes(17*16),attributes:attrs(Array.from({length:17},(_,i)=>(i===16?1:i%2?2:0)*4096+i),2),attributeSize:2}});
test('exact compact truncated-like layer bank; preserves behavior/all non-layer bits and appended ids',()=>{const {target,reference}=fixture(),before=target.attributes.slice(),a=auditNativeLayerBank(target,reference);assert.equal(a.status,'exact-art');assert.equal(a.truncatedLike,true);assert.equal(a.changes.length,16);const p=planNativeLayerBankRepair(target,reference,a.changes);const v=new DataView(p.attributes.buffer);for(let i=0;i<16;i++)assert.equal(v.getUint16(i*2,true),0x1000+i);assert.equal(v.getUint16(32,true),0x1010);assert.deepEqual(before,target.attributes);assert.equal(auditNativeLayerBank({...target,attributes:p.attributes},reference).changes.length,0);});
test('a legitimate difference is not automatically fixed; explicit one-index approval, stale/duplicate rejected',()=>{const {target,reference}=fixture();const a=auditNativeLayerBank(target,reference);assert.throws(()=>planNativeLayerBankRepair(target,reference,[]));const p=planNativeLayerBankRepair(target,reference,[a.changes[0]]);assert.equal(p.attributes[3],target.attributes[3]);assert.throws(()=>planNativeLayerBankRepair(target,reference,[{...a.changes[0],from:1}]));assert.throws(()=>planNativeLayerBankRepair(target,reference,[a.changes[0],a.changes[0]]));});
test('non-identical art/invalid packing fails closed',()=>{const {target,reference}=fixture();const wrong={...target,tiles:target.tiles.slice()};wrong.tiles[14]^=1;assert.equal(auditNativeLayerBank(wrong,reference).status,'different-art');assert.throws(()=>planNativeLayerBankRepair(wrong,reference,[{index:0,from:0,to:1}]));assert.throws(()=>auditNativeLayerBank({...target,attributes:new Uint8Array(2)},reference));});
test('32-bit target preserves native behavior terrain encounter unrelated bit fields',()=>{let t={tiles:bytes(16),attributes:attrs([0x9fffffff],4),attributeSize:4},r={tiles:bytes(16),attributes:attrs([0x40000000],4),attributeSize:4};const change=auditNativeLayerBank(t,r).changes;const out=planNativeLayerBankRepair(t,r,change);assert.equal(new DataView(out.attributes.buffer).getUint32(0,true),0xdfffffff);});

import {sourceMetatileFixture} from '../scripts/synthetic-source-metatile-banks.mjs';
import {sourceTilesetMetatiles,encodePorymapBvd,snapshotSourceBvdEdit,applySourceBvdEdits,parsePorymapBvd} from '../dist/decomp-project.js';
import {auditMetatileDonor,repairMetatileDonor} from '../dist/source-metatile-layer-audit.js';
export function auditFixture(){
 const f=sourceMetatileFixture(),enc=new TextEncoder(),p='include/global.fieldmap.h';
 f.set(p,enc.encode(new TextDecoder().decode(f.get(p))+'\n#define METATILE_ATTR_BEHAVIOR_MASK 0xFF\n#define METATILE_ATTR_LAYER_MASK 0xF000\n'));
 for(const [n,b]of f)if(n.endsWith('metatile_attributes.bin'))f.set(n,new Uint8Array(b.length/2));
 const a='data/tilesets/primary/synthetic/metatile_attributes.bin';f.set(a,attrs(Array.from({length:32},(_,i)=>(i===31?1:i%2?2:0)*4096+i),2));
 const bank=sourceTilesetMetatiles(f,'EarlyTown').banks[0],donor=encodePorymapBvd('FRLG',bank.tiles.slice(0,16*16),attrs(Array.from({length:16},(_,i)=>0x20000000+100+i),4));
 return {f,bank,donor};
}
test('donor comparison queues exact owner-bound native source; exports only one attr bank, both owners and appended records retained',()=>{
 const {f,bank,donor}=auditFixture(),a=auditMetatileDonor(bank.data,donor,bank);
 assert.equal(a.changes.length,16);assert.equal(a.behaviors.length,16);assert.deepEqual(a.owners,['EarlyTown','EmeraldTown']);assert.equal(a.appendedCount,16);
 const after=repairMetatileDonor(bank.data,donor,bank,a.changes);assert.throws(()=>snapshotSourceBvdEdit(bank,after,false),/Confirm/);const edit=snapshotSourceBvdEdit(bank,after,true),result=applySourceBvdEdits(f,{tilesetBvdEdits:[edit]}).files;
 assert.deepEqual([...result].filter(([p,b])=>!b.every((v,i)=>v===f.get(p)[i])).map(([p])=>p),[bank.attrPath]);
 const next=sourceTilesetMetatiles(result,'EmeraldTown').banks[0];assert.equal(auditMetatileDonor(next.data,donor,next).changes.length,0);assert.equal(auditMetatileDonor(next.data,donor,next).behaviors.length,16);
 assert.deepEqual(next.attributes.slice(32),bank.attributes.slice(32));assert.deepEqual(next.tiles,bank.tiles);
 assert.throws(()=>applySourceBvdEdits(result,{tilesetBvdEdits:[edit]}),/changed/);
});
test('different tile words are refused, changed behavior is never silently translated',()=>{
 const {bank,donor}=auditFixture(),d=parsePorymapBvd(donor);d.tiles[0]=1;const wrong=encodePorymapBvd(d.family,d.tiles,d.attributes);assert.equal(auditMetatileDonor(bank.data,wrong,bank).status,'different-art');assert.throws(()=>repairMetatileDonor(bank.data,wrong,bank,[{index:0,from:0,to:1}]));
 const t=parsePorymapBvd(bank.data);t.tiles[0]=1;assert.throws(()=>auditMetatileDonor(encodePorymapBvd(t.family,t.tiles,t.attributes),donor,bank),/graphics changed/);
});
