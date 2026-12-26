import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {hmaSourceFingerprint,parseHmaRawAutomation,previewHmaRawAutomation,applyReviewedHmaRawAutomation,exportHmaRawAutomation} from '../dist/hma-raw-automation.js';
import {stageROMHex,stageROMHexBatch,hexState,installROMHexEdits,validateHexStudio} from '../dist/native-hex-workspace.js';
const sourceId='hma-format-exact';
const fixture=()=>{const rom=new Uint8Array(4096);rom.set([66,80,82,69],0xac);return rom;};
const hash=rom=>createHash('sha256').update(rom).digest('hex');
const script='\uFEFF# user patch comment\r\n@!game(BPRE1) @400 @!put(AABB)\r\n@!game(BPRE0_BPGE0) @400 @!put(1122)\r\n@!game(All) @480 @!put(334455) # raw\r\n';
test('official explicit raw-put grammar, exact game+revision gating, immutable preview and shared export',async()=>{
 const rom=fixture(),p={},sha=hash(rom);assert.equal(await hmaSourceFingerprint(rom),sha);const original=rom.slice();
 const parsed=parseHmaRawAutomation(rom,script,sha);assert.equal(parsed.game,'BPRE0');assert.equal(parsed.skipped,1);assert.deepEqual(parsed.ranges.map(({at,bytes})=>[at,bytes]),[[0x400,[17,34]],[0x480,[51,68,85]]]);
 const review=previewHmaRawAutomation(p,sourceId,rom,script,sha);assert.equal(review.changed,5);assert.equal(review.requiresExactSource,false);assert.equal(hexState(p,sourceId),null);
 assert.equal(applyReviewedHmaRawAutomation(p,sourceId,rom,review,sha).changed,5);assert.deepEqual(rom,original);assert.ok(validateHexStudio(p.hexStudio));
 const saved=JSON.parse(JSON.stringify(p));const output={bytes:rom.slice(),writes:[],write(address,bytes){this.bytes.set(bytes,address);this.writes.push({address,length:bytes.length});}};
 assert.equal(installROMHexEdits(saved,sourceId,rom,output).bytes,5);const expected=rom.slice();expected.set([17,34],0x400);expected.set([51,68,85],0x480);assert.deepEqual(output.bytes,expected);
 const hma=exportHmaRawAutomation(saved,sourceId,rom,sha);assert.match(hma,/^# PokeBacon source SHA-256: [a-f0-9]{64}/);assert.match(hma,/@400 @!put\(1122\)/);
 const other={};const rereview=previewHmaRawAutomation(other,sourceId,rom,hma,sha);assert.equal(rereview.requiresExactSource,true);applyReviewedHmaRawAutomation(other,sourceId,rom,rereview,sha);assert.deepEqual(hexState(other,sourceId).patches,hexState(saved,sourceId).patches);
 const different=rom.slice();different[100]^=1;assert.throws(()=>previewHmaRawAutomation({},sourceId,different,hma,hash(different)),/different exact original ROM/);
});
test('unsafe or ambiguous smart scripts are refused completely, even in inactive sections',()=>{
 const rom=fixture(),sha=hash(rom);
 const invalid=['@400 01 02','@anchor @!put(11)','@!put(11)','@400 @!put(1)','@400 @!put(11 22)','@400 @!put(XX)','@100 @!put(11)','@FFF @!put(1122)','@400 @!put(11) @400 @!put(22)','@400 @!importimage(../file.png)','@400 .thumb\nmovs r0,#1\n.end','@!game(BPRE1) .python\nprint("no")\n.end\n@!game(All) @400 @!put(11)','@!game(BPRE) @400 @!put(11)','@!game(BPRE1) @400 @!put(11)','@!game(All) @400 @!put(11) @!game(BPRE0) @!put(22)','# PokeBacon source SHA-256: invalid\n@400 @!put(11)','@400 @!put('+ 'AB'.repeat(4097)+')'];
 for(const text of invalid){const p={};assert.throws(()=>previewHmaRawAutomation(p,sourceId,rom,text,sha),{message:/./},text.slice(0,60));assert.equal(hexState(p,sourceId),null);}
});
test('source, review, staged conflicts, table/relocation ownership and whole-batch rollback',()=>{
 const rom=fixture(),sha=hash(rom),p={},review=previewHmaRawAutomation(p,sourceId,rom,script,sha);
 assert.throws(()=>applyReviewedHmaRawAutomation(p,'other',rom,review,sha),/another exact/);
 const forged=structuredClone(review);forged.ranges[0].bytes[0]^=1;assert.throws(()=>applyReviewedHmaRawAutomation(p,sourceId,rom,forged,sha),/stale/);
 stageROMHex(p,sourceId,rom,0x480,Uint8Array.of(99));const check=JSON.stringify(p);assert.throws(()=>applyReviewedHmaRawAutomation(p,sourceId,rom,review,sha),/conflicts/);assert.equal(JSON.stringify(p),check);
 const state=hexState(p,sourceId);state.tables=[{address:0x400,stride:1,count:1}];assert.throws(()=>previewHmaRawAutomation(p,sourceId,rom,script,sha),/typed-table/);state.tables=[];
 state.repoints=[{address:0x700,length:1,sites:[0x400]}];assert.throws(()=>previewHmaRawAutomation(p,sourceId,rom,script,sha),/relocation/);assert.throws(()=>exportHmaRawAutomation(p,sourceId,rom,sha),/pending relocations/);state.repoints=[];
 const snapshot=JSON.stringify(p);assert.throws(()=>stageROMHexBatch(p,sourceId,rom,[{at:0x400,bytes:Uint8Array.of(1,2)},{at:0x401,bytes:Uint8Array.of(3)}]),/overlap/);assert.equal(JSON.stringify(p),snapshot);
 assert.throws(()=>stageROMHexBatch(p,sourceId,rom,[{at:0x400,bytes:Uint8Array.of(1)},{at:0x1000,bytes:Uint8Array.of(4)}]),/inside the original ROM/);assert.equal(JSON.stringify(p),snapshot);
});
