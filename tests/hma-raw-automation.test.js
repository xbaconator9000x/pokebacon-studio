import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {sha256,sha256Small} from '../dist/sha256.js';
import {hmaSourceFingerprint,parseHmaRawAutomation,previewHmaRawAutomation,applyReviewedHmaRawAutomation,exportHmaRawAutomation} from '../dist/hma-raw-automation.js';
import {importHMAToml,hmaMetadata,fixedNumericHMATable,saveTableDefinition,tableRecord} from '../dist/hma-table-workspace.js';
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

test('HMA official decimal-row/field navigation uses the exact source TOML and shared typed field bytes',()=>{
 const rom=fixture(),sha=hash(rom),p={},toml='[[NamedAnchors]]\nName = "data.demo"\nAddress = 0x400\nFormat = "[hp. power: signed::|z pointer<>]3"\n';
 const script='@!game(BPRE1) @elsewhere/0/field @!put(01)\n@!game(BPRE0) @DATA.DEMO/1/POWER!put(3412)\n@data.demo/2/signed @!put(FFFFFFFF)\n@0x08000490!put(AA)\n';
 assert.throws(()=>previewHmaRawAutomation(p,sourceId,rom,script,sha),/TOML metadata first/);
 importHMAToml(p,sourceId,rom,toml);
 const metadata=hmaMetadata(p,sourceId,rom),table=fixedNumericHMATable(metadata.anchors[0],rom.length,{anchors:metadata.anchors});
 saveTableDefinition(p,sourceId,rom,table);
 const review=previewHmaRawAutomation(p,sourceId,rom,script,sha);
 assert.equal(review.skipped,1);assert.deepEqual(review.ranges.map(x=>[x.at,x.bytes]),[[0x40c,[0x34,0x12]],[0x419,[255,255,255,255]],[0x490,[170]]]);
 assert.equal(review.ranges[0].typed.field.type,'u16');assert.equal(review.ranges[1].typed.field.type,'s32');
 const saved=JSON.stringify(p);assert.equal(hexState(p,sourceId).patches.length,0);
 importHMAToml(p,sourceId,rom,toml.replace('0x400','0x410'));
 assert.throws(()=>applyReviewedHmaRawAutomation(p,sourceId,rom,review,sha),/typed-table|stale/);
 Object.assign(p,JSON.parse(saved));applyReviewedHmaRawAutomation(p,sourceId,rom,review,sha);
 assert.equal(tableRecord(p,sourceId,rom,table,1).values.power,0x1234);assert.equal(tableRecord(p,sourceId,rom,table,2).values.signed,-1);
 const expected=rom.slice();expected.set([52,18],0x40c);expected.set([255,255,255,255],0x419);expected[0x490]=170;
 const output={bytes:rom.slice(),write(at,bytes){this.bytes.set(bytes,at);}};installROMHexEdits(p,sourceId,rom,output);assert.deepEqual(output.bytes,expected);
 const portable=exportHmaRawAutomation(p,sourceId,rom,sha);assert.match(portable,/@data.demo\/1\/power @!put\(3412\)/);assert.match(portable,/@data.demo\/2\/signed @!put\(FFFFFFFF\)/);
});
test('typed HMA field import refuses widths, pointers, overlaps, ambiguous metadata and foreign owners atomically',()=>{
 const rom=fixture(),sha=hash(rom),p={},toml='[[NamedAnchors]]\nName = "data.demo"\nAddress = 0x400\nFormat = "[hp. power: pointer<>]2"\n';
 importHMAToml(p,sourceId,rom,toml);const snapshot=JSON.stringify(p);
 for(const text of ['@data.demo/0/power @!put(FF)','@data.demo/2/power @!put(FFFF)','@data.demo/0/pointer @!put(00080008)','@data.demo/0/pointer/foo @!put(FFFF)','@data.demo/0/power 5','@data.demo/0/power @!put(1122) @401 @!put(00)','@data.demo/0/no @!put(11)','@data.demo/00/power @!put(1111)']){
  assert.throws(()=>previewHmaRawAutomation(p,sourceId,rom,text,sha),{message:/./},text);assert.equal(JSON.stringify(p),snapshot);
 }
 importHMAToml(p,sourceId,rom,toml+'[[NamedAnchors]]\nName="other"\nAddress=0x405\nFormat="[x.]2"\n');
 assert.throws(()=>previewHmaRawAutomation(p,sourceId,rom,'@data.demo/0/power @!put(1122)',sha),/overlaps/);
 importHMAToml(p,sourceId,rom,toml+toml.replace('0x400','0x440'));
 assert.throws(()=>previewHmaRawAutomation(p,sourceId,rom,'@data.demo/0/power @!put(1122)',sha),/warnings/);
 importHMAToml(p,sourceId,rom,toml);hexState(p,sourceId).tables.push({name:'another',address:0x401,stride:2,count:1,fields:[{name:'x',type:'u16',offset:0}]});
 assert.throws(()=>previewHmaRawAutomation(p,sourceId,rom,'@data.demo/0/power @!put(1122)',sha),/typed-table/);
});

test('named HMA field export reconstructs full numeric encodings and binds exact paired TOML',()=>{
 const rom=fixture(),sha=hash(rom),p={},toml='[[NamedAnchors]]\nName = "data.demo"\nAddress = 0x400\nFormat = "[hp. power: pointer<>]3"\n';
 rom[0x402]=0x12;const digest=hash(rom);importHMAToml(p,sourceId,rom,toml);
 const meta=hmaMetadata(p,sourceId,rom),table=fixedNumericHMATable(meta.anchors[0],rom.length,{anchors:meta.anchors});saveTableDefinition(p,sourceId,rom,table);
 stageROMHex(p,sourceId,rom,0x401,Uint8Array.of(0x34));stageROMHex(p,sourceId,rom,0x408,Uint8Array.of(0x56));stageROMHex(p,sourceId,rom,0x490,Uint8Array.of(0x78));
 const portable=exportHmaRawAutomation(p,sourceId,rom,digest);
 assert.match(portable,/^# PokeBacon source SHA-256: [a-f0-9]{64}\n# PokeBacon metadata SHA-256: [a-f0-9]{64}/);assert.ok(portable.includes('# PokeBacon metadata SHA-256: '+createHash('sha256').update(toml,'utf8').digest('hex')));
 assert.match(portable,/@data.demo\/0\/power @!put\(3412\)/);assert.match(portable,/@data.demo\/1\/power @!put\(5600\)/);assert.match(portable,/@490 @!put\(78\)/);
 const other={};assert.throws(()=>previewHmaRawAutomation(other,sourceId,rom,portable,digest),/exact original TOML/);
 importHMAToml(other,sourceId,rom,toml+'# changed\n');assert.throws(()=>previewHmaRawAutomation(other,sourceId,rom,portable,digest),/exact original TOML/);
 importHMAToml(other,sourceId,rom,toml);const review=previewHmaRawAutomation(other,sourceId,rom,portable,digest);assert.equal(review.requiresExactMetadata,true);assert.equal(review.changed,3);assert.equal(review.ranges.reduce((n,r)=>n+r.bytes.length,0),5);
 applyReviewedHmaRawAutomation(other,sourceId,rom,review,digest);assert.deepEqual(hexState(other,sourceId).patches,hexState(p,sourceId).patches);
 const snapshot=JSON.stringify(p);assert.throws(()=>previewHmaRawAutomation(p,sourceId,rom,portable+'# PokeBacon metadata SHA-256: '+ '0'.repeat(64)+'\n',digest),/duplicate/);assert.equal(JSON.stringify(p),snapshot);
 stageROMHex(p,sourceId,rom,0x403,Uint8Array.of(1));assert.throws(()=>exportHmaRawAutomation(p,sourceId,rom,digest),/pointer/);
});
test('named HMA export rejects custom unknown ownership, mismatching format and expanded full field budget',()=>{
 const rom=fixture(),digest=hash(rom),p={};saveTableDefinition(p,sourceId,rom,{id:'custom',name:'data.demo',address:0x400,stride:2,count:1,fields:[{name:'power',type:'u16',offset:0}]});stageROMHex(p,sourceId,rom,0x400,Uint8Array.of(1));
 assert.throws(()=>exportHmaRawAutomation(p,sourceId,rom,digest),/no matching original HMA TOML/);
 importHMAToml(p,sourceId,rom,'[[NamedAnchors]]\nName="data.demo"\nAddress=0x400\nFormat="[power.]2"\n');assert.throws(()=>exportHmaRawAutomation(p,sourceId,rom,digest),/disagrees/);
 const big=new Uint8Array(8192);big.set([66,80,82,69],0xac);const q={};importHMAToml(q,sourceId,big,'[[NamedAnchors]]\nName="data.big"\nAddress=0x400\nFormat="[value::]300"\n');for(let i=0;i<257;i++)stageROMHex(q,sourceId,big,0x400+i*4,Uint8Array.of(1));assert.throws(()=>exportHmaRawAutomation(q,sourceId,big,hash(big)),/256 complete ranges/);
});

test('bounded exact metadata SHA-256 agrees with trusted Node and yielding ROM fallback',async()=>{const bytes=new TextEncoder().encode('Gondara #\r\n'.repeat(30000));const expected=createHash('sha256').update(bytes).digest('hex');assert.equal(sha256Small(bytes),expected);assert.equal(await sha256(bytes),expected);assert.throws(()=>sha256Small(new Uint8Array(2*1024*1024+1)),/2 MiB/);});

test('official fixed numeric paste preserves decimal, signed and bare hexadecimal semantics',()=>{
 const rom=fixture(),digest=hash(rom),p={},toml='[[NamedAnchors]]\nName="data.stats"\nAddress=0x400\nFormat="[hp. power: mask::|h signed:|z]3"\n';
 importHMAToml(p,sourceId,rom,toml);const meta=hmaMetadata(p,sourceId,rom),table=fixedNumericHMATable(meta.anchors[0],rom.length,{anchors:meta.anchors});saveTableDefinition(p,sourceId,rom,table);
 const text='@!game(BPRE1) @data.foreign/3/value 10\n@!game(BPRE0) @data.stats/0/hp 25\n@data.stats/1/power +1234\n@data.stats/2/mask F0ABCDEF\n@data.stats/2/signed -1024\n@0x08000490!put(AA)\n';
 const review=previewHmaRawAutomation(p,sourceId,rom,text,digest);assert.equal(review.skipped,1);assert.deepEqual(review.ranges.map(x=>[x.at,x.bytes]),[[0x400,[25]],[0x40a,[210,4]],[0x415,[239,205,171,240]],[0x419,[0,252]],[0x490,[170]]]);
 assert.equal(review.ranges[0].typed.directRadix,10);assert.equal(review.ranges[2].typed.directRadix,16);assert.equal(review.ranges[3].typed.directValue,-1024);assert.equal(hexState(p,sourceId).patches.length,0);
 applyReviewedHmaRawAutomation(p,sourceId,rom,review,digest);assert.equal(tableRecord(p,sourceId,rom,table,1).values.power,1234);assert.equal(tableRecord(p,sourceId,rom,table,2).values.mask,0xF0ABCDEF);assert.equal(tableRecord(p,sourceId,rom,table,2).values.signed,-1024);
 const exported=exportHmaRawAutomation(p,sourceId,rom,digest);assert.match(exported,/@data.stats\/2\/mask @!put\(EFCDABF0\)/);
 const other={};importHMAToml(other,sourceId,rom,toml);const round=previewHmaRawAutomation(other,sourceId,rom,exported,digest);applyReviewedHmaRawAutomation(other,sourceId,rom,round,digest);assert.deepEqual(hexState(other,sourceId).patches,hexState(p,sourceId).patches);
});
test('direct numeric syntax refuses implicit cursor continuation, overflows, child pointers and malformed values atomically',()=>{
 const rom=fixture(),digest=hash(rom),p={},toml='[[NamedAnchors]]\nName="data.stats"\nAddress=0x400\nFormat="[hp. power: mask::|h signed:|z big::]2"\n';
 importHMAToml(p,sourceId,rom,toml);const snapshot=JSON.stringify(p);
 for(const text of ['@data.stats/0/hp 256','@data.stats/0/hp -1','@data.stats/0/power FF','@data.stats/0/power 0x20','@data.stats/0/power 1e3','@data.stats/0/mask 0xAB','@data.stats/0/mask FFFFFFFFF','@data.stats/0/mask -1','@data.stats/0/signed -32769','@data.stats/0/big 2147483648','@data.stats/0/hp 4 5','@data.stats/0/hp 4 @!put(05)','@data.stats/0/hp 4 @400 @!put(05)','@400 4','@!game(BPRE1) @data.foreign/0/value .python @!game(All) @400 @!put(22)']){
  assert.throws(()=>previewHmaRawAutomation(p,sourceId,rom,text,digest),{message:/./},text);assert.equal(JSON.stringify(p),snapshot);
 }
 importHMAToml(p,sourceId,rom,toml.replace('big::','pointer<>'));assert.throws(()=>previewHmaRawAutomation(p,sourceId,rom,'@data.stats/0/hp 4',digest),/child pointer updates/);
 const good=previewHmaRawAutomation(p,sourceId,rom,'@data.stats/0/hp @!put(04)',digest);assert.equal(good.changed,1);
});
