export const HNS206_ANIMATION_SOURCE='cdfb9e1f83f72c05cb47af40fdf5635567b1973bcb759e070ad0971f67a49191';
import {sha256} from './sha256.js';

// Exact retail Johto General. The callback writes the flower, shore and
// waterfall graphics into fixed BG VRAM slots; keep the entire high range
// reserved, including gaps, rather than infer free space from the map image.
const JOHTO_GENERAL_INIT=0x082239b5;
export async function verifiedHns206Tiles(reader,sourceId){
 if(reader.engine!=='rse'||sourceId!==HNS206_ANIMATION_SOURCE)return false;
 const raw=globalThis.crypto?.subtle?Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',reader.bytes)),n=>n.toString(16).padStart(2,'0')).join(''):await sha256(reader.bytes);
 return raw===HNS206_ANIMATION_SOURCE;
}
export function protectedHns206TileSlots(reader,native,verified){
 if(!verified||!native?.layout||reader.u32(native.layout.primary+20)!==JOHTO_GENERAL_INIT||reader.u32(native.layout.secondary+20)!==0)return null;
 return new Set(Array.from({length:96},(_,i)=>416+i));
}

// Exactly the three active writes in the retail Johto General callback.
// The waterfall occupies an interior window of the original 48-tile sheet.
export const HNS_FLOWERS=Object.freeze({previewPalette:0,id:'flowers',name:'Flowers',tile:508,tiles:4,ticks:16,count:5,table:0xf63ba4,length:128,offset:0,storage:128,destinationAt:0x2231f4});
export const HNS_SHORE=Object.freeze({previewPalette:4,id:'shore',name:'Shore water and edges',tile:416,tiles:18,ticks:8,count:8,table:0xf63b84,length:576,offset:0,storage:576,destinationAt:0x2231f0});
export const HNS_WATERFALL=Object.freeze({previewPalette:6,id:'waterfall',name:'Waterfalls',tile:450,tiles:12,ticks:16,count:8,table:0xf63bb8,length:384,offset:34*32,storage:48*32,destinationAt:0x2231ec});
export const HNS_JOHTO_LOOPS=Object.freeze([HNS_FLOWERS,HNS_SHORE,HNS_WATERFALL]);
export function hns206JohtoLoops(reader,native,verified){
 if(!protectedHns206TileSlots(reader,native,verified))return null;
 if(reader.u32(0x2239cc)!==0x08223119||reader.u32(0x2231e4)!==0x08f63b3c)return null;
 const output=[];
 for(const spec of HNS_JOHTO_LOOPS){
  if(reader.u32(spec.destinationAt)!==0x06000000+spec.tile*32)return null;
  const sources=[];
  for(let i=0;i<spec.count;i++){
   const at=reader.ptr(spec.table+i*4);
   if(!reader.valid(at,spec.storage))return null;
   sources.push(at);
  }
  output.push({...spec,sources,frames:sources.map(at=>Array.from(reader.bytes.slice(at+spec.offset,at+spec.offset+spec.length)))});
 }
 return output;
}
export function hns206FlowerFrames(reader,native,verified){
 return hns206JohtoLoops(reader,native,verified)?.[0].frames??null;
}

// Original English Emerald, General primary callbacks (not Expansion).
// The native queue writes these five distinct windows of BG VRAM every 16 ticks.
// The secondary animation, timing, palettes and callbacks are never changed.
export const STOCK_EMERALD_ANIMATION_SOURCE='a9dec84dfe7f62ab2220bafaef7479da0929d066ece16a6885f6226db19085af';
export const EMERALD_GENERAL_LOOPS=Object.freeze([
 {id:'flowers',name:'Flowers',tile:508,tiles:4,ticks:16,count:4,table:0x510764,tableAt:0xa0bec,destinationAt:0xa0bf0,previewPalette:0,length:128,offset:0,storage:128},
 {id:'water',name:'Water',tile:432,tiles:30,ticks:16,count:8,table:0x512574,tableAt:0xa0c14,destinationAt:0xa0c18,previewPalette:0,length:960,offset:0,storage:960},
 {id:'sandEdge',name:'Sand and water edge',tile:464,tiles:10,ticks:16,count:8,table:0x512e54,tableAt:0xa0c3c,destinationAt:0xa0c40,previewPalette:0,length:320,offset:0,storage:320},
 {id:'waterfall',name:'Waterfalls',tile:496,tiles:6,ticks:16,count:4,table:0x513174,tableAt:0xa0c64,destinationAt:0xa0c68,previewPalette:0,length:192,offset:0,storage:192},
 {id:'landEdge',name:'Land and water edge',tile:480,tiles:10,ticks:16,count:4,table:0x513684,tableAt:0xa12cc,destinationAt:0xa12d0,previewPalette:0,length:320,offset:0,storage:320}
].map(Object.freeze));
export async function verifiedEmeraldStockTiles(reader,sourceId){
 if(reader.engine!=='rse'||sourceId!==STOCK_EMERALD_ANIMATION_SOURCE)return false;
 const raw=globalThis.crypto?.subtle?Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',reader.bytes)),n=>n.toString(16).padStart(2,'0')).join(''):await sha256(reader.bytes);
 return raw===STOCK_EMERALD_ANIMATION_SOURCE;
}
export function emeraldStockGeneralLoops(reader,native,verified){
 if(!verified||!native?.layout||reader.u32(native.layout.primary+20)!==0x080a0b21||reader.u32(0xa0b44)!==0x080a0b71)return null;
 const output=[];
 for(const spec of EMERALD_GENERAL_LOOPS){
  if(reader.u32(spec.tableAt)!==0x08000000+spec.table||reader.u32(spec.destinationAt)!==0x06000000+spec.tile*32)return null;
  const sources=[];
  for(let i=0;i<spec.count;i++){const at=reader.ptr(spec.table+i*4);if(!reader.valid(at,spec.storage))return null;sources.push(at);}
  output.push({...spec,sources,frames:sources.map(at=>Array.from(reader.bytes.slice(at,at+spec.length)))});
 }
 return output;
}
