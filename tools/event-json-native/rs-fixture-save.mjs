// Private diagnostic only: create fresh Ruby/Sapphire save in known native map.
// No donor saves, user state, ROM data or output save are shipped.
import fs from 'node:fs';import {createHash} from 'node:crypto';import assert from 'node:assert/strict';
import {GbaMaps} from '../../dist/rom.js';
const p=process.env.PB_EVENT_ROM,out=process.env.PB_EVENT_OUT;
const r=await new GbaMaps(new Uint8Array(fs.readFileSync(p))).discover(),key='2.2',m=r.byKey(key);
assert.equal(m.layout.width,14);assert.equal(m.layout.height,9);assert.equal(r.u16(m.address+18),61);
const x=12,y=2,sb2=Buffer.alloc(0x890),sb1=Buffer.alloc(0x3aC0),pc=Buffer.alloc(0x83d0);
sb2.set([0xce,0xbf,0xcd,0xce,0xff,0xff,0xff,0xff]);sb2.writeUInt32LE(0x12348123,10);sb2[20]=2;
sb1.writeUInt16LE(x,0);sb1.writeUInt16LE(y,2);
for(const o of [4,0x1c]){sb1[o]=2;sb1[o+1]=2;sb1[o+2]=255;sb1.writeInt16LE(x,o+4);sb1.writeInt16LE(y,o+6);}
sb1.writeUInt16LE(61,0x32);sb1.writeUInt32LE(1000,0x490);
for(let j=0;j<14;j++)for(let i=0;i<15;i++){
 const tx=x+i-7,ty=y+j-7;
 const v=tx<0||ty<0||tx>=m.layout.width||ty>=m.layout.height?0x3ff:r.u16(m.layout.blocks+2*(ty*m.layout.width+tx));
 sb1.writeUInt16LE(v,0x34+2*(j*15+i));
}
// Native player object template uses fixed save object structure 0x24 bytes.
const e=Buffer.alloc(0x24);e[0]=1;e[1]=128;e[2]=1;e[4]=64;e[5]=0;e[6]=0xb;e[8]=255;e[9]=2;e[10]=2;e[11]=0x33;
for(const o of [0xc,0x10,0x14]){e.writeInt16LE(x+7,o);e.writeInt16LE(y+7,o+2);}
e[0x18]=0x33;e[0x1a]=255;e[0x1b]=255;e[0x1c]=255;sb1.set(e,0x9e0);
const lengths=[0x890,0xf80,0xf80,0xf80,0xc40,...Array(8).fill(0xf80),0x7d0];
assert.equal(sb1.length,0xf80*3+0xc40);assert.equal(pc.length,8*0xf80+0x7d0);
const chunks=[sb2,...Array.from({length:4},(_,i)=>sb1.subarray(i*0xf80,i*0xf80+lengths[1+i])),...Array.from({length:9},(_,i)=>pc.subarray(i*0xf80,i*0xf80+lengths[5+i]))];
const flash=Buffer.alloc(0x20000,0xff);
for(let i=0;i<14;i++){
 const b=chunks[i];assert.equal(b.length,lengths[i]);const sect=Buffer.alloc(4096);sect.set(b);
 let sum=0;for(let j=0;j<b.length;j+=4)sum=(sum+b.readUInt32LE(j))>>>0;
 const cs=(sum+(sum>>>16))&65535;sect.writeUInt16LE(i,0xff4);sect.writeUInt16LE(cs,0xff6);sect.writeUInt32LE(0x08012025,0xff8);sect.writeUInt32LE(1,0xffc);
 flash.set(sect,(14+i)*4096);
}
fs.writeFileSync(out+'/rs-base-private.sav',flash);console.log('Private synthetic save SHA='+createHash('sha256').update(flash).digest('hex'));
