// Exact reviewed H&S 2.0.6 / PikaYellow native profiles. The packed u16 ID and
// species records are not inferred from a title or map graphics heuristic.
import {sha256} from './sha256.js';
export const REVIEWED_OBJECT_PROFILES=Object.freeze({
 'cdfb9e1f83f72c05cb47af40fdf5635567b1973bcb759e070ad0971f67a49191':{speciesTable:0x7e6544},
 '37ef7218444f088388ad0087c230ff235d168a074a5fae6430f487da98fd1db7':{speciesTable:0x8dcc30},
 '0f1dc8b698bf450e1330725f3688f5ac52ff1a25e084eca6dbaf53bf178ea50f':{speciesTable:0x8e9af8},
 'da06eed0d8447db302dcad4ecb7abf2ec78b2d19921fa1ec4fc4aa79a9d01f19':{speciesTable:0x8ea09c,ordinaryTable:0x539f58,ordinaryCount:548,ordinaryPalettes:0x52d294,ordinaryPaletteCount:127,dynamicGraphics:[69],mapGroups:{address:0x132b444,count:106,mapCount:978},compactSecondary:{header:0xe78434,attributes:0xf35fda,metatiles:0xf36154,count:189}}
});
export async function reviewedObjectProfile(bytes){if(bytes.length!==33554432)return null;const digest=await sha256(bytes);return REVIEWED_OBJECT_PROFILES[digest]||null;}
export function objectGraphic(reader,o){const sprite=reader.objectEventProfile?reader.u16(o+1):reader.u8(o+1);if(!reader.objectEventProfile){const high=reader.engine==='rse'?reader.u8(o+2):0;if(high&0xc0||reader.mapGroupProfile?.sparse&&high!==0)return {sprite:reader.u16(o+1),unresolvedGraphic:true};return {sprite};}if((sprite&0xc000)!==0x4000||reader.u8(o+3)!==0)return {sprite};return {sprite,monster:{species:sprite&0x0fff,shiny:!!(sprite&0x2000),female:!!(sprite&0x1000)}};}
export function reviewedEventSpecies(reader,g,decode){const p=reader.objectEventProfile;if(!p||!Number.isInteger(g?.species)||g.species<1||g.species>=1574)return null;const a=p.speciesTable+g.species*268;if(!reader.valid(a,268))return null;const name=decode(reader.bytes,a+44,12);if(!name||!/[A-Za-z]/.test(name))return null;return{name:name.toLowerCase().replace(/(^|[ -])[a-z]/g,s=>s.toUpperCase()),at:a};}
export function reviewedEventSprite(reader,g,decode,decompress){const species=reviewedEventSpecies(reader,g,decode);if(!species)return null;try{const a=species.at, female=g.female&&reader.u16(a+212+2)===reader.u16(a+176+2)&&reader.ptr(a+212+28)>=0,info=a+(female?212:176);const width=reader.u16(info+8),height=reader.u16(info+10),size=width*height/2,images=reader.ptr(info+28),pixels=reader.ptr(images),pal=reader.ptr(a+(female&&(g.shiny?reader.ptr(a+264):reader.ptr(a+260))>=0?(g.shiny?264:260):g.shiny?252:248));if(reader.u16(info)!==65535||width<8||height<8||width>64||height>64||width%8||height%8||reader.u16(info+6)!==size||!reader.valid(images,8)||reader.u16(images+4)!==size||pixels<0||pal<0)return null;let raw=reader.u8(info+12)&128?decompress(reader.bytes,pixels,65536):reader.bytes.slice(pixels,pixels+size);if(raw.length<size)return null;raw=raw.subarray(0,size);const indices=new Uint8Array(width*height);for(let ty=0;ty<height/8;ty++)for(let tx=0;tx<width/8;tx++)for(let y=0;y<8;y++)for(let x=0;x<8;x++){const b=raw[(ty*width/8+tx)*32+y*4+(x>>>1)];indices[(ty*8+y)*width+tx*8+x]=(b>>((x&1)*4))&15;}const n=Math.max(...indices);if(!reader.valid(pal,(n+1)*2))return null;const colours=Array.from({length:16},(_,i)=>{if(i>n)return '#000000';const word=reader.u16(pal+i*2)&0x7fff;return '#'+[word&31,word>>5&31,word>>10&31].map(v=>Math.round(v*255/31).toString(16).padStart(2,'0')).join('');});return{width,height,indices,colours,name:species.name};}catch{return null;}}
export function reviewedMovement(n){const t=n.movement,rx=n.rangeX,ry=n.rangeY;const d={2:['Wander around',rx,ry],3:['Wander up/down',0,ry],4:['Wander down/up',0,ry],5:['Wander left/right',rx,0],6:['Wander right/left',rx,0]}[t];if(d&&[rx,ry].every(k=>Number.isInteger(k)&&k>=0&&k<=15))return{kind:'wander',label:d[0],range:{x:d[1],y:d[2]}};const fixed={0:'Stationary',7:'Face up',8:'Face down',9:'Face left',10:'Face right',12:'Berry tree growth'}[t];return fixed?{kind:'stationary',label:fixed,range:{x:0,y:0}}:{kind:'unresolved',label:'Native movement '+t};}


// Exact profile first-frame previews for ordinary native graphics. The
// source runtime resolves variable IDs and the Mauville bard dynamically;
// don't substitute a guessed frame for those.
export function reviewedOrdinaryEventSprite(reader,event,decompress){
 const p=reader.objectEventProfile,id=event?.sprite;
 if(!p?.ordinaryTable||!Number.isInteger(id)||id<0||id>=p.ordinaryCount||event.cloneTarget||event.monster||event.unresolvedGraphic||p.dynamicGraphics?.includes(id))return null;
 try{
  const info=reader.ptr(p.ordinaryTable+id*4);if(!reader.valid(info,36)||reader.u16(info)!==65535)return null;
  const w=reader.u16(info+8),h=reader.u16(info+10),size=w*h/2,im=reader.ptr(info+28),tag=reader.u16(info+2);
  if(w<8||h<8||w>64||h>64||w%8||h%8||reader.u16(info+6)!==size||!reader.valid(im,8)||reader.u16(im+4)!==size||reader.u8(im+6)>1)return null;
  const pix=reader.ptr(im);if(!reader.valid(pix))return null;
  const palettes=[];for(let i=0;i<p.ordinaryPaletteCount;i++){const at=p.ordinaryPalettes+i*8;if(!reader.valid(at,8))return null;const pal=reader.ptr(at);if(pal>=0&&reader.u16(at+4)===tag&&reader.valid(pal,32))palettes.push(pal);}
  if(new Set(palettes).size!==1)return null;
  const pal=palettes[0],raw=reader.u8(info+12)&128?decompress(reader.bytes,pix,65536):reader.valid(pix,size)?reader.bytes.slice(pix,pix+size):null;if(!raw||raw.length<size)return null;
  const indices=new Uint8Array(w*h);for(let ty=0;ty<h/8;ty++)for(let tx=0;tx<w/8;tx++)for(let y=0;y<8;y++)for(let x=0;x<8;x++){const byte=raw[(ty*w/8+tx)*32+y*4+(x>>>1)];indices[(ty*8+y)*w+tx*8+x]=(byte>>((x&1)*4))&15;}
  const colours=Array.from({length:16},(_,i)=>{const word=reader.u16(pal+2*i);if(word>=0x8000)throw Error('Unverified colour');return '#'+[word&31,word>>5&31,word>>10&31].map(v=>Math.round(v*255/31).toString(16).padStart(2,'0')).join('');});
  return {width:w,height:h,indices,colours,name:'Character graphic '+id};
 }catch{return null;}
}

export function reviewedCompactAttribute(reader,map,tileset,id,attributeSize){
 const p=reader.objectEventProfile?.compactSecondary;
 if(!p||attributeSize!==4||map.layout.secondary!==p.header||tileset.address!==p.header)return null;
 if(tileset.attrs!==p.attributes||tileset.metatiles!==p.metatiles||!Number.isInteger(id)||id<0||id>=p.count||!reader.valid(p.attributes+id*2,2))throw Error('Unverified compact secondary attribute record.');
 const raw=reader.u16(p.attributes+id*2),layer=raw>>>12;if(layer>2)throw Error('Unreviewed compact native layer type.');
 // The reviewed native FRLG layout dispatch translates this exact compact
 // bank's behavior/layer fields into the 32-bit semantic representation.
 return ((raw&255)|(layer<<29))>>>0;
}
