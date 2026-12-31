import test from 'node:test';
import assert from 'node:assert/strict';
import {inflateSync} from 'node:zlib';
import {inspectTrainerArtwork,packTrainerArtworkRGBA,trainerArtworkPNG,queueTrainerArtwork,validateTrainerArtwork} from '../dist/source-trainer-artwork.js';
function frame(w,h){return new Uint8Array(w*h*4);}
function put(b,w,x,y,c){b.set(c,(y*w+x)*4);}
function chunkMap(b){const ret=new Map(),d=new DataView(b.buffer);for(let i=8;i<b.length;){const n=d.getUint32(i),s=String.fromCharCode(...b.subarray(i+4,i+8));ret.set(s,b.slice(i+8,i+8+n));i+=n+12;}return ret;}
test('native PNG is genuinely 8-bit indexed, 16 slots with transparent index zero',()=>{
 const b=frame(64,64);put(b,64,2,3,[16,32,64,255]);const i=packTrainerArtworkRGBA(64,64,b,'front'),chunks=chunkMap(trainerArtworkPNG(i)),head=new DataView(chunks.get('IHDR').buffer);
 assert.deepEqual([head.getUint32(0),head.getUint32(4),head.getUint8(8),head.getUint8(9)],[64,64,8,3]);assert.equal(chunks.get('PLTE').length,48);assert.deepEqual([...chunks.get('tRNS')],[0]);assert.equal(inflateSync(chunks.get('IDAT'))[3*65+3],1);
});
test('four horizontal or vertical back frames normalize to one native animation order',()=>{
 const a=frame(256,64),b=frame(64,256);for(let i=0;i<4;i++){const c=[24*(i+1),32,80,255];put(a,256,i*64+5,7,c);put(b,64,5,i*64+7,c);}
 const x=packTrainerArtworkRGBA(256,64,a,'back'),y=packTrainerArtworkRGBA(64,256,b,'back');
 assert.deepEqual(x,y);assert.deepEqual([0,1,2,3].map(i=>x.indices[i*4096+7*64+5]),[1,2,3,4]);
});
test('invalid dimensions, semi-opacity, excessive colours and GBA-merged shades fail without resampling',()=>{
 const b=frame(64,64);put(b,64,0,0,[32,32,32,128]);assert.throws(()=>packTrainerArtworkRGBA(64,64,b,'front'),/semi-transparent/);
 assert.throws(()=>packTrainerArtworkRGBA(64,64,b,'back'),/four/);
 put(b,64,0,0,[32,32,32,255]);put(b,64,1,0,[33,32,32,255]);assert.throws(()=>packTrainerArtworkRGBA(64,64,b,'front'),/identical/);
 for(let i=0;i<16;i++)put(b,64,i,0,[i*13,128,32,255]);assert.throws(()=>packTrainerArtworkRGBA(64,64,b,'front'),/15 opaque/);
});
test('unknown source and forged opponent back role are rejected',()=>{
 const b=frame(64,64);put(b,64,0,0,[32,32,64,255]);const image=packTrainerArtworkRGBA(64,64,b,'front');
 assert.equal(inspectTrainerArtwork(new Map(),'pokeemerald'),null);
 assert.throws(()=>queueTrainerArtwork(new Map(),'pokeemerald',undefined,'front','TRAINER_PB_CUSTOM_859',image),/supported source/);
 assert.throws(()=>validateTrainerArtwork({sourceTrainerArtwork:{version:1,before:'none',rows:[{role:'back',target:'TRAINER_PB_CUSTOM_859',slot:0,image}]}}),/identity/);
});
