import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emeraldAnimationReuseOptions,inspectEmeraldAnimationReuse,reuseEmeraldMoveAnimation} from '../dist/move-animation-reuse.js';

test('only the reviewed pair is offered and invalid or foreign data is refused',async()=>{
 assert.deepEqual(emeraldAnimationReuseOptions,[{moveId:10,moveName:'Scratch',donorId:85,donorName:'Thunderbolt'}]);
 assert.ok(Object.isFrozen(emeraldAnimationReuseOptions[0]));
 await assert.rejects(reuseEmeraldMoveAnimation(new Uint8Array(),85,10),/not been verified/);
 await assert.rejects(reuseEmeraldMoveAnimation(new Uint8Array(),10,85),/original US Emerald/);
 await assert.rejects(inspectEmeraldAnimationReuse(null),/byte array/);
 const fake=new Uint8Array(0x1000000);
 fake.set([66,80,69,69],0xac);
 const view=new DataView(fake.buffer);
 view.setUint32(0x2c8d6c+10*4,0x082cfd3f,true);
 view.setUint32(0x2c8d6c+85*4,0x082ca40a,true);
 await assert.rejects(inspectEmeraldAnimationReuse(fake),/original US Emerald/);
 assert.equal(view.getUint32(0x2c8d6c+10*4,true),0x082cfd3f);
});

test('stock Emerald export changes only the selected pointer and not move mechanics', {skip:!process.env.PBS_STOCK_EMERALD_ROM},async()=>{
 const original=await readFile(process.env.PBS_STOCK_EMERALD_ROM);
 assert.equal((await inspectEmeraldAnimationReuse(original))[0].donorName,'Thunderbolt');
 const output=await reuseEmeraldMoveAnimation(original,10,85);
 const pointer=0x2c8d6c+10*4;
 const other=0x2c8d6c+85*4;
 assert.deepEqual(output.subarray(pointer,pointer+4),Uint8Array.from(original.subarray(other,other+4)));
 assert.notDeepEqual(output.subarray(pointer,pointer+4),Uint8Array.from(original.subarray(pointer,pointer+4)));
 assert.ok(original.subarray(0,pointer).equals(output.subarray(0,pointer)));
 assert.ok(original.subarray(pointer+4).equals(output.subarray(pointer+4)));
 await assert.rejects(reuseEmeraldMoveAnimation(output,10,85),/original US Emerald/);
});

test('the editor only offers Thunderbolt to verified Emerald Scratch and supports reset',async()=>{
 const {moveAnimationSelector,readMoveAnimationSelector}=await import('../dist/move-animation-selector.js');
 const hash='a9dec84dfe7f62ab2220bafaef7479da0929d066ece16a6885f6226db19085af';
 assert.equal(moveAnimationSelector('wrong',10,85),'');
 assert.equal(moveAnimationSelector(hash,85,10),'');
 assert.match(moveAnimationSelector(hash,10,85),/value="85" selected>Thunderbolt/);
 assert.deepEqual(readMoveAnimationSelector(null),{});
 assert.deepEqual(readMoveAnimationSelector({value:'85'}),{animationDonor:85});
 assert.deepEqual(readMoveAnimationSelector({value:''}),{animationDonor:null});
});

test('transaction rejects a forged animation ID before writing',async()=>{
 const {installEmeraldMoveAnimationEdits}=await import('../dist/move-animation-reuse.js');
 let mutated=false;
 const out={int(){mutated=true;}};
 await assert.rejects(installEmeraldMoveAnimationEdits(new Uint8Array(),{10:{animationDonor:33}},out),/not been verified/);
 assert.deepEqual(await installEmeraldMoveAnimationEdits(new Uint8Array(),{10:{animationDonor:null}},out),[]);
 assert.equal(mutated,false);
});

test('impact shake is a bounded original-animation edit; donor hides and clears it',async()=>{
 const {moveAnimationSelector,bindMoveAnimationSelector,readMoveAnimationSelector}=await import('../dist/move-animation-selector.js');
 const hash='a9dec84dfe7f62ab2220bafaef7479da0929d066ece16a6885f6226db19085af';
 assert.match(moveAnimationSelector(hash,10,null,7),/value="7" selected>Strong/);
 assert.match(moveAnimationSelector(hash,10,85,null),/id="moveShakePanel" hidden/);
 assert.doesNotMatch(moveAnimationSelector(hash,11,null,7),/Impact shake/);
 const anim=new EventTarget();anim.value='';
 const shake={value:'7',disabled:false},panel={hidden:false};
 bindMoveAnimationSelector(anim,shake,panel);
 assert.deepEqual(readMoveAnimationSelector(anim,shake),{animationDonor:null,animationShake:7});
 anim.value='85';anim.dispatchEvent(new Event('change'));
 assert.equal(panel.hidden,true);assert.equal(shake.disabled,true);
 assert.deepEqual(readMoveAnimationSelector(anim,shake),{animationDonor:85,animationShake:null});
 anim.value='';anim.dispatchEvent(new Event('change'));
 assert.equal(panel.hidden,false);assert.equal(shake.disabled,false);
 shake.value='3';
 assert.deepEqual(readMoveAnimationSelector(anim,shake),{animationDonor:null,animationShake:null});
 shake.value='99';
 assert.throws(()=>readMoveAnimationSelector(anim,shake),/Unsupported Scratch/);
});

test('forged, cross-source and conflicting impact edits never stage a write',async()=>{
 const {installEmeraldMoveAnimationEdits}=await import('../dist/move-animation-reuse.js');
 const out={write(){assert.fail('unexpected write');},int(){assert.fail('unexpected write');}};
 await assert.rejects(installEmeraldMoveAnimationEdits(new Uint8Array(),{10:{animationShake:'7'}},out),/Unsupported Scratch/);
 await assert.rejects(installEmeraldMoveAnimationEdits(new Uint8Array(),{10:{animationDonor:85,animationShake:7}},out),/only be edited/);
 await assert.rejects(installEmeraldMoveAnimationEdits(new Uint8Array(),{11:{animationShake:7}},out),/not been verified/);
 await assert.rejects(installEmeraldMoveAnimationEdits(new Uint8Array(),{10:{animationShake:7}},out),/original US Emerald/);
});

test('full stock Emerald export changes only one impact command byte; reset restores original', {skip:!process.env.PBS_STOCK_EMERALD_ROM},async()=>{
 const {GbaMaps}=await import('../dist/rom.js');
 const {buildRom}=await import('../dist/rom-writer.js');
 const {romFingerprint}=await import('../dist/rom-project.js');
 const original=new Uint8Array(await readFile(process.env.PBS_STOCK_EMERALD_ROM)),reader=await new GbaMaps(original,'Emerald.gba').discover();
 const sourceId=await romFingerprint(original);
 const build=async strength=>buildRom({maps:[],assets:[],links:[],romEdits:{[sourceId]:{moves:{10:{animationShake:strength}}}}},reader,{sourceId,renderMap(){assert.fail('no map render expected');}});
 for(const strength of [1,7,null]){
  const {bytes,dataReports}=await build(strength),expected=Uint8Array.from(original);
  expected[0x2cfd63]=strength??3;
  assert.deepEqual(bytes,expected);
  assert.equal(dataReports.some(report=>report.includes('impact shake')),strength!=null);
 }
 assert.equal(original[0x2cfd63],3);
});


test('verified FireRed is exposed instead of inheriting every FRLG layout',async()=>{
 const {moveAnimationSelector}=await import('../dist/move-animation-selector.js');
 const hash='3d0c79f1627022e18765766f6cb5ea067f6b5bf7dca115552189ad65a5c3a8ac';
 assert.match(moveAnimationSelector(hash,10,85,7),/original US FireRed 1\.0 ROM only/);
 assert.equal(moveAnimationSelector(hash,85,10),'');
 assert.equal(moveAnimationSelector('unverified-FRLG-header',10,85),'');
});


test('only the matched LeafGreen 1.0 layout gets controls',async()=>{
 const {moveAnimationSelector}=await import('../dist/move-animation-selector.js');
 const hash='78d310d557ceebc593bd393acc52d1b19a8f023fec40bc200e6063880d8531fc';
 assert.match(moveAnimationSelector(hash,10,85,7),/original US LeafGreen 1\.0 ROM only/);
 assert.equal(moveAnimationSelector(hash,33,85),'');
});

test('stock Ruby and Sapphire expose the verified Scratch controls only',async()=>{
 const {moveAnimationSelector}=await import('../dist/move-animation-selector.js');
 for(const [sha,game] of [
  ['53d591215de2cab847d14fbcf8c516f0128cfa8556f1236065e0535aa5936d4e','Ruby'],
  ['c36c1b899503e8823ee7eb607eea583adcef7ea92ff804838b193c227f2c6657','Sapphire'],
 ]){
  assert.match(moveAnimationSelector(sha,10,null,7),new RegExp('original US '+game+' 1'));
  assert.equal(moveAnimationSelector(sha,33,85),'');
 }
});
