// Exact linked C27 graphics slots only. No game artwork, audio or executable code is stored here.
import {crc32} from './zip.js';
import {stageROMHexBatch} from './native-hex-workspace.js';
const RAW={tiles:10304,map:2048,palette:512};
const RANGES={tiles:[0x7fefa4,0x108abde],map:[0x7fdda4,0x7fe5a4,0x108a3de],palette:[0x7feda4,0x108a1de]};
// Each literal was verified against the exact canonical linked ROM. The title
// runtime deliberately keeps the final storyboard tiles in VRAM on handoff.
const REFS=[[0x7fdd90,0x7fefa4],[0x7fdd94,0x7feda4],[0x7fdd98,0x7fe5a4],[0x7fdd9c,0x7fdda4],[0x1c4e20,0x108abde],[0x1c4cb0,0x108a3de],[0x1c4e28,0x108a3de],[0x1c4cd0,0x108a1de],[0x1c4e50,0x108a1de]];
const CAVE_RANGES={tiles:[0x7fefa4,0x108abbe],map:[0x7fdda4,0x7fe5a4,0x108a3be],palette:[0x7feda4,0x108a1be]};
const CAVE_REFS=[[0x7fdd90,0x7fefa4],[0x7fdd94,0x7feda4],[0x7fdd98,0x7fe5a4],[0x7fdd9c,0x7fdda4],[0x1c4e20,0x108abbe],[0x1c4cb0,0x108a3be],[0x1c4e28,0x108a3be],[0x1c4cd0,0x108a1be],[0x1c4e50,0x108a1be]];
const PROFILES=[
 {name:'Yellow Heart & Soul C27 (BPYE Flash fix)',hash:'a67786126bb477190b1fe6334f2af04f8bfe04b8a1dfc0dc0b2237ae9e796a74',crc:0x625c1285},
 {name:'Yellow Heart & Soul C27 (BPEE Flash fix)',hash:'73c6ffde2e7cf043a241234b8a03a26416118ce2bb71af3d477792c14fb39a64',crc:0xb3f8c210},
 {name:'Yellow Heart & Soul C27 (BPEE cave revision)',hash:'74b8d622f91cc697c44e0456af203090afd6ded9fdda9e5e8969f0c536f99d78',crc:0xafbf6c36,ranges:CAVE_RANGES,refs:CAVE_REFS}
];
export function c27CompiledTitleProfile(hash){const p=PROFILES.find(q=>q.hash===hash);return p?{...p,role:'background',encoding:'c27-raw8',seamless:true,ranges:structuredClone(p.ranges||RANGES),refs:structuredClone(p.refs||REFS),sizes:{...RAW}}:null;}
const eq=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const hex=b=>Array.from(b,n=>n.toString(16).padStart(2,'0')).join('');
// The caller first checks full SHA256; CRC and literal link checks are
// additional independent invariants before these seven fixed ranges are used.
export function verifyC27LinkedTitle(p,source){
 if(!(source instanceof Uint8Array)||source.length!==32*1024*1024||crc32(source)!==p.crc)throw Error('C27 title adapter requires the exact reviewed Flash-fixed ROM.');
 const v=new DataView(source.buffer,source.byteOffset,source.byteLength);
 if(p.refs.some(([at,target])=>v.getUint32(at,true)!==0x08000000+target))throw Error('C27 title graphics link changed; reopen the exact original.');
 for(const [key,addresses] of Object.entries(p.ranges)){
  const size=p.sizes[key],first=source.subarray(addresses[0],addresses[0]+size);
  if(first.length!==size||addresses.some(a=>a%2||!eq(first,source.subarray(a,a+size))))throw Error('C27 title and final opening assets no longer agree.');
 }
 if(source.subarray(p.ranges.tiles[0],p.ranges.tiles[0]+64).some(Boolean)||v.getUint16(p.ranges.palette[0],true)!==0x7fff)throw Error('C27 title blank tile or white backdrop changed.');
}
// Standalone deterministic encoder; it NEVER mutates the supplied ROM. The
// production planner alone validates full ROM identity before queueing.
export function packC27TitleLayer(p,source,rgba){
 if(!(rgba instanceof Uint8Array||rgba instanceof Uint8ClampedArray)||rgba.length!==240*160*4)throw Error('Use a full 240 × 160 native layer.');
 if(p.sizes.tiles!==10304||p.sizes.map!==2048||p.sizes.palette!==512)throw Error('Unreviewed C27 title graphics shape.');
 const pal=source.slice(p.ranges.palette[0],p.ranges.palette[0]+512), palView=new DataView(pal.buffer,pal.byteOffset,pal.byteLength),indices=new Uint8Array(240*160),converted=new Uint8ClampedArray(rgba.length),lookup=new Map([[0x7fff,0]]);let next=1;
 palView.setUint16(0,0x7fff,true);
 for(let i=0;i<indices.length;i++){
  const j=i*4,a=rgba[j+3];if(a!==0&&a!==255)throw Error('Use binary transparency for native title graphics.');
  if(!a){converted.set([255,255,255,255],j);continue;}
  const c=(rgba[j]>>3)|((rgba[j+1]>>3)<<5)|((rgba[j+2]>>3)<<10);
  if(!lookup.has(c)){
   if(next===241)next++; // existing final-opening matte index remains reserved
   if(next===256)throw Error('C27 permits at most 254 visible non-white colours plus its white backdrop.');
   lookup.set(c,next);palView.setUint16(next++*2,c,true);
  }
  indices[i]=lookup.get(c);converted.set([Math.round((c&31)*255/31),Math.round((c>>5&31)*255/31),Math.round((c>>10&31)*255/31),255],j);
 }
 const tiles=new Uint8Array(p.sizes.tiles),map=new Uint8Array(p.sizes.map),mv=new DataView(map.buffer),pool=new Map([[hex(new Uint8Array(64)),0]]);let count=1;
 for(let y=0;y<20;y++)for(let x=0;x<30;x++){
  const t=new Uint8Array(64);for(let row=0;row<8;row++)t.set(indices.subarray((y*8+row)*240+x*8,(y*8+row)*240+x*8+8),row*8);
  const k=hex(t);if(!pool.has(k)){if(count>=tiles.length/64)throw Error('C27 title exceeds its 161 reviewed native 8bpp tile slots. Simplify or repeat tiles.');pool.set(k,count);tiles.set(t,count++*64);}
  mv.setUint16((y*32+x)*2,pool.get(k),true);
 }
 const data={tiles,map,palette:pal},writes=[];
 for(const [key,addresses] of Object.entries(p.ranges))for(const at of addresses)writes.push({at,bytes:data[key].slice()});
 return {profile:p,writes,converted,tiles:count,matched:0};
}
// Existing generic HEX action remains capped at 4 KiB. The seven reviewed
// raw arrays can be larger, so stage regular bounded chunks in a private
// working copy, then install the complete hex model in one project history
// change. A single failing chunk never leaks earlier chunks into the project.
export function stageC27TitlePlan(project,sourceId,source,proposal){
 const profile=c27CompiledTitleProfile(sourceId);
 if(!profile||proposal?.profile?.hash!==sourceId||proposal?.writes?.length!==7)throw Error('Review the exact C27 static title layer first.');
 verifyC27LinkedTitle(profile,source);
 const expected=Object.entries(profile.ranges).flatMap(([key,arr])=>arr.map(at=>[at,profile.sizes[key]]));
 if(proposal.writes.some((w,i)=>!(w.bytes instanceof Uint8Array)||w.at!==expected[i][0]||w.bytes.length!==expected[i][1]))throw Error('Reviewed C27 title ranges changed.');
 for(const [key,addresses] of Object.entries(profile.ranges)){
  const first=proposal.writes.find(w=>w.at===addresses[0]).bytes;
  if(addresses.some(at=>!eq(first,proposal.writes.find(w=>w.at===at).bytes)))throw Error('C27 title and final opening replacements must agree.');
 }
 const shadow={hexStudio:structuredClone(project.hexStudio)};let count=0;
 for(const w of proposal.writes)for(let i=0;i<w.bytes.length;i+=4096){const r=stageROMHexBatch(shadow,sourceId,source,[{at:w.at+i,bytes:w.bytes.slice(i,i+4096)}]);count+=r.changed;}
 if(count)project.hexStudio=shadow.hexStudio;return count;
}
