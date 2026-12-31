// Native layer replacement against exact, tested ROM builds. No game assets included.
import {compressGbaLZ} from './gba-lz.js';
import {decompressLZ} from './rom.js';
import {crc32} from './zip.js';
import {stageROMHexBatch} from './native-hex-workspace.js';
import {c27CompiledTitleProfile,verifyC27LinkedTitle,packC27TitleLayer} from './compiled-title-c27.js';
const PROFILES=[
 {originalPNG:true,crc:0xdd88761c,name:'FireRed (US 1.0)',hash:'3d0c79f1627022e18765766f6cb5ea067f6b5bf7dca115552189ad65a5c3a8ac',role:'foreground',tiles:0xead608,tilesCap:0x8dc,tilesSize:4320,map:0xeadee4,mapCap:0x1b0,mapSize:1280,pal:0xead5e8,bank:13,ref:[0x78aa4,0x78aa8],customPalette:true},
 {originalPNG:true,crc:0x84ee4776,name:'FireRed (US 1.1)',hash:'729041b940afe031302d630fdbe57c0c145f3f7b6d9b8eca5e98678d0ca4d059',role:'foreground',tiles:0xead608,tilesCap:0x8dc,tilesSize:4320,map:0xeadee4,mapCap:0x1b0,mapSize:1280,pal:0xead5e8,bank:13,ref:[0x78ab8,0x78abc],customPalette:true},
 {name:'Emerald (US)',hash:'a9dec84dfe7f62ab2220bafaef7479da0929d066ece16a6885f6226db19085af',role:'background',tiles:0x53f058,tilesCap:0x7e4,tilesSize:8192,map:0x53f83c,mapCap:0x300,mapSize:2048,pal:0xdde418,bank:14,ref:[0xaa95c,0xaa964],customPalette:false},
 {name:'Heart & Soul 2.0.6',hash:'cdfb9e1f83f72c05cb47af40fdf5635567b1973bcb759e070ad0971f67a49191',role:'background',tiles:0x112e03c,tilesCap:2452,tilesSize:8192,map:0x112de2c,mapCap:528,mapSize:2048,pal:0x67c574,bank:14,ref:[0x224654,0x224660],customPalette:true}
];
for(const [i,p] of PROFILES.slice(0,2).entries()){
 const d=i*0x14,g=i*0x70;
 PROFILES.push({...p,role:'logo',wide:true,tiles:0xeab8c4,tilesCap:6860,tilesSize:16384,map:0xead390,mapCap:600,mapSize:1280,pal:0xeab6c4,palCount:208,bank:0,ref:[0x78a98+d,0x78a9c+d],paletteRefs:[0x78a94+d,0x796c0+d]});
 PROFILES.push({...p,role:'background',tiles:0x3bf58c+g,tilesCap:28,tilesSize:128,map:0x3bf5a8+g,mapCap:164,mapSize:1280,pal:0xeae094,bank:14,ref:[0x78ab8+d,0x78abc+d],paletteRefs:[0x78aac+d,0x794c4+d,0x7951c+d,0x796c8+d],customPalette:false});
}
export function compiledTitleProfiles(hash){const p=PROFILES.filter(p=>p.hash===hash).map(p=>({...p,ref:[...p.ref],paletteRefs:p.paletteRefs?.slice()}));const c=c27CompiledTitleProfile(hash);return c?[c]:p;}
export function compiledTitleProfile(hash,role){return compiledTitleProfiles(hash).find(p=>!role||p.role===role)||null;}
function verifyPointers(p,source){const v=new DataView(source.buffer,source.byteOffset,source.byteLength);if(p.ref.some((r,i)=>v.getUint32(r,true)!==0x08000000+(i?p.map:p.tiles))||p.paletteRefs?.some(r=>v.getUint32(r,true)!==0x08000000+p.pal))throw Error('Title pointer changed; reopen the exact original.');}
async function verifiedProfile(source,hash,role){const p=compiledTitleProfile(hash,role);if(!p||!(source instanceof Uint8Array)||hex(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',source)))!==p.hash)throw Error('No exact reviewed title adapter for this original ROM.');return p;}
const read16=(b,o)=>b[o]|b[o+1]<<8;
const put16=(b,o,n)=>{b[o]=n&255;b[o+1]=n>>8;};
const hex=b=>Array.from(b,n=>n.toString(16).padStart(2,'0')).join('');
const distance=(a,b)=>( (a&31)-(b&31))**2+((a>>5&31)-(b>>5&31))**2+((a>>10&31)-(b>>10&31))**2;
export async function planCompiledTitle(source,hash,rgba,{matchPalette=false,role}={}){
 const p=await verifiedProfile(source,hash,role);
 if(p.encoding==='c27-raw8'){verifyC27LinkedTitle(p,source);return packC27TitleLayer(p,source,rgba);}
 verifyPointers(p,source);return packCompiledTitleLayer(p,source,rgba,{matchPalette});
}
export async function readCompiledTitleLayer(source,hash,role){
 const p=await verifiedProfile(source,hash,role);
 if(!p.originalPNG)throw Error('Original PNG import is not reviewed for this profile.');
 verifyPointers(p,source);
 const tiles=decompressLZ(source.subarray(p.tiles,p.tiles+p.tilesCap),0,p.tilesSize),map=decompressLZ(source.subarray(p.map,p.map+p.mapCap),0,p.mapSize);
 if(tiles.length!==p.tilesSize||map.length!==p.mapSize)throw Error('Unexpected native layer size.');
 const out=new Uint8ClampedArray(240*160*4),width=p.wide?64:32;
 for(let y=0;y<160;y++)for(let x=0;x<240;x++){const e=read16(map,((y>>3)*32+(x>>3))*2),tile=e&1023,px=e&1024?7-(x&7):x&7,py=e&2048?7-(y&7):y&7;
 if(tile>=tiles.length/width||(!p.wide&&(e>>12)!==p.bank))throw Error('Native tile or palette bank out of bounds.');
 const at=tile*width+py*(p.wide?8:4)+(p.wide?px:px>>1),i=p.wide?tiles[at]:(tiles[at]>>((px&1)*4))&15;if(!i)continue;
 if(i>=(p.palCount||16))throw Error('Native palette index out of bounds.');const v=read16(source,p.pal+2*i);out.set([Math.round((v&31)*255/31),Math.round((v>>5&31)*255/31),Math.round((v>>10&31)*255/31),255],(y*240+x)*4);}
 return out;
}
export function stageWideCompiledTitlePlan(project,sourceId,source,proposal){
 const p=compiledTitleProfile(sourceId,'logo');if(!p?.wide||proposal?.profile?.hash!==sourceId||proposal.profile.role!=='logo')throw Error('Review the exact FireRed logo layer first.');
 if(!(source instanceof Uint8Array)||source.length!==16*1024*1024||crc32(source)!==p.crc)throw Error('Review the exact original FireRed ROM again.');
 verifyPointers(p,source);const expected=[[p.tiles,p.tilesCap],[p.map,p.mapCap],[p.pal,p.palCount*2]];
 if(proposal.writes?.length!==3||proposal.writes.some((w,i)=>!(w.bytes instanceof Uint8Array)||w.at!==expected[i][0]||w.bytes.length!==expected[i][1]))throw Error('Reviewed logo ranges changed.');
 const shadow={hexStudio:structuredClone(project.hexStudio)};let count=0;
 for(const w of proposal.writes)for(let i=0;i<w.bytes.length;i+=4096)count+=stageROMHexBatch(shadow,sourceId,source,[{at:w.at+i,bytes:w.bytes.slice(i,i+4096)}]).changed;
 if(count)project.hexStudio=shadow.hexStudio;return count;
}
// Pure encoder: no ROM is modified. Only the verified planner can queue it.
export function packCompiledTitleLayer(p,source,rgba,{matchPalette=false}={}){
 if(!(rgba instanceof Uint8Array||rgba instanceof Uint8ClampedArray)||rgba.length!==240*160*4)throw Error('Use a full 240 × 160 native layer.');
 const colours=p.palCount||16,tileBytes=p.wide?64:32,pal=Array.from({length:colours},(_,i)=>read16(source,p.pal+2*i)&32767),lookup=new Map(),indices=new Uint8Array(240*160),converted=new Uint8ClampedArray(rgba.length);
 let next=1,matched=0;
 for(let i=0;i<indices.length;i++){
  const a=rgba[4*i+3];if(!a)continue;if(a!==255)throw Error('Use binary transparency for native title graphics.');
  const c=(rgba[4*i]>>3)|((rgba[4*i+1]>>3)<<5)|((rgba[4*i+2]>>3)<<10);
  if(!lookup.has(c)){
   let j;
   if(p.customPalette){if(next===colours)throw Error('This layer supports at most '+(colours-1)+' visible colours and transparency.');j=next++;pal[j]=c;}
   else{j=pal.indexOf(c,1);if(j<1){if(!matchPalette)throw Error('This layer shares its native palette. Enable explicit nearest-colour matching or use its original colours.');j=1;for(let k=2;k<colours;k++)if(distance(c,pal[k])<distance(c,pal[j]))j=k;}}
   lookup.set(c,j);
  }
  const j=lookup.get(c);indices[i]=j;if(pal[j]!==c)matched++;
  const v=pal[j];converted.set([Math.round((v&31)*255/31),Math.round((v>>5&31)*255/31),Math.round((v>>10&31)*255/31),255],4*i);
 }
 const tiles=new Uint8Array(p.tilesSize),map=new Uint8Array(p.mapSize),seen=new Map([[hex(new Uint8Array(tileBytes)),0]]);let count=1;
 for(let ty=0;ty<20;ty++)for(let tx=0;tx<30;tx++){
  const tile=new Uint8Array(tileBytes);for(let y=0;y<8;y++)for(let x=0;x<8;x++){const v=indices[(ty*8+y)*240+tx*8+x];if(p.wide)tile[y*8+x]=v;else tile[y*4+(x>>1)]|=v<<((x&1)*4);}
  const key=hex(tile);if(!seen.has(key)){if(count>=p.tilesSize/tileBytes)throw Error('Artwork exceeds '+p.tilesSize/tileBytes+' native tile slots. Simplify or repeat tiles.');seen.set(key,count);tiles.set(tile,count++*tileBytes);}
  put16(map,(ty*32+tx)*2,seen.get(key)|(p.bank<<12));
 }
 const writes=[];
 for(const [at,raw,cap] of [[p.tiles,tiles,p.tilesCap],[p.map,map,p.mapCap]]){
  const compressed=compressGbaLZ(raw);if(compressed.length>cap)throw Error('Compressed title layer exceeds its reviewed slot ('+compressed.length+' / '+cap+' bytes). Simplify the art; no ROM allocation was made.');
  const bytes=source.slice(at,at+cap);bytes.set(compressed);writes.push({at,bytes});
 }
 if(p.customPalette){const bytes=new Uint8Array(colours*2);pal.forEach((v,i)=>put16(bytes,i*2,v));writes.push({at:p.pal,bytes});}
 return {profile:p,writes,converted,tiles:count,matched};
}
