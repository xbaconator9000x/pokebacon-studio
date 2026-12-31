// Native layer replacement against exact, tested ROM builds. No game assets included.
import {compressGbaLZ} from './gba-lz.js';
import {c27CompiledTitleProfile,verifyC27LinkedTitle,packC27TitleLayer} from './compiled-title-c27.js';
const PROFILES=[
 {name:'FireRed (US 1.0)',hash:'3d0c79f1627022e18765766f6cb5ea067f6b5bf7dca115552189ad65a5c3a8ac',role:'foreground',tiles:0xead608,tilesCap:0x8dc,tilesSize:4320,map:0xeadee4,mapCap:0x1b0,mapSize:1280,pal:0xead5e8,bank:13,ref:[0x78aa4,0x78aa8],customPalette:true},
 {name:'FireRed (US 1.1)',hash:'729041b940afe031302d630fdbe57c0c145f3f7b6d9b8eca5e98678d0ca4d059',role:'foreground',tiles:0xead608,tilesCap:0x8dc,tilesSize:4320,map:0xeadee4,mapCap:0x1b0,mapSize:1280,pal:0xead5e8,bank:13,ref:[0x78ab8,0x78abc],customPalette:true},
 {name:'Emerald (US)',hash:'a9dec84dfe7f62ab2220bafaef7479da0929d066ece16a6885f6226db19085af',role:'background',tiles:0x53f058,tilesCap:0x7e4,tilesSize:8192,map:0x53f83c,mapCap:0x300,mapSize:2048,pal:0xdde418,bank:14,ref:[0xaa95c,0xaa964],customPalette:false},
 {name:'Heart & Soul 2.0.6',hash:'cdfb9e1f83f72c05cb47af40fdf5635567b1973bcb759e070ad0971f67a49191',role:'background',tiles:0x112e03c,tilesCap:2452,tilesSize:8192,map:0x112de2c,mapCap:528,mapSize:2048,pal:0x67c574,bank:14,ref:[0x224654,0x224660],customPalette:true}
];
export function compiledTitleProfile(hash){const p=PROFILES.find(p=>p.hash===hash);return p?{...p,ref:[...p.ref]}:c27CompiledTitleProfile(hash);}
const read16=(b,o)=>b[o]|b[o+1]<<8;
const put16=(b,o,n)=>{b[o]=n&255;b[o+1]=n>>8;};
const hex=b=>Array.from(b,n=>n.toString(16).padStart(2,'0')).join('');
const distance=(a,b)=>( (a&31)-(b&31))**2+((a>>5&31)-(b>>5&31))**2+((a>>10&31)-(b>>10&31))**2;
export async function planCompiledTitle(source,hash,rgba,{matchPalette=false}={}){
 const p=compiledTitleProfile(hash);
 if(!p||!(source instanceof Uint8Array)||hex(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',source)))!==p.hash)throw Error('No exact reviewed title adapter for this original ROM.');
 if(p.encoding==='c27-raw8'){verifyC27LinkedTitle(p,source);return packC27TitleLayer(p,source,rgba);}
 const view=new DataView(source.buffer,source.byteOffset,source.byteLength);
 if(p.ref.some((r,i)=>view.getUint32(r,true)!==0x08000000+(i?p.map:p.tiles)))throw Error('Title pointer changed; reopen the exact original.');
 return packCompiledTitleLayer(p,source,rgba,{matchPalette});
}
// Pure encoder: no ROM is modified. Only the verified planner can queue it.
export function packCompiledTitleLayer(p,source,rgba,{matchPalette=false}={}){
 if(!(rgba instanceof Uint8Array||rgba instanceof Uint8ClampedArray)||rgba.length!==240*160*4)throw Error('Use a full 240 × 160 native layer.');
 const pal=Array.from({length:16},(_,i)=>read16(source,p.pal+2*i)&32767),lookup=new Map(),indices=new Uint8Array(240*160),converted=new Uint8ClampedArray(rgba.length);
 let next=1,matched=0;
 for(let i=0;i<indices.length;i++){
  const a=rgba[4*i+3];if(!a)continue;if(a!==255)throw Error('Use binary transparency for native title graphics.');
  const c=(rgba[4*i]>>3)|((rgba[4*i+1]>>3)<<5)|((rgba[4*i+2]>>3)<<10);
  if(!lookup.has(c)){
   let j;
   if(p.customPalette){if(next===16)throw Error('This layer supports at most 15 visible colours and transparency.');j=next++;pal[j]=c;}
   else{j=pal.indexOf(c,1);if(j<1){if(!matchPalette)throw Error('This layer shares its native palette. Enable explicit nearest-colour matching or use its original colours.');j=1;for(let k=2;k<16;k++)if(distance(c,pal[k])<distance(c,pal[j]))j=k;}}
   lookup.set(c,j);
  }
  const j=lookup.get(c);indices[i]=j;if(pal[j]!==c)matched++;
  const v=pal[j];converted.set([Math.round((v&31)*255/31),Math.round((v>>5&31)*255/31),Math.round((v>>10&31)*255/31),255],4*i);
 }
 const tiles=new Uint8Array(p.tilesSize),map=new Uint8Array(p.mapSize),seen=new Map([[hex(new Uint8Array(32)),0]]);let count=1;
 for(let ty=0;ty<20;ty++)for(let tx=0;tx<30;tx++){
  const tile=new Uint8Array(32);for(let y=0;y<8;y++)for(let x=0;x<8;x++){const v=indices[(ty*8+y)*240+tx*8+x];tile[y*4+(x>>1)]|=v<<((x&1)*4);}
  const key=hex(tile);if(!seen.has(key)){if(count>=p.tilesSize/32)throw Error('Artwork exceeds '+p.tilesSize/32+' native tile slots. Simplify or repeat tiles.');seen.set(key,count);tiles.set(tile,count++*32);}
  put16(map,(ty*32+tx)*2,seen.get(key)|(p.bank<<12));
 }
 const writes=[];
 for(const [at,raw,cap] of [[p.tiles,tiles,p.tilesCap],[p.map,map,p.mapCap]]){
  const compressed=compressGbaLZ(raw);if(compressed.length>cap)throw Error('Compressed title layer exceeds its reviewed slot ('+compressed.length+' / '+cap+' bytes). Simplify the art; no ROM allocation was made.');
  const bytes=source.slice(at,at+cap);bytes.set(compressed);writes.push({at,bytes});
 }
 if(p.customPalette){const bytes=new Uint8Array(32);pal.forEach((v,i)=>put16(bytes,i*2,v));writes.push({at:p.pal,bytes});}
 return {profile:p,writes,converted,tiles:count,matched};
}
