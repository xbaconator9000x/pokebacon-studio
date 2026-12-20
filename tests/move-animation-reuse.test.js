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
