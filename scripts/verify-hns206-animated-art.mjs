import fs from 'node:fs';
import assert from 'node:assert/strict';
import {GbaMaps} from '../dist/rom.js';
import {importRomMaps} from '../dist/rom-import.js';
import {buildRom} from '../dist/rom-writer.js';
import {HNS206_ANIMATION_SOURCE} from '../dist/hns206-tile-animation.js';
import {HNS_FLOWERS,hns206FlowerFrames,protectedHns206TileSlots,verifiedHns206Tiles} from '../dist/hns206-tile-animation.js';

const [file,out,mode]=process.argv.slice(2);
if(!file||!out)throw Error('Usage: node scripts/verify-hns206-animated-art.mjs ORIGINAL.gba PRIVATE-OUTPUT.gba');
const input=new Uint8Array(fs.readFileSync(file)),reader=await new GbaMaps(input).discover(),key='0.21',native=reader.byKey(key);
assert.ok(await verifiedHns206Tiles(reader,HNS206_ANIMATION_SOURCE));
const pinned=protectedHns206TileSlots(reader,native,true),atlas=reader.atlas(native),profile=reader.profile(native),words=reader.blocks(native),w=native.layout.width,h=native.layout.height;
assert.ok(pinned?.size===96);
const tileWords=(id,r=reader,a=atlas)=>{
 const tileBank=id<profile.primaryCount?a.primary:a.secondary,at=tileBank.metatiles+(id<profile.primaryCount?id:id-profile.primaryCount)*profile.metatileBytes;
 return Array.from({length:profile.metatileBytes/2},(_,i)=>r.u16(at+2*i));
};
const wornTile=i=>tileWords(words[i]&1023).some(v=>pinned.has(v&1023));
const animated=Array.from(words.keys()).filter(wornTile);
assert.ok(animated.length>0);
const near=mode==='--flowers'?animated.filter(i=>tileWords(words[i]&1023).some(x=>(x&1023)>=508&&(x&1023)<512)):animated;
const target=Array.from(words.keys()).find(i=>!wornTile(i)&&i%w>5&&i%w<w-6&&Math.floor(i/w)>5&&Math.floor(i/w)<h-6&&near.some(j=>Math.abs(i%w-j%w)<3&&Math.abs(Math.floor(i/w)-Math.floor(j/w))<3));
assert.ok(target>=0);
const {project}=await importRomMaps(null,reader,[key],{sourceId:HNS206_ANIMATION_SOURCE,includeStory:false,encodeAtlas:async()=> 'data:image/png;base64,AAAA'});
const sourceFrames=hns206FlowerFrames(reader,native,true);
let newFrames=sourceFrames;
if(mode==='--flowers'){
 assert.ok(sourceFrames?.length===5);
 const swap=n=>n===15?6:n===13?8:n;
 newFrames=sourceFrames.map(frame=>frame.map(n=>swap(n&15)|swap(n>>4)<<4));
 assert.ok(newFrames.every((f,i)=>f.some((n,j)=>n!==sourceFrames[i][j])));
 project.tilesetAnimations={[HNS206_ANIMATION_SOURCE]:{[native.layout.primary]:{mapKey:key,keepNative:true,clips:[{name:'Johto flowers',tile:508,tiles:4,ticks:16,frames:newFrames}]}}};
}
const images=atlas.layers.map(()=>({width:w*16,height:h*16,data:new Uint8ClampedArray(w*h*1024)}));
for(let i=0;i<words.length;i++){
 const id=words[i]&1023,dx=i%w*16,dy=Math.floor(i/w)*16,sx=id%16*16,sy=Math.floor(id/16)*16;
 for(let l=0;l<images.length;l++)for(let y=0;y<16;y++){
  const src=((sy+y)*atlas.width+sx)*4,dst=((dy+y)*w*16+dx)*4;
  images[l].data.set(atlas.layers[l].subarray(src,src+64),dst);
 }
}
// A distinct new 8px artwork pattern, using colours that already fit one native palette.
const bank=atlas.primary,colors=[3,5,7].map(i=>reader.u16(bank.palettes+i*2));
for(let y=0;y<8;y++)for(let x=0;x<8;x++){
 const rgb=colors[((x+2*y)%5===0?2:(x^y)&1)],at=((Math.floor(target/w)*16+y)*w*16+target%w*16+x)*4;
 images[0].data.set([(rgb&31)*255/31,(rgb>>5&31)*255/31,(rgb>>10&31)*255/31,255],at);
}
const planes={lower:images[0],upper:images.at(-1),...(images.length===3?{middle:images[1]}:{}),baseIds:Array.from(words,v=>v&1023)};
const result=await buildRom(project,reader,{sourceId:HNS206_ANIMATION_SOURCE,renderMap:async()=>planes});
const report=result.reports.find(r=>r.key===key);assert.ok(report?.newGraphics>0&&report.newMetatiles>0&&!report.staticArtwork);
const revised=await new GbaMaps(result.bytes).discover(),map=revised.byKey(key),rt=revised.atlas(map);
assert.equal(revised.u32(map.layout.primary+20),reader.u32(native.layout.primary+20));
assert.equal(revised.u32(map.layout.secondary+20),0);
assert.deepEqual(revised.graphics(rt.primary),reader.graphics(atlas.primary),'Primary graphics including animation slots must remain byte-identical');
assert.deepEqual(rt.palettes,atlas.palettes);
assert.deepEqual(revised.events(map),reader.events(native));
const nw=revised.blocks(map);
for(const i of words.keys())if(i!==target)assert.equal(nw[i],words[i],'Unexpected cell '+i);
assert.notEqual(nw[target]&1023,words[target]&1023);
assert.equal(nw[target]&0xfc00,words[target]&0xfc00);
for(const i of animated)assert.deepEqual(tileWords(nw[i]&1023,revised,rt),tileWords(words[i]&1023),'Animated cell '+i+' changed tile/palette references');
assert.ok(tileWords(nw[target]&1023,revised,rt).some(v=>(v&1023)>=profile.graphicsCount));
const rebuilt=hns206FlowerFrames(revised,map,true);
assert.deepEqual(rebuilt,newFrames);
for(let i=0;i<5;i++){
 const ptr=reader.ptr(HNS_FLOWERS.table+i*4);
 assert.deepEqual(revised.bytes.slice(ptr,ptr+128),reader.bytes.slice(ptr,ptr+128));
}
fs.writeFileSync(out,result.bytes);
console.log(JSON.stringify({target:[target%w,Math.floor(target/w)],animatedCells:animated.length,nearestAnimation:near.find(j=>Math.abs(target%w-j%w)<3&&Math.abs(Math.floor(target/w)-Math.floor(j/w))<3),changedFrames:newFrames.filter((f,i)=>f.some((n,j)=>n!==sourceFrames[i][j])).length,report}));
