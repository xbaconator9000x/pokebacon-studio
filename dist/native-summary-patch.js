// Shared exact recognizer for the two disjoint Summary display options. It
// canonicalizes both verified patches before checking the complete stock CRC;
// unknown edits, partially installed hooks or occupied payloads remain refused.
import {crc32} from './zip.js';
import {IV_EV_PROFILES} from './native-iv-ev-profiles.js';
import {NATURE_PROFILES} from './native-nature-profiles.js';
const bytes=h=>Uint8Array.from(h.match(/../g),x=>parseInt(x,16));
const sameAt=(rom,at,b)=>at>=0&&at+b.length<=rom.length&&b.every((v,i)=>rom[at+i]===v);
const erased=(rom,at,n)=>at>=0&&at+n<=rom.length&&rom.subarray(at,at+n).every(v=>v===255);
const prepare=list=>list.map(p=>({...p,payload:bytes(p.payload),legacy:(p.legacyPayloads||[]).map(bytes),hooks:p.hooks.map(h=>({...h,original:bytes(h.original),patched:bytes(h.patched)}))}));
const profiles=[prepare(IV_EV_PROFILES),prepare(NATURE_PROFILES)];
export function discoverSummaryOptions(rom){
 if(!rom||rom.length<0xbd)return null;
 const game=String.fromCharCode(...rom.subarray(0xac,0xb0))+':'+rom[0xbc];
 const entries=[];
 for(const group of profiles){const p=group.find(v=>v.game===game&&v.size===rom.length);if(!p)return null;
  const pristine=p.hooks.every(h=>sameAt(rom,h.address,h.original))&&erased(rom,p.offset,p.payload.length);
  const hooked=p.hooks.every(h=>sameAt(rom,h.address,h.patched)),current=hooked&&sameAt(rom,p.offset,p.payload),old=hooked&&!current?p.legacy.find(l=>sameAt(rom,p.offset,l)):null,older=!!old;
  const installed=current||older;
  if(!pristine&&!installed)return null;entries.push({p,value:installed?1:0,older,length:older?old.length:p.payload.length});}
 let restored=rom;
 if(entries.some(v=>v.value)){restored=rom.slice();for(const {p,value,length} of entries)if(value){for(const h of p.hooks)restored.set(h.original,h.address);restored.fill(255,p.offset,p.offset+length);}}
 return crc32(restored)===entries[0].p.crc32&&entries.every(e=>e.p.crc32===entries[0].p.crc32)?entries:null;
}
export function summaryWrites(rom,values,id,index){
 if(!Object.hasOwn(values||{},id))return[];
 const hit=discoverSummaryOptions(rom)?.[index];if(!hit)throw Error('Native Summary option: this exact ROM layout is not verified.');
 const v=values[id];if(v!==0&&v!==1)throw Error('Native Summary option requires Off or On.');if(v===hit.value&&!hit.older)return[];
 const {p,length}=hit;return [...p.hooks.map(h=>({address:h.address,bytes:v?h.patched:h.original})),{address:p.offset,bytes:(()=>{const out=new Uint8Array(Math.max(length,p.payload.length)).fill(255);if(v)out.set(p.payload);return out;})()}];
}
