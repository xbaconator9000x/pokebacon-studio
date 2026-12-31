// Native hidden rewards are not a universal 16-bit item / 8-bit collection.
// Exact H&S/C27 source and native record witnesses establish this packed ABI.
import{sha256}from'./sha256.js';
export const HNS_PACKED='hns-hidden-item-11-13-7-1',UNREVIEWED_HIDDEN='unreviewed-hidden-item',LEGACY_HIDDEN='legacy-hidden-item';
const REVIEWED_SHA256=new Set([
 'cdfb9e1f83f72c05cb47af40fdf5635567b1973bcb759e070ad0971f67a49191', // H&S 2.0.6
 '07f707fc4e8b0f2b7179c5da7eafc63780dc1ef6772dbab61024a81d455ade51', // Yellow C27 clean rebuild
 '8fe3925807525ce28827bdb8d2737f44c67072d29a8e845d957e6e8ee46d5ae1', // C27 heap repair
 'a67786126bb477190b1fe6334f2af04f8bfe04b8a1dfc0dc0b2237ae9e796a74', // C27 Flash warning repair (BPYE)
 '73c6ffde2e7cf043a241234b8a03a26416118ce2bb71af3d477792c14fb39a64', // same candidate, BPEE header only
 '74b8d622f91cc697c44e0456af203090afd6ded9fdda9e5e8969f0c536f99d78', // C27 BPEE stable cave revision, exact packed records verified
 '3e8608721d876e17cb483402ce1b77b900c21ea8db3fd0c3ae4d0f7a39da3550', // exact Hall-fixed build, all 329 native reward records verified
 '80746bd2e94d874f6931cbafcb99316440c72a1c9e09a55daf52d1cef3651790', // exact independent collection and Coin Case repair, all native records verified
 '0c5864506554695c8fac1d5154f193bf1bb3c8fef3093461766ab2050dffd949' // C27 BPEE save-label revision, exact packed records verified
]);
const CANDIDATE_TITLES=new Set(['PIKA YELLOW','POKEMON HNS']),maxItem=900,flagBase=0xea;
const num=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max;
export async function nativeHiddenEncoding(reader){
 const knownFamily=CANDIDATE_TITLES.has(reader.title);
 if(knownFamily&&reader.bytes.length===32*1024*1024&&['BPYE','BPEE'].includes(reader.code)){
  let hash;if(globalThis.crypto?.subtle){const a=await crypto.subtle.digest('SHA-256',reader.bytes);hash=Array.from(new Uint8Array(a),x=>x.toString(16).padStart(2,'0')).join('');}else hash=await sha256(reader.bytes);
  if(REVIEWED_SHA256.has(hash))return HNS_PACKED;
 }
 return knownFamily||reader.mapGroupProfile?.kind==='sparse-ordered'||reader.engine==='rse'&&reader.mixedAttributeLayouts?.size?UNREVIEWED_HIDDEN:LEGACY_HIDDEN;
}
function legacy(word){return{itemId:word&0xffff,hiddenItemId:word>>>16&255,hiddenItemQuantity:word>>>24};}
function packed(word){return{itemId:word&0x7ff,hiddenItemId:word>>>11&0x1fff,hiddenItemQuantity:word>>>24&0x7f,hiddenItemUnderfoot:!!(word>>>31),hiddenItemFlag:flagBase+(word>>>11&0x1fff),hiddenItemOriginalPacked:word>>>0,hiddenItemEncoding:HNS_PACKED};}
export function decodeHiddenReward(word,encoding=LEGACY_HIDDEN){word>>>=0;if(encoding===HNS_PACKED)return packed(word);return{...legacy(word),...(encoding===UNREVIEWED_HIDDEN?{hiddenItemEncoding:UNREVIEWED_HIDDEN,hiddenItemOriginalPacked:word}:{})};}
function sameFields(mark,base,keys){return keys.every(k=>mark[k]===undefined||mark[k]===base[k]);}
const RAW_FIELDS=['itemId','hiddenItemId','hiddenItemQuantity'],PACKED_READ_ONLY=['hiddenItemId','hiddenItemQuantity','hiddenItemUnderfoot','hiddenItemFlag'];
export function migrateHiddenReward(mark,fresh){
 if(fresh.hiddenItemEncoding!==HNS_PACKED||mark.hiddenItemEncoding===HNS_PACKED)return null;
 const raw=legacy(fresh.hiddenItemOriginalPacked);
 if(!sameFields(mark,raw,RAW_FIELDS))return null;
 return Object.fromEntries(['itemId','hiddenItemId','hiddenItemQuantity','hiddenItemUnderfoot','hiddenItemFlag','hiddenItemOriginalPacked','hiddenItemEncoding'].map(k=>[k,fresh[k]]));
}
export function hiddenRewardFields(mark,encoding=LEGACY_HIDDEN){
 if(encoding===HNS_PACKED)return mark.hiddenItemEncoding===HNS_PACKED?[['itemId','Hidden item ID',maxItem]]:[];
 if(encoding===UNREVIEWED_HIDDEN||mark.hiddenItemEncoding&&mark.hiddenItemEncoding!==LEGACY_HIDDEN)return[];
 return[['itemId','Hidden item ID',65535],['hiddenItemId','Hidden item collection ID',255]];
}
export function hiddenRewardHint(mark,encoding=LEGACY_HIDDEN){
 if(encoding===HNS_PACKED&&mark.hiddenItemEncoding===HNS_PACKED)return 'Native flag '+(mark.hiddenItemFlag===undefined?'unknown':'0x'+mark.hiddenItemFlag.toString(16))+'; quantity '+mark.hiddenItemQuantity+'; '+(mark.hiddenItemUnderfoot?'underfoot':'not underfoot')+'. These fields are preserved, not editable in compiled-ROM mode. Use reviewed source tools to allocate new collection flags.';
 if(encoding!==LEGACY_HIDDEN||mark.hiddenItemEncoding)return 'Hidden-item reward format is not reviewed for this binding. Reattach the exact reviewed ROM or reimport the event. Its native bytes are preserved; do not edit these fields.';
 return '';
}
export function writeHiddenReward(record,mark,encoding=LEGACY_HIDDEN){
 const v=new DataView(record.buffer,record.byteOffset,record.byteLength);if(record.length!==12)throw Error('Invalid hidden-item event record');const raw=v.getUint32(8,true),old=packed(raw),mirror=legacy(raw);
 if(encoding===HNS_PACKED&&mark.hiddenItemEncoding===HNS_PACKED){
  if(mark.hiddenItemOriginalPacked!==raw||!sameFields(mark,old,PACKED_READ_ONLY))throw Error('Hidden-item collection, quantity or source bytes changed; reimport or use reviewed source authoring. No native reward was changed.');
  if(mark.itemId===undefined||mark.itemId===old.itemId)return false;
  if(!num(mark.itemId,maxItem)||mark.itemId===0)throw Error('Hidden item ID must be within the reviewed item catalogue (1–900).');
  v.setUint32(8,((raw&~0x7ff)|mark.itemId)>>>0,true);return true;
 }
 // Old saved JSON retains the raw legacy mirror. Moving the pin can still
 // preserve its reward word; never translate an ambiguous prior edit.
 if(encoding!==LEGACY_HIDDEN||mark.hiddenItemEncoding&&mark.hiddenItemEncoding!==LEGACY_HIDDEN){
  const unchanged=mark.hiddenItemEncoding===HNS_PACKED?mark.hiddenItemOriginalPacked===raw&&sameFields(mark,old,['itemId',...PACKED_READ_ONLY]):sameFields(mark,mirror,RAW_FIELDS);
  if(!unchanged)throw Error('This native hidden reward encoding is unverified or its previous raw fields were edited. Reimport the event before editing the reward.');
  return false;
 }
 let changed=false;
 for(const[k,at,max]of[['itemId',8,65535],['hiddenItemId',10,255]]){const n=mark[k];if(n===undefined)continue;if(!num(n,max))throw Error('Invalid native '+k);const prior=at===8?v.getUint16(at,true):v.getUint8(at);if(n!==prior){if(at===8)v.setUint16(at,n,true);else v.setUint8(at,n);changed=true;}}
 return changed;
}
