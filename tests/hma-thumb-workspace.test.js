import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {inspectThumbRegion,previewThumbAssembly,applyReviewedThumbAssembly} from '../dist/hma-thumb-workspace.js';
import {stageROMHex,hexState,installROMHexEdits,validateHexStudio} from '../dist/native-hex-workspace.js';
const at=0x400,id='exact-thumb-fixture',rom=()=>new Uint8Array(0x2000);
function words(source,values,offset=at){const d=new DataView(source.buffer);values.forEach((v,i)=>d.setUint16(offset+i*2,v,true));return source;}
const nops=(n=4)=>words(rom(),Array(n).fill(0x46c0));
const preview=(p,s,assembly,offset=at,length=8)=>previewThumbAssembly(p,id,s,{at:offset,length,assembly});
test('known ARMv4T Thumb-1 encodings and PC-relative offsets',()=>{
 const source=words(rom(),[0x2007,0x2807,0x1c40,0x4288,0xe002,0xd1f9,0x4770,0x46c0]);
 const result=inspectThumbRegion({},id,source,at,16);
 assert.deepEqual(result.rows.map(x=>x.text),['movs r0, #7','cmp r0, #7','adds r0, r0, #1','cmp r0, r1','b 0x410','bne 0x400','bx lr','nop']);
 assert.deepEqual(result.rows.map(x=>x.target),[null,null,null,null,0x410,0x400,null,null]);
 assert.deepEqual(preview({},nops(8),result.rows.map(x=>x.text).join('\n'),at,16).replacement,[7,32,7,40,64,28,136,66,2,224,249,209,112,71,192,70]);
 const more=words(rom(),[0x0048,0x0808,0x1008,0x1850,0x1e78,0x4801,0x6048,0x7848,0x8048,0xb503,0xbd03,0x43c8]);
 assert.deepEqual(inspectThumbRegion({},id,more,at,24).rows.map(x=>x.text),['lsls r0, r1, #1','lsrs r0, r1, #32','asrs r0, r1, #32','adds r0, r2, r1','subs r0, r7, #1','ldr r0, [pc, #4]','str r0, [r1, #4]','ldrb r0, [r1, #1]','strh r0, [r1, #2]','push {r0, r1, lr}','pop {r0, r1, pc}','mvns r0, r1']);
 assert.deepEqual(preview({},nops(12),inspectThumbRegion({},id,more,at,24).rows.map(x=>x.text).join('\n'),at,24).replacement,[...more.slice(at,at+24)]);
});
test('every displayed supported halfword re-encodes to itself; unsupported remains inspect-only',()=>{
 const original=nops(1),base=rom(),d=new DataView(base.buffer),off=0x1000;words(original,[0x46c0],off);
 let supported=0,unsupported=0;
 for(let w=0;w<=0xffff;w++){
  d.setUint16(off,w,true);const row=inspectThumbRegion({},id,base,off,2).rows[0];
  if(!row.supported){unsupported++;continue;}supported++;
  if(w===0x46c0)continue;
  const review=preview({},original,row.text,off,2);
  assert.deepEqual(review.replacement,[w&255,w>>8],row.text+' word '+w.toString(16));
 }
 assert.ok(supported>24000&&unsupported>10000,{supported,unsupported});
});
test('code-size diagnostics, invalid ranges and unsupported original or staged words fail closed',()=>{
 const s=nops(),p={};
 for(const [offset,length] of [[0x401,8],[0x100,8],[at,3],[at,258],[0x1ffe,4]])assert.throws(()=>inspectThumbRegion(p,id,s,offset,length),/even ROM offset/);
 assert.throws(()=>preview(p,s,'nop'),/Code-size mismatch: 2 bytes assembled for the selected 8-byte region/);
 assert.throws(()=>preview(p,s,'nop\nnop\nnop\nnop\nnop'),/Code-size mismatch: 10 bytes/);
 const cases=['movs r8, #1','movs r0, #256','lsrs r1, r2, #0','str r0, [r1, #3]','ldrh r0, [r1, #63]','push {r1, r1}','b 0x401','beq 0x1000','bl 0x700','bx pc','.hword 0x2007','nop; '+ 'a'.repeat(17000)];
 for(const instruction of cases)assert.throws(()=>preview(p,s,instruction+'\nnop\nnop\nnop'));
 assert.throws(()=>preview(p,s,'nop\nnop\nnop\nnop'),/No code bytes changed/);
 const mixed=words(nops(),[0xf000,0xf800]);
 assert.equal(inspectThumbRegion(p,id,mixed,at,8).rows.filter(x=>!x.supported).length,2);
 assert.throws(()=>preview(p,mixed,'movs r0, #1\nnop\nnop\nnop'),/unsupported or multi-halfword/);
 stageROMHex(p,id,s,at,new Uint8Array([0x00,0xdf]));assert.throws(()=>preview(p,s,'movs r0, #7\nnop\nnop\nnop'),/unsupported or multi-halfword/);
});
test('review is source and overlay bound; changes use native shared history and exact writer checks',()=>{
 const s=nops(),p={},review=preview(p,s,'movs r0, #7\nadds r0, #1\nbx lr\nnop'),old=s.slice();
 assert.equal(hexState(p,id),null);
 assert.throws(()=>applyReviewedThumbAssembly(p,'other',s,review),/another opened source/);
 const forged={...review,replacement:[...review.replacement]};forged.replacement[0]^=1;assert.throws(()=>applyReviewedThumbAssembly(p,id,s,forged),/stale/);
 const changed=s.slice();changed[at]=1;changed[at+1]=0x20;assert.throws(()=>applyReviewedThumbAssembly(p,id,changed,review),/stale/);
 stageROMHex(p,id,s,at,Uint8Array.of(0x02,0x20));assert.throws(()=>applyReviewedThumbAssembly(p,id,s,review),/stale/);
 const p2={},applied=applyReviewedThumbAssembly(p2,id,s,review);assert.equal(applied.changed,6);assert.ok(validateHexStudio(p2.hexStudio));assert.deepEqual(s,old);
 const saved=JSON.parse(JSON.stringify(p2));assert.equal(inspectThumbRegion(saved,id,s,at,8).rows[0].text,'movs r0, #7');
 const output={bytes:s.slice(),writes:[],write(address,bytes){this.bytes.set(bytes,address);this.writes.push({address,length:bytes.length});}};
 assert.equal(installROMHexEdits(saved,id,s,output).bytes,6);
 const expected=s.slice();expected.set([7,32,1,48,112,71,192,70],at);assert.deepEqual(output.bytes,expected);
 const conflicting={bytes:s.slice(),writes:[{address:at,length:1}],write(){assert.fail('Ownership conflict must precede writing.');}};
 assert.throws(()=>installROMHexEdits(saved,id,s,conflicting),/ownership conflict/);
});
test('known editor regions block code authoring before mutation',()=>{
 const s=nops(),p={};stageROMHex(p,id,s,0x600,Uint8Array.of(1));
 const state=hexState(p,id),assembly='movs r0, #1\nnop\nnop\nnop';
 state.tables=[{id:'owns',address:at+2,stride:2,count:1}];
 assert.throws(()=>preview(p,s,assembly),/typed-table ownership/);state.tables=[];
 state.repoints=[{address:0x900,length:4,sites:[at+4]}];assert.throws(()=>preview(p,s,assembly),/relocation owns/);state.repoints=[];
 state.textRepoints=[{address:0x900,original:[0xBB,0xFF],sites:[at-2]}];assert.throws(()=>preview(p,s,assembly),/relocation owns/);state.textRepoints=[];
 state.repoints=[{address:0x900,length:4,sites:[],engineSites:[{at:at+6}]}];assert.throws(()=>preview(p,s,assembly),/relocation owns/);
 assert.equal(state.patches.length,1);
});

test('optional exact user-supplied FireRed 1.0 Thumb entry structural inspection (no code execution)',{skip:!process.env.PB_HMA_FR_ROM},()=>{
 const input=readFileSync(process.env.PB_HMA_FR_ROM),source=new Uint8Array(input);
 assert.equal(createHash('sha256').update(source).digest('hex'),'3d0c79f1627022e18765766f6cb5ea067f6b5bf7dca115552189ad65a5c3a8ac');
 assert.equal(new DataView(source.buffer).getUint32(0x244,true),0x080003a5,'Known ARM bootstrap BX receives Thumb address');
 const entry=inspectThumbRegion({},id,source,0x3a4,12);
 assert.equal(entry.rows[0].text,'push {r4, r5, r6, r7, lr}');assert.equal(entry.rows[1].supported,false);
 assert.equal(entry.rows[2].text,'push {r7}');assert.equal(entry.rows[3].text,'movs r0, #255');
 assert.equal(entry.rows[4].supported,false);assert.equal(entry.rows[5].supported,false);
 const inspected=inspectThumbRegion({},id,source,0x3b0,10);
 assert.deepEqual(inspected.rows.map(r=>r.text),['movs r1, #160','lsls r1, r1, #19','ldr r2, [pc, #160]','adds r0, r2, #0','strh r0, [r1, #0]']);
 assert.equal(inspected.rows[2].target,0x458);
 const synthetic=words(rom(),Array(5).fill(0x46c0),0x3b0);
 assert.deepEqual(preview({},synthetic,inspected.rows.map(r=>r.text).join('\n'),0x3b0,10).replacement,inspected.current);
 assert.equal(createHash('sha256').update(source).digest('hex'),'3d0c79f1627022e18765766f6cb5ea067f6b5bf7dca115552189ad65a5c3a8ac');
});
