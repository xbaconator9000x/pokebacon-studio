import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {compiledTitleProfile,planCompiledTitle} from '../dist/compiled-title.js';
import {packC27TitleLayer,stageC27TitlePlan} from '../dist/compiled-title-c27.js';
import {validateHexStudio,installROMHexEdits} from '../dist/native-hex-workspace.js';
import {RomOutput} from '../dist/rom-writer.js';
const BPYE='a67786126bb477190b1fe6334f2af04f8bfe04b8a1dfc0dc0b2237ae9e796a74',BPEE='73c6ffde2e7cf043a241234b8a03a26416118ce2bb71af3d477792c14fb39a64';
const CAVE='74b8d622f91cc697c44e0456af203090afd6ded9fdda9e5e8969f0c536f99d78';
const digest=b=>createHash('sha256').update(b).digest('hex');
const raster=()=>{const a=new Uint8ClampedArray(240*160*4);for(let y=28;y<56;y++)for(let x=24;x<216;x++)a.set(x<120?[248,64,32,255]:[32,176,248,255],(y*240+x)*4);return a;};
const profile={sizes:{tiles:10304,map:2048,palette:512},ranges:{tiles:[512,10816],map:[21120,23168,25216],palette:[27264,27776]}};
const source=()=>{const a=new Uint8Array(30000);a[27264+241*2]=23;a[27776+241*2]=23;return a;};

test('C27 reviewed profile recognises only the exact Flash-fixed variants',async()=>{
 for(const hash of [BPYE,BPEE,CAVE]){const p=compiledTitleProfile(hash);assert.equal(p.encoding,'c27-raw8');assert.equal(p.seamless,true);assert.equal(p.role,'background');assert.equal(p.ranges.tiles.length,2);assert.equal(p.ranges.map.length,3);assert.equal(p.ranges.palette.length,2);}
 assert.equal(compiledTitleProfile('07f707fc4e8b0f2b7179c5da7eafc63780dc1ef6772dbab61024a81d455ade51'),null);
 await assert.rejects(planCompiledTitle(source(),BPYE,raster()),/exact reviewed/);
});
test('raw 8bpp tiles, every seamless handoff copy and reserved palette index match',()=>{
 const s=source(),plan=packC27TitleLayer(profile,s,raster());assert.equal(plan.tiles,5);assert.equal(plan.writes.length,7);
 assert.deepEqual(plan.writes[0].bytes,plan.writes[1].bytes);
 assert.deepEqual(plan.writes[2].bytes,plan.writes[3].bytes);assert.deepEqual(plan.writes[3].bytes,plan.writes[4].bytes);
 assert.deepEqual(plan.writes[5].bytes,plan.writes[6].bytes);assert.equal(plan.writes[5].bytes[482],23);
 assert.deepEqual([...plan.converted.slice(0,4)],[255,255,255,255]);assert.deepEqual(s,source());
});
test('alpha, palette and fixed tile budget fail closed',()=>{
 let a=raster();a[3]=128;assert.throws(()=>packC27TitleLayer(profile,source(),a),/binary transparency/);
 a=new Uint8ClampedArray(240*160*4);for(let n=0;n<255;n++)a.set([8*(n&31),8*(n>>5&31),0,255],n*4);assert.throws(()=>packC27TitleLayer(profile,source(),a),/254 visible/);
 a=new Uint8ClampedArray(240*160*4);for(let t=0;t<200;t++)for(let bit=0;bit<9;bit++)if(t+1&(1<<bit)){const x=t%30*8+bit%8,y=Math.floor(t/30)*8+Math.floor(bit/8);a.set([248,64,32,255],(y*240+x)*4);}
 assert.throws(()=>packC27TitleLayer(profile,source(),a),/161 reviewed/);
});

test('optional private exact C27 native queue and writer match disposable native witness',{skip:!process.env.PB_C27_TITLE_BPYE},async()=>{
 const original=new Uint8Array(await readFile(process.env.PB_C27_TITLE_BPYE));assert.equal(digest(original),BPYE);
 const alternate=original.slice();alternate.set(new TextEncoder().encode('BPEE'),0xac);alternate[0xbd]=(-0x19-alternate.subarray(0xa0,0xbd).reduce((a,b)=>a+b,0))&255;assert.equal(digest(alternate),BPEE);
 let canonicalOutput;
 for(const [hash,source] of [[BPYE,original],[BPEE,alternate]]){
  const p=await planCompiledTitle(source,hash,raster()),project={};assert.equal(p.tiles,5);
  const invalid={...p,writes:p.writes.map(w=>({...w,bytes:w.bytes.slice()}))};invalid.writes[1].bytes[65]^=1;
  assert.throws(()=>stageC27TitlePlan(project,hash,source,invalid),/must agree/);assert.deepEqual(project,{});
  assert.equal(stageC27TitlePlan(project,hash,source,p),14907);
  const reopened=JSON.parse(JSON.stringify(project));assert.equal(validateHexStudio(reopened.hexStudio),true);
  const out=new RomOutput(source),installed=installROMHexEdits(reopened,hash,source,out);assert.equal(installed.bytes,14907);assert.equal(out.allocations.length,0);assert.equal(digest(source),hash);
  if(hash===BPYE){canonicalOutput=out.bytes;assert.equal(digest(canonicalOutput),'a16e5a63bfb8fdfa378238bd1802bb53d3829687c4730ef45b0b0e30aea5850a');}else{
   const expected=canonicalOutput.slice();expected.set(alternate.subarray(0xac,0xbd+1),0xac);assert.deepEqual(out.bytes,expected);
  }
 }
});

test('cave profile uses separate reviewed relocated title slots, not old offsets',()=>{const p=compiledTitleProfile(CAVE),old=compiledTitleProfile(BPEE);assert.deepEqual(p.ranges.tiles,[0x7fefa4,0x108abbe]);assert.deepEqual(p.ranges.map,[0x7fdda4,0x7fe5a4,0x108a3be]);assert.deepEqual(p.ranges.palette,[0x7feda4,0x108a1be]);assert.equal(old.ranges.tiles[1],0x108abde);assert.equal(p.refs[4][1],0x108abbe);p.ranges.tiles[0]=0;assert.equal(compiledTitleProfile(CAVE).ranges.tiles[0],0x7fefa4);});
test('optional exact current private C27 cave native title writer matches witnessed output',{skip:!process.env.PB_C27_TITLE_CAVE},async()=>{const original=new Uint8Array(await readFile(process.env.PB_C27_TITLE_CAVE));assert.equal(digest(original),CAVE);const p=await planCompiledTitle(original,CAVE,raster()),project={};assert.equal(p.tiles,5);assert.equal(stageC27TitlePlan(project,CAVE,original,p),14907);const out=new RomOutput(original);const installed=installROMHexEdits(JSON.parse(JSON.stringify(project)),CAVE,original,out);assert.equal(installed.bytes,14907);assert.equal(digest(out.bytes),'e82d1bd5d04481ba4310e40377da494cb24469fa999c94b2b9ff55bd26632f5b');assert.equal(digest(original),CAVE);assert.equal(out.allocations.length,0);const wrong={...p,writes:p.writes.map(w=>({...w,bytes:w.bytes.slice()}))};wrong.writes[1].at+=32;assert.throws(()=>stageC27TitlePlan({},CAVE,original,wrong),/ranges changed/);});
