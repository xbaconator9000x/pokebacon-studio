import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {encodeScriptText as E} from '../dist/script-engine.js';
import {RomOutput} from '../dist/rom-writer.js';
import {stageROMHex,validateHexStudio,installROMHexEdits,hexState} from '../dist/native-hex-workspace.js';
import {previewTextRepoint as P,stageTextRepoint as S,discardTextRepoint as D,installSafeTableRepoints as I} from '../dist/hma-pointer-navigation.js';
const old=E('Hello'),replacement=E('Hello, a much longer line!\\nWelcome.');
const ptr=(b,at,target)=>new DataView(b.buffer,b.byteOffset,b.byteLength).setUint32(at,0x08000000+target,true);
const get=(b,at)=>new DataView(b.buffer,b.byteOffset,b.byteLength).getUint32(at,true)-0x08000000;
const fixture=()=>{const b=new Uint8Array(8192);b.fill(255);b.set(old,0x600);ptr(b,0x321,0x600);ptr(b,0x440,0x600);return b;};
const args=()=>({address:0x600,original:old,replacement});
const queue=(p,b)=>{const r=P(p,'s',b,args());S(p,'s',b,r,r.sites);return r;};
test('all direct aligned and packed text owners reviewed and relocated in real writer; cold reload and reimport',()=>{
 const p={},b=fixture(),before=b.slice();const r=P(p,'s',b,args());assert.deepEqual(r.sites,[0x321,0x440]);assert.deepEqual(p,{});
 assert.throws(()=>S(p,'s',b,r,[0x321]),/every direct/);assert.deepEqual(p,{});
 S(p,'s',b,r,r.sites);assert.ok(validateHexStudio(p.hexStudio));const reopened=JSON.parse(JSON.stringify(p));
 const out=new RomOutput(b),results=I(reopened,'s',b,out);assert.equal(results.length,1);const [result]=results;assert.equal(result.kind,'text');
 assert.equal(result.updatedPointers,2);assert.equal(get(out.bytes,0x321),result.newAddress);assert.equal(get(out.bytes,0x440),result.newAddress);
 assert.deepEqual(out.bytes.slice(result.newAddress,result.newAddress+replacement.length),replacement);
 assert.deepEqual(out.bytes.slice(0x600,0x600+old.length),old);assert.deepEqual(b,before);
 const expected=before.slice();ptr(expected,0x321,result.newAddress);ptr(expected,0x440,result.newAddress);expected.set(replacement,result.newAddress);
 assert.deepEqual(out.bytes,expected);
 assert.deepEqual(P({},'new',out.bytes,{address:result.newAddress,original:replacement,replacement:E('Yet another much longer replacement line!')}).sites,[0x321,0x440]);
});
test('interior, header, staged and missing references fail closed',()=>{
 let b=fixture(),p={};ptr(b,0x500,0x601);assert.throws(()=>P(p,'s',b,args()),/interior/);
 b=fixture();ptr(b,0x100,0x600);assert.throws(()=>P(p,'s',b,args()),/header/);
 b=fixture();stageROMHex(p,'s',b,0x600,Uint8Array.of(0));assert.throws(()=>P(p,'s',b,args()),/staged raw edit/);
 b=fixture();b.fill(255,0x321,0x325);b.fill(255,0x440,0x444);assert.throws(()=>P({},'s',b,args()),/direct candidate/);
});
test('source drift, no growth, embedded terminator/control token and unknown source rejected',()=>{
 const p={},b=fixture(),r=P(p,'s',b,args());assert.throws(()=>S(p,'different',b,r,r.sites),/same original/);
 assert.throws(()=>P(p,'s',b,{...args(),original:E('World')}),/do not match/);
 assert.throws(()=>P(p,'s',b,{...args(),replacement:old}),/longer/);
 assert.throws(()=>P(p,'s',b,{...args(),replacement:Uint8Array.of(1,255,2,3,4,5,6,255)}),/terminator/);
 assert.throws(()=>P(p,'s',b,{...args(),replacement:Uint8Array.of(1,252,2,3,4,5,6,255)}),/control tokens/);
 ptr(b,0x460,0x600);assert.throws(()=>S(p,'s',b,r,r.sites),/changed after review/);assert.deepEqual(p,{});
});
test('queued plans reject overlapping edits, additional compiler users and malformed stored plans atomically',()=>{
 const p={},b=fixture();queue(p,b);assert.throws(()=>P(p,'s',b,args()),/queued text/);
 const out=new RomOutput(b);out.write(0x321,b.slice(0x321,0x325));const before=out.bytes.slice();assert.throws(()=>I(p,'s',b,out),/Other native edits/);assert.deepEqual(out.bytes,before);
 const other=new RomOutput(b),word=Uint8Array.of(0,6,0,8);other.write(0x500,word);assert.throws(()=>I(p,'s',b,other),/introduces a new reference/);assert.equal(other.allocations.length,0);
 const bad=JSON.parse(JSON.stringify(p));bad.hexStudio.sources.s.textRepoints[0].replacement[0]=256;
 assert.throws(()=>validateHexStudio(bad.hexStudio),/Invalid saved/);
 const drift=JSON.parse(JSON.stringify(p));stageROMHex(drift,'s',b,0x600,Uint8Array.of(0));const changed=new RomOutput(b);installROMHexEdits(drift,'s',b,changed);assert.throws(()=>I(drift,'s',b,changed),/staged raw edit/);assert.equal(changed.allocations.length,0);
});
test('discard only selected plan; allocation failure keeps output unchanged',()=>{
 const p={},b=fixture();queue(p,b);const second=E('Bye'),long=E('Goodbye, my friend');b.set(second,0x650);ptr(b,0x550,0x650);
 const r=P(p,'s',b,{address:0x650,original:second,replacement:long});S(p,'s',b,r,r.sites);
 const out=new RomOutput(b),base=out.bytes.slice(),real=out.allocate;out.allocate=function(...args){if(this.allocations.length)throw Error('injected failure');return real.apply(this,args);};
 assert.throws(()=>I(p,'s',b,out),/injected failure/);assert.deepEqual(out.bytes,base);assert.deepEqual(out.allocations,[]);assert.deepEqual(out.writes,[]);
 D(p,'s',0x600);assert.equal(hexState(p,'s').textRepoints.length,1);assert.equal(I(p,'s',b,new RomOutput(b)).length,1);
});
test('actual mobile UI and compile export use one text relocation path',()=>{
 const ui=fs.readFileSync(new URL('../dist/hma-hex-ui.js',import.meta.url),'utf8');
 for(const key of ['hmaTextGrow','hmaGrowPreview','hmaGrowApply','data-hma-grow-owner','data-hma-text-discard','stageTextRepoint','installSafeTableRepoints'])assert(ui.includes(key));
});
