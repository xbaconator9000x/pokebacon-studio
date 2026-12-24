// Exact stock Emerald palette profiles. No summary code hooks, font logic,
// Pokémon data, navigation, or dex order changes. Other revisions are drafts.
import {digestBytes} from './playtest-core.js';
import {smolInfo,decompressSmol} from './smol-sprites.js';
import {compressSpriteLZ,decodeSpritePalette,encodeSpritePalette} from './native-sprites.js';
const base=0x08000000;
const profiles=Object.freeze({
 'a9dec84dfe7f62ab2220bafaef7479da0929d066ece16a6885f6226db19085af':{
  summary:{address:0xd9853c,size:256,compressed:true,sites:[[0x1bffe0,0]],sha:'51764e38e2c334138b5c77ebe33c263990b483c1abeef6e6ff6490c59d663701',label:'Summary background colours'},
  bag:{label:'Bag background colours (male/female)',size:128,parts:[{address:0xd9a588,size:64,compressed:true,sites:[[0x1ab170,0]],sha:'0f9f3caaf12293a636658053662502649de2ba9999c608bbbe5665a9f96d973d',label:'Bag male colours'},{address:0xd9a5d4,size:64,compressed:true,sites:[[0x1ab160,0]],sha:'6efaf33391d396e8e165295cd198c1d4f9882f66e799315cb2fb3fbc1b5ef4fc',label:'Bag female colours'}]},
  dex:{address:0xdc16f4,size:192,compressed:false,sites:[[0x55d27c,0],[0xbc86c,2],[0xc0110,2],[0xc0128,98]],sha:'6eb19dc5b9a0de5ba66fa1164f1339bffef0fd7ead32c272472708c18eca690c',label:'Hoenn Pokédex background colours'},
 }
});
export const nativeScreenPaletteSize=Object.freeze({summary:128,dex:96,bag:64});
const u32=(b,a)=>(b[a]|b[a+1]<<8|b[a+2]<<16|b[a+3]<<24)>>>0;
const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
export function validateScreenPalette(family,edit){
 if(edit===undefined||edit===null)return;
 if(!nativeScreenPaletteSize[family]||!Array.isArray(edit)||edit.length!==nativeScreenPaletteSize[family]||!edit.every(c=>typeof c==='string'&&/^#[a-f0-9]{6}$/i.test(c)))throw Error('Invalid reviewed screen palette.');
}
export async function inspectScreenPalettes(bytes){
 const sha=await digestBytes(bytes),review=profiles[sha];if(!review)return {};
 const out={};
 for(const [family,p] of Object.entries(review)){
  const palette=[],parts=[];
  for(const part of p.parts||[p]){
   if(part.sites.some(([site,offset])=>u32(bytes,site)!==base+part.address+offset))throw Error('Native screen palette references differ.');
   if(part.compressed&&(bytes[part.address]!==0x10||smolInfo(bytes,part.address,part.size).size!==part.size))throw Error('Native screen palette compression differs.');
   const raw=part.compressed?decompressSmol(bytes,part.address,part.size):bytes.slice(part.address,part.address+part.size);
   if(await digestBytes(raw)!==part.sha||raw.some((v,i)=>i%2&&(v&128)))throw Error('Native screen palette digest differs.');
   for(let i=0;i<part.size;i+=32)palette.push(...decodeSpritePalette(raw.slice(i,i+32)));
   parts.push({...part,raw});
  }
  out[family]={...p,parts,palette,sourceSha:sha};
 }
 return out;
}
export async function prepareScreenPalette(family,target,donor,palette){
 const [t,d]=await Promise.all([inspectScreenPalettes(target),inspectScreenPalettes(donor)]);
 if(!t[family]||!d[family])throw Error('This native screen palette is reviewed only for the matching stock Emerald revision.');
 const next=palette||d[family].palette;validateScreenPalette(family,next);
 return {sourceSha:t[family].sourceSha,donorSha:d[family].sourceSha,edit:same(next,t[family].palette)?null:[...next]};
}
export async function installScreenPalette(output,source,family,edit){
 if(edit===undefined||edit===null)return [];
 validateScreenPalette(family,edit);const p=(await inspectScreenPalettes(source))[family];
 if(!p)throw Error('This ROM has no reviewed native screen palette.');
 const raw=new Uint8Array(p.size);for(let i=0;i<edit.length/16;i++)raw.set(encodeSpritePalette(edit.slice(i*16,(i+1)*16)),i*32);
 const reports=[];let position=0;
 for(const part of p.parts){
  const segment=raw.subarray(position,position+part.size);position+=part.size;
  if(same(segment,part.raw))continue;
  if(part.compressed){const address=output.allocate(compressSpriteLZ(segment,{vram:true}),part.label);for(const [site,offset] of part.sites)output.int(site,base+address+offset);}
  // The raw dex palette has interior-pointer users. Keep those references by
  // writing only the exact reviewed 192-byte data span.
  else output.write(part.address,segment);
  reports.push(part.label);
 }
 return reports;
}
