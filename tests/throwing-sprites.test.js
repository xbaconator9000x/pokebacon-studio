import test from 'node:test';
import assert from 'node:assert/strict';
import {attachThrowingSprites,readNativeSprite,installNativeSpriteEdits,compressSpriteLZ,encodeSprite4bpp} from '../dist/native-sprites.js';
import {RomOutput} from '../dist/rom-writer.js';
import {validateGameEdits} from '../dist/game-edits.js';
const base=0x08000000;
const layouts=[
 {code:'BPRE',templates:0x25df5c,table:0x239fa4,counts:[5,5,4,4,4,4],pixels:[0xe69ebc,0xe6c6bc,0xe72ebc,0xe74ebc,0xe6eebc,0xe70ebc],desc:[0x234718,0x234740,0x2347a8,0x2347c8,0x234768,0x234788]},
 {code:'BPEE',templates:0x329e04,table:0x305d4c,counts:[4,4,5,5,4,4,4,4],pixels:[0xd66480,0xd68480,0xd6a480,0xd6cc80,0xd6f480,0xd71480,0xd73480,0xd75480],desc:[0x2ff428,0x2ff448,0x2ff468,0x2ff490,0x2ff4b8,0x2ff4d8,0x2ff4f8,0x2ff518]}
];
layouts.push({...layouts[0],revision:1,templates:0x25dfcc,table:0x23a014,desc:[0x234788,0x2347b0,0x234818,0x234838,0x2347d8,0x2347f8]});
layouts.push({...layouts[0],code:'BPGE',revision:1,templates:0x25dfac,table:0x239ff0,pixels:[0xe69f3c,0xe6c73c,0xe72f3c,0xe74f3c,0xe6ef3c,0xe70f3c],desc:[0x234764,0x23478c,0x2347f4,0x234814,0x2347b4,0x2347d4]});
layouts.push({code:'AXVE',revision:1,table:0x1ecafc,counts:[4,4,4],compressed:true,pixels:[0xe57ac8,0xe5889c,0xe59588],refs:[0x31b60,0x13d088]});
layouts.push({...layouts.at(-1),code:'AXPE',revision:2,table:0x1eca8c});
function fixture(l){
 const b=new Uint8Array(0x1000000);b.fill(255,0xf00000);b.set(new TextEncoder().encode(l.code),0xac);b[0xbc]=l.revision||0;
 const v=new DataView(b.buffer);if(l.compressed){for(const a of l.refs)v.setUint32(a,base+l.table,true);for(let i=1;i<=3;i++)v.setUint32(l.table-i*4,0x408,true);}
 for(const [id,n] of l.counts.entries()){
  const row=l.table+id*8,at=l.pixels[id],pal=0x4000+id*64;if(!l.compressed){v.setUint32(l.templates+id*24,base+l.desc[id],true);v.setUint16(l.templates+id*24-12,0xffff,true);}
  v.setUint32(row,base+at,true);v.setUint16(row+4,n*2048,true);v.setUint16(row+6,id,true);
  v.setUint32(l.table+(l.counts.length+id)*8,base+pal,true);v.setUint32(l.table+(l.counts.length+id)*8+4,id,true);
  b.set(compressSpriteLZ(new Uint8Array(32)),pal);
  const raw=new Uint8Array(n*2048);for(let f=0;f<n;f++){if(!l.compressed){v.setUint32(l.desc[id]+f*8,base+at+2048*f,true);v.setUint32(l.desc[id]+f*8+4,2048,true);}raw.set(encodeSprite4bpp(Array(4096).fill((f+id)%15+1)),f*2048);}b.set(l.compressed?compressSpriteLZ(raw):raw,at);
 }
 return b;
}
const profile=b=>attachThrowingSprites(b,{format:'native-frlg-sprites-1'});
for(const l of layouts)test(l.code+' revision '+(l.revision||0)+' native throwing frames preserve live descriptors and unrelated sprites',()=>{
 const b=fixture(l),p=profile(b);assert.equal(p.throwNames.length,l.counts.length);
 const choice={kind:'throw',id:0,side:'front'},r=readNativeSprite(b,p,choice),other=readNativeSprite(b,p,{...choice,id:1});assert.equal(r.frames.length,l.counts[0]);
 const pixels=Array(4096).fill(0);pixels[0]=9;pixels[4095]=3;
 const palette=r.palettes[0].slice();palette[9]='#ff0000';
 const edits=[{...choice,frame:2,pixels},{...choice,palette}];
 validateGameEdits({romEdits:{['a'.repeat(64)]:{sprites:edits}}});
 const out=new RomOutput(b);installNativeSpriteEdits(out,b,p,edits);
 const q=profile(out.bytes),re=readNativeSprite(out.bytes,q,choice);
 assert.deepEqual(Array.from(re.frames[2]),pixels);assert.equal(re.palettes[0][9],'#ff0000');
 for(let f=0;f<r.frames.length;f++)if(f!==2)assert.deepEqual(re.frames[f],r.frames[f]);
 assert.deepEqual(readNativeSprite(out.bytes,q,{...choice,id:1}).raw,other.raw);
 if(!l.compressed){assert.deepEqual(out.bytes.slice(l.desc[0],l.desc[0]+8*l.counts[0]),b.slice(l.desc[0],l.desc[0]+8*l.counts[0]));assert.deepEqual(out.bytes.slice(l.table,l.table+l.counts.length*8),b.slice(l.table,l.table+l.counts.length*8));}else{assert.notEqual(re.pixelAddress,r.pixelAddress);assert.deepEqual(out.bytes.slice(l.table+4,l.table+l.counts.length*8),b.slice(l.table+4,l.table+l.counts.length*8));}
 assert.deepEqual(out.bytes.slice(0,l.pixels[0]).filter((_,i)=>i<0x100),b.slice(0,0x100)); // header preserved
 const malformed=b.slice();malformed[l.compressed?l.refs[0]:l.desc[0]]^=1;assert.equal(profile(malformed).throwNames,undefined);
 assert.throws(()=>readNativeSprite(b,p,{...choice,id:99}),/existing native sprite/);
 assert.throws(()=>installNativeSpriteEdits(new RomOutput(b),b,p,[{...choice,frame:99,pixels}]),/native sprite frame/);
});
