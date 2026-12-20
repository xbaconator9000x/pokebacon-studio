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
