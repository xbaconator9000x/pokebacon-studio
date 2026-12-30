// Shared exact recognizer for the two disjoint Summary display options. It
// canonicalizes both verified patches before checking the complete stock CRC;
// unknown edits, partially installed hooks or occupied payloads remain refused.
import {crc32} from './zip.js';
import {IV_EV_PROFILES} from './native-iv-ev-profiles.js';
import {NATURE_PROFILES} from './native-nature-profiles.js';
const bytes=h=>Uint8Array.from(h.match(/../g),x=>parseInt(x,16));
const sameAt=(rom,at,b)=>at>=0&&at+b.length<=rom.length&&b.every((v,i)=>rom[at+i]===v);
const erased=(rom,at,n)=>at>=0&&at+n<=rom.length&&rom.subarray(at,at+n).every(v=>v===255);
const hooksOf=hs=>hs.map(h=>({...h,original:bytes(h.original),patched:bytes(h.patched)}));
// A profile's own patch is "current"; "legacy" entries are complete earlier patches (their own hooks and payload)
// that this app wrote before, so an older export can be recognised, upgraded in place or switched off.
const prepare=list=>list.map(p=>{const cur={payload:bytes(p.payload),hooks:hooksOf(p.hooks)};return {...p,payload:cur.payload,hooks:cur.hooks,states:[cur,...(p.legacy||[]).map(l=>({payload:bytes(l.payload),hooks:hooksOf(l.hooks)}))]};});
const profiles=[prepare(IV_EV_PROFILES),prepare(NATURE_PROFILES)];
export function discoverSummaryOptions(rom){
 if(!rom||rom.length<0xbd)return null;
 const game=String.fromCharCode(...rom.subarray(0xac,0xb0))+':'+rom[0xbc];
 const entries=[];
 for(const group of profiles){const p=group.find(v=>v.game===game&&v.size===rom.length);if(!p){entries.push({p:null,state:null,value:0,older:false,length:0});continue;}
  const pristine=p.hooks.every(h=>sameAt(rom,h.address,h.original))&&erased(rom,p.offset,p.payload.length);
  const state=p.states.find(st=>st.hooks.every(h=>sameAt(rom,h.address,h.patched))&&sameAt(rom,p.offset,st.payload))||null;
  if(!pristine&&!state)return null;entries.push({p,state,value:state?1:0,older:!!state&&state!==p.states[0],length:state?state.payload.length:p.payload.length});}
 if(!entries.some(e=>e.p))return null;
 let restored=rom;
 if(entries.some(v=>v.value)){restored=rom.slice();for(const {p,state} of entries)if(p&&state){for(const h of state.hooks)restored.set(h.original,h.address);restored.fill(255,p.offset,p.offset+state.payload.length);}}
 const known=entries.filter(e=>e.p);return crc32(restored)===known[0].p.crc32&&known.every(e=>e.p.crc32===known[0].p.crc32)?entries:null;
}
export function summaryWrites(rom,values,id,index){
 if(!Object.hasOwn(values||{},id))return[];
 const hit=discoverSummaryOptions(rom)?.[index];if(!hit?.p)throw Error('Native Summary option: this exact ROM layout is not verified.');
 const v=values[id];if(v!==0&&v!==1)throw Error('Native Summary option requires Off or On.');if(v===hit.value&&!hit.older)return[];
 const {p,state,length}=hit;
 // earlier hooks go back to stock first, so an upgrade never leaves an old hook pointing at the new payload
 const writes=state?state.hooks.map(h=>({address:h.address,bytes:h.original})):[];
 if(v)for(const h of p.hooks)writes.push({address:h.address,bytes:h.patched});
 const out=new Uint8Array(Math.max(length,p.payload.length)).fill(255);if(v)out.set(p.payload);
 writes.push({address:p.offset,bytes:out});return writes;
}
