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
