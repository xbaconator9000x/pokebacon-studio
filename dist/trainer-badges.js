/* Stock English Emerald 1.0 Trainer Card Hoenn badge art.
 * Disassembly verifies the separate 32-byte bank-3 LoadPalette call and
 * badge-sheet decompression in the Hoenn branch. The Kanto branch and
 * trainer-card banks 0–2 are not repointed, even though adjacent badge
 * palettes happen to be byte-identical in the original ROM.
 * Reuse verified native pointers so exported badge edits can be reopened.
 */
import { BADGE_PROFILES } from './trainer-badge-profiles.js';
import { decompressLZ } from './rom.js';
import { compressSpriteLZ, decodeSprite4bpp, encodeSprite4bpp, decodeSpritePalette, encodeSpritePalette } from './native-sprites.js';
const BASE=0x08000000, GFXREF=0xc2bec, PALREF=0xc4470, MIN_NEW=0xe3df64;
export const BADGE_NAMES=['Stone','Knuckle','Dynamo','Heat','Balance','Feather','Mind','Rain'];
const ANCHORS=[
 [0xc4418,'114c226811495018007800282ad01049104bd018007880004018006800216022ddf77efa0c4830212022ddf779fa20680a494018007800282fd0094810212022ddf76efa29e00000'],
 [0xc4460,'e89c03022a050000e4fa560835050000'],
 [0xc4474,'34050000acf456081049114bd018007880004018006800216022ddf753fa0d4830212022ddf74efa20680b4940180078002804d0094810212022ddf743fa084840212022ddf73efa3be00000f8fa560835050000'],
 [0xc44c8,'0cf5560834050000ccf456082cf55608'],
 [0xc2bd0,'04480168044a8818007800280ad00348034a32e0e89c03022a050000'],
 [0xc2bf0,'a81300000148024a27e0000014f85608a8130000'],
 [0xc2c4a,'891824f220fa0ce00000e89c0302']
];
const equal=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
const bytesOf=hex=>Uint8Array.from(hex.match(/../g),x=>parseInt(x,16));
const sig=ANCHORS.map(([a,h])=>[a,bytesOf(h)]);
const ptr=(b,a)=>new DataView(b.buffer,b.byteOffset,b.byteLength).getUint32(a,true)-BASE;
function findLegacyEmeraldArt(bytes){
 if(bytes.length<0x570000||String.fromCharCode(...bytes.subarray(0xac,0xb0))!=='BPEE'||bytes[0xbc]!==0)return null;
 if(!sig.every(([a,s])=>equal(bytes.subarray(a,a+s.length),s)))return null;
 const graphic=ptr(bytes,GFXREF),palette=ptr(bytes,PALREF);
 // Only the known original targets, or freshly relocated assets in otherwise
 // verified stock code, are permitted. Never decode pointers into card tables.
 if((graphic!==0x56f5cc&&graphic<MIN_NEW)||(palette!==0x56f4ec&&palette<MIN_NEW))return null;
 if(graphic%4||palette%4||graphic+4>bytes.length||palette+32>bytes.length)return null;
 if(bytes[graphic]!==0x10||bytes[graphic+1]!==0||bytes[graphic+2]!==4||bytes[graphic+3]!==0)return null;
 const rawPalette=bytes.slice(palette,palette+32);
 for(let i=1;i<32;i+=2)if(rawPalette[i]&128)return null;
 try{
  const raw=decompressLZ(bytes,graphic,1024);if(raw.length!==1024)return null;
  const sheet=decodeSprite4bpp(raw,128,16);
  const frames=Array.from({length:8},(_,b)=>Array.from({length:256},(_,i)=>sheet[(i>>4)*128+b*16+(i&15)]));
  return {graphic,palette,gfxRef:GFXREF,palRef:PALREF,frames,colours:decodeSpritePalette(rawPalette),rawPalette};
 }catch{return null;}
}
export const KANTO_BADGE_NAMES=['Boulder','Cascade','Thunder','Rainbow','Soul','Marsh','Volcano','Earth'];
const crc32=bytes=>{let c=-1;for(const v of bytes){c^=v;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^-1)>>>0;};
const u16=(b,a)=>b[a]|b[a+1]<<8;
const atSlots=p=>Array.from({length:8},(_,i)=>[p.mapWidth*p.y+4+i*3,p.mapWidth*p.y+5+i*3,p.mapWidth*(p.y+1)+4+i*3,p.mapWidth*(p.y+1)+5+i*3]);
const readAsset=(bytes,at,size,raw,max=size)=>{if(at<0||at+4>bytes.length)return null;if(raw)return at+size<=bytes.length?bytes.slice(at,at+size):null;const n=bytes[at+1]|bytes[at+2]<<8|bytes[at+3]<<16;if(bytes[at]!==16||n<size||n>max)return null;const r=decompressLZ(bytes,at,n);return r.length===n?r:null;};
function getProfile(bytes){const code=String.fromCharCode(...bytes.subarray(0xac,0xb0));return BADGE_PROFILES.find(p=>p.code===code&&p.revision===bytes[0xbc]&&p.anchors.every(([a,h])=>equal(bytes.subarray(a,a+h.length/2),bytesOf(h))));}
function allowed(p,at,i,bytes){return at%4===0&&at>=0&&at<bytes.length&&(at===p.original[i]||at>=p.minimum);}
export function findBadgeArt(bytes){
 const p=getProfile(bytes);
 if(!p){const legacy=findLegacyEmeraldArt(bytes);return legacy?{...legacy,names:BADGE_NAMES,game:'Emerald',profile:null}:null;}
 const targets=p.refs.map(a=>ptr(bytes,a));if(!targets.slice(0,2).every((at,i)=>allowed(p,at,i,bytes)))return null;
 try{
  const [graphic,palette]=targets,rawPalette=bytes.slice(palette,palette+32),raw=readAsset(bytes,graphic,1024,p.raw);
  if(!raw||rawPalette.length!==32||rawPalette.some((v,i)=>(i&1)&&(v&128)))return null;
  const sheet=decodeSprite4bpp(raw,128,16),frames=Array.from({length:8},(_,b)=>Array.from({length:256},(_,i)=>sheet[(i>>4)*128+b*16+(i&15)]));
  const art={graphic,palette,gfxRef:p.refs[0],palRef:p.refs[1],frames,colours:decodeSpritePalette(rawPalette),rawPalette,profile:p,game:p.game,names:p.y===16?KANTO_BADGE_NAMES:BADGE_NAMES};
  if(!targets.slice(2).every((at,i)=>allowed(p,at,i+2,bytes)))return art;
  const tiles=readAsset(bytes,targets[2],p.raw?0x1480:p.game==='Emerald'?5120:6144,p.raw,p.capacity*32),map=readAsset(bytes,targets[3],p.mapWidth*40,p.raw);
  if(!tiles||!map)return art;
  const masked=map.slice(),positions=atSlots(p);for(const pos of positions.flat())masked.fill(0,pos*2,pos*2+2);
  if(crc32(masked)!==p.frontCRC||!p.others.every((at,i)=>{const a=readAsset(bytes,at,p.mapWidth*40,p.raw);return a&&crc32(a)===p.otherCRC[i];}))return art;
  const slots=positions.map(quad=>quad.map(pos=>u16(map,pos*2)));
  if(slots.flat().some(v=>(v>>>12)!==0||(v&1023)*32+32>tiles.length))return art;
  // Reserved tiles must not be used by other card screens or front positions.
  const reserved=new Set(p.free),slotSet=new Set(positions.flat());
  for(let i=0;i<map.length/2;i++)if(!slotSet.has(i)&&reserved.has(u16(map,i*2)&1023))return art;
  const recesses=slots.map(quad=>Array.from({length:256},(_,i)=>{const x=i&15,y=i>>4,v=quad[(y>>3)*2+(x>>3)],tx=v&1024?7-(x&7):x&7,ty=v&2048?7-(y&7):y&7;return tiles[(v&1023)*32+ty*4+(tx>>1)]>>(4*(tx&1))&15;}));
  const recessBackground=positions.map(quad=>Array.from({length:256},(_,i)=>{const x=i&7,y=i>>4,v=u16(map,(quad[(y>>3)*2+1]+1)*2),tx=v&1024?7-x:x,ty=v&2048?7-(y&7):y&7;return tiles[(v&1023)*32+ty*4+(tx>>1)]>>(4*(tx&1))&15;}));
  return {...art,recesses,recessBackground,recessColours:decodeSpritePalette(bytes.slice(p.pal0,p.pal0+32)),recessTiles:tiles,recessMap:map,positions};
 }catch{return null;}
}
export const badgeRecess=(art,e,id)=>Array.from(e?.recesses?.[id]||art.recesses[id]);
export function matchingBadgeRecess(art,e,id){if(!art.recesses)throw Error('Empty badge art is not verified.');const f=badgeFrame(art,e,id),p=art.profile;return f.map((v,i)=>{if(!v)return art.recessBackground[id][i];const x=i&15,y=i>>4;return x===0||x===15||y===0||y===15||!f[i-1]||!f[i+1]||!f[i-16]||!f[i+16]?p.recessInk:p.recessBlank;});}
const validObject=v=>v&&typeof v==='object'&&!Array.isArray(v);
const HEX=/^#[a-f\d]{6}$/i;
export function validateBadgeEdits(edit){
 if(edit===undefined)return;
 const bad=()=>{throw Error('Invalid Trainer Card badge art.');};
 if(!validObject(edit)||Object.keys(edit).some(k=>!['frames','colours','recesses'].includes(k)))bad();
 for(const kind of ['frames','recesses'])if(edit[kind]!==undefined){
  if(!validObject(edit[kind]))bad();
  for(const [k,p] of Object.entries(edit[kind]))if(!/^[0-7]$/.test(k)||!Array.isArray(p)||p.length!==256||p.some(i=>!Number.isInteger(i)||i<0||i>15))bad();
 }
 if(edit.colours!==undefined){
  if(!validObject(edit.colours))bad();
  for(const [k,c] of Object.entries(edit.colours))if(!/^(?:[1-9]|1[0-5])$/.test(k)||typeof c!=='string'||!HEX.test(c))bad();
 }
}
export const badgeEditCount=e=>Object.keys(e?.frames||{}).length+Object.keys(e?.colours||{}).length+Object.keys(e?.recesses||{}).length;
export const badgeFrame=(art,e,id)=>Array.from(e?.frames?.[id]||art.frames[id]);
export const badgeColours=(art,e)=>art.colours.map((c,i)=>e?.colours?.[i]||c);
export function gbaBadgeColour(hex){
 if(typeof hex!=='string'||!HEX.test(hex))throw Error('Invalid colour.');
 return decodeSpritePalette(encodeSpritePalette(Array(16).fill(hex)))[0];
}
export function installBadgeArt(output,source,edit){
 validateBadgeEdits(edit);if(!badgeEditCount(edit))return [];
 const art=findBadgeArt(source);if(!art)throw Error('This ROM’s badge art was not identified safely.');
 const p=art.profile,min=p?.minimum??MIN_NEW,refs=p?.refs??[GFXREF,PALREF];
 if(Object.keys(edit.recesses||{}).length&&!art.recesses)throw Error('This ROM’s empty badge recess art was not identified safely.');
 for(const ref of refs)if(!equal(output.bytes.subarray(ref,ref+4),source.subarray(ref,ref+4)))throw Error('Another ROM edit changed a badge pointer.');
 const reports=[];
 const replace=(ref,data,name)=>{output.cursor=Math.max(output.cursor,min);const at=output.allocate(data,name);if(at<min)throw Error('No verified badge allocation remains beyond the stock data.');output.int(ref,BASE+at);};
 if(Object.keys(edit.frames||{}).length){
  const sheet=new Uint8Array(2048);
  for(let b=0;b<8;b++){const frame=badgeFrame(art,edit,b);for(let i=0;i<256;i++)sheet[(i>>4)*128+b*16+(i&15)]=frame[i];}
  const raw=encodeSprite4bpp(sheet,128,16);replace(refs[0],p?.raw?raw:compressSpriteLZ(raw),'Native badge pictures');reports.push('Trainer Card badge pictures written.');
 }
 if(Object.keys(edit.colours||{}).length){
  const raw=art.rawPalette.slice(),encoded=encodeSpritePalette(badgeColours(art,edit));
  for(const i of Object.keys(edit.colours).map(Number))raw.set(encoded.subarray(i*2,i*2+2),i*2);
  replace(refs[1],raw,'Badge-only palette');reports.push('Trainer Card badge palette written.');
 }
 if(Object.keys(edit.recesses||{}).length){
  const tiles=new Uint8Array(p.capacity*32);tiles.set(art.recessTiles);const map=art.recessMap.slice();
  // All 32 slot quadrants get exclusive locations, including unchanged slots.
  // Front/background/back/link assets and existing card palettes are preserved.
  for(let b=0;b<8;b++){
   const frame=badgeRecess(art,edit,b),encoded=encodeSprite4bpp(Uint8Array.from(frame),16,16);
   for(let q=0;q<4;q++){const tile=p.free[b*4+q],pos=art.positions[b][q];tiles.set(encoded.subarray(q*32,q*32+32),tile*32);map[pos*2]=tile&255;map[pos*2+1]=tile>>8;}
  }
  replace(refs[2],p.raw?tiles:compressSpriteLZ(tiles),'Badge recess card graphics');replace(refs[3],p.raw?map:compressSpriteLZ(map),'Badge recess front layout');reports.push('Trainer Card empty badge recesses written.');
 }
 return reports;
}
