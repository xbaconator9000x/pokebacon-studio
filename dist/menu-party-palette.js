// Exact stock party background palette only. All other party assets, logic,
// sprite palettes, save layouts, and summary/nature handlers remain untouched.
import {digestBytes} from './playtest-core.js';
import {smolInfo,decompressSmol} from './smol-sprites.js';
import {compressSpriteLZ,decodeSpritePalette,encodeSpritePalette} from './native-sprites.js';

const profiles=Object.freeze({
 '3d0c79f1627022e18765766f6cb5ea067f6b5bf7dca115552189ad65a5c3a8ac':{address:0xe829c8,site:0x11eff4,paletteSha:'6fb2baa9e6984e34f1dcb43f261a4f796b6f1247c942a0d0e03584a51fbe0d2e'},
 '2f978f635b9593f6ca26ec42481c53a6b39f6cddd894ad5c062c1419fac58825':{address:0xe82a48,site:0x11f044,paletteSha:'6fb2baa9e6984e34f1dcb43f261a4f796b6f1247c942a0d0e03584a51fbe0d2e'},
 'a9dec84dfe7f62ab2220bafaef7479da0929d066ece16a6885f6226db19085af':{address:0xd96ab4,site:0x1b0678,paletteSha:'bed860fc9fbe3a3ed47addec666cc3956266553af48c38ca164bbe8e14e3cb83'},
});
const count=176, size=count*2, base=0x08000000;
const u32=(b,a)=>(b[a]|b[a+1]<<8|b[a+2]<<16|b[a+3]<<24)>>>0;
const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
export function validatePartyPalette(edit){
 if(edit===undefined)return;
 if(!Array.isArray(edit)||edit.length!==count||!edit.every(c=>typeof c==='string'&&/^#[a-f0-9]{6}$/i.test(c)))throw Error('Party background must use exactly 11 banks of 16 colours.');
}
export async function inspectPartyPalette(bytes){
 const sha=await digestBytes(bytes),p=profiles[sha];if(!p)return null;
 if(bytes[p.address]!==0x10||smolInfo(bytes,p.address,size).size!==size||u32(bytes,p.site)!==base+p.address)throw Error('Party palette profile does not match the reviewed ROM.');
 const raw=decompressSmol(bytes,p.address,size),refs=[];
 for(let i=0x200;i+4<=bytes.length;i+=4)if(u32(bytes,i)===base+p.address)refs.push(i);
 if(await digestBytes(raw)!==p.paletteSha||!same(refs,[p.site])||raw.some((v,i)=>i%2&&(v&128)))throw Error('Party palette or references do not match the reviewed ROM.');
 const palette=[];for(let i=0;i<size;i+=32)palette.push(...decodeSpritePalette(raw.slice(i,i+32)));
 return {...p,sha,palette};
}
export async function preparePartyPalette(target,donor,palette){
 const [t,d]=await Promise.all([inspectPartyPalette(target),inspectPartyPalette(donor)]);
 if(!t||!d)throw Error('Native party background colour transfer needs an exact reviewed FireRed, LeafGreen or Emerald ROM.');
 const next=palette||d.palette;validatePartyPalette(next);
 return {sourceSha:t.sha,donorSha:d.sha,edit:same(next,t.palette)?null:[...next]};
}
export async function installPartyPalette(output,source,edit){
 if(edit===undefined||edit===null)return [];
 validatePartyPalette(edit);const p=await inspectPartyPalette(source);
 if(!p)throw Error('This ROM has no reviewed party palette profile; no colour changes written.');
 const raw=new Uint8Array(size);for(let i=0;i<11;i++)raw.set(encodeSpritePalette(edit.slice(i*16,(i+1)*16)),i*32);
 const at=output.allocate(compressSpriteLZ(raw,{vram:true}),'Party background colours');
 output.int(p.site,base+at);
 return ['Party background colours'];
}
