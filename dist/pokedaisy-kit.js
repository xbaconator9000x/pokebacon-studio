import {sha256} from './sha256.js';
import {crc32,makeZip} from './zip.js';

// Stock identities already reviewed by PokéBacon's native nature/IV-EV
// profiles. Base keys: PokéDaisy 1.7.2 NativeConfigsGen.kt kitBaseConfig.
// FRLG/Emerald layouts use their five authenticated header pointers. Ruby/
// Sapphire have no such header pointers; fixed code literal owners from the
// exact reviewed originals are checked instead, never discovered from final bytes.
const stock=Object.freeze([
 {sha256:'3d0c79f1627022e18765766f6cb5ea067f6b5bf7dca115552189ad65a5c3a8ac',code:'BPRE',revision:0,crc:3716707868,label:'FireRed US 1.0',engine:'firered',base:'firered_rev0_retail',dexBase:'POKEDEX_FIRERED_REV0',evolutions:0x08259754,tables:{species:0x245ee0,moves:0x247094,baseStats:0x254784,items:0x3db028,battleMoves:0x250c04,itemCount:375},pc:0x03005010},
 {sha256:'a9dec84dfe7f62ab2220bafaef7479da0929d066ece16a6885f6226db19085af',code:'BPEE',revision:0,crc:521931003,label:'Emerald US 1.0',engine:'emerald',base:'emerald_retail',dexBase:'POKEDEX_EMERALD',evolutions:0x0832531c,tables:{species:0x3185c8,moves:0x31977c,baseStats:0x3203cc,items:0x5839a0,battleMoves:0x31c898,itemCount:377},pc:0x03005d94},
 {sha256:'2f978f635b9593f6ca26ec42481c53a6b39f6cddd894ad5c062c1419fac58825',code:'BPGE',revision:1,crc:3674205420,label:'LeafGreen US 1.1',engine:'firered',base:'leafgreen_rev1_retail',dexBase:'POKEDEX_LEAFGREEN_REV1',evolutions:0x082597a4,tables:{species:0x245f2c,moves:0x2470e0,baseStats:0x2547d0,items:0x3daed4,battleMoves:0x250c50,itemCount:375},pc:0x03005010,itemSlotsRequireId:true},
 {sha256:'0d80909998a901c7edef5942068585bc855a85aec7e083aa6aeff84a5b2f8ec0',code:'AXVE',revision:1,crc:1633949046,label:'Ruby US 1.1',engine:'emerald',base:'ruby',dexBase:'POKEDEX_RUBY',evolutions:0x08203b80,tables:{species:0x1f7184,moves:0x1f8338,baseStats:0x1fec30,items:0x3c5580,battleMoves:0x1fb144,itemCount:349},ownerSites:{species:[0xfa58,0xfb14],moves:[0x2e18c,0x4a40c],baseStats:[0x10b64,0x112bc],items:[0xa9910,0xa9b44],battleMoves:[0xca54,0x10cf4]},itemSlotsRequireId:true},
 {sha256:'02ca41513580a8b780989dee428df747b52a0b1a55bec617886b4059eb1152fb',code:'AXPE',revision:2,crc:2630107406,label:'Sapphire US 1.2',engine:'emerald',base:'sapphire',dexBase:'POKEDEX_SAPPHIRE',evolutions:0x08203b10,tables:{species:0x1f7114,moves:0x1f82c8,baseStats:0x1febc0,items:0x3c55dc,battleMoves:0x1fb0d4,itemCount:349},ownerSites:{species:[0xfa58,0xfb14],moves:[0x2e18c,0x4a40c],baseStats:[0x10b64,0x112bc],items:[0xa9910,0xa9b44],battleMoves:[0xca54,0x10cf4]},itemSlotsRequireId:true},
].map(p=>Object.freeze({...p,...(p.tables?{tables:Object.freeze(p.tables)}:{}),...(p.ownerSites?{ownerSites:Object.freeze(Object.fromEntries(Object.entries(p.ownerSites).map(([k,v])=>[k,Object.freeze(v)])))}:{})})));
export const POKEDAISY_KIT_PROFILES=stock;
// Independently reviewed user-owned Ghost Grey 1.0.5 original. Exact native
// tables and metadata from the prior v5 game kit; no guide text or assets.
export const POKEDAISY_HACK_PROFILES=Object.freeze([Object.freeze({
 sha256:'2acb9cfc6e31400a6fe254cb2f0f061e9e997849a647c39a77cd0e897b2e965c',size:0x2000000,code:'BPRE',revision:0,crc:0x919bf820,
 label:'Ghost Grey 1.0.5',engine:'firered',base:'firered_rev0',dexBase:'POKEDEX_FIRERED_REV0',evolutions:0x08259754,
 tables:Object.freeze({species:0x245ee0,moves:0x901800,baseStats:0x254784,items:0x3db028,battleMoves:0x900000,itemCount:375,moveCount:487}),
 pc:0x03005010,itemSlotsRequireId:true,extraType:23,ghostGrey:true
}),Object.freeze({
 sha256:'cdfb9e1f83f72c05cb47af40fdf5635567b1973bcb759e070ad0971f67a49191',size:0x2000000,code:'BPEE',revision:0,crc:0x01713508,
 label:'Heart & Soul 2.0.6',engine:'emerald',base:'heart_and_soul',kind:'HEART_AND_SOUL',hns:true,
 tables:Object.freeze({species:0x7e6544,speciesCount:1573,speciesStride:268,moves:0x7b5c68,moveCount:901,moveStride:68,items:0x78efc0,abilities:0xd35734})
}),Object.freeze({
 sha256:'679d112cdfe699c2793d82c7e7999ac9dfca9e222ad5a85d4f8f1e457cd0283f',size:0x2000000,code:'BPRE',revision:0,crc:0xfba55dd8,
 label:'Radical Red 4.1',engine:'firered',base:'radical_red_v4_1',kind:'RADICAL_RED',rr:true,
 tables:Object.freeze({species:0x14042cc,speciesCount:1376,baseStats:0x17b98ec,moves:0x10eeedc,moveCount:1004,battleMoves:0x11521d0,items:0x13c0000,itemCount:750,evolutions:0x17cd9b0})
})]);
const SIZE=0x1000000, BASE=0x08000000, SPECIES=412, MOVES=355, MAX_ROM=0x2000000;
const enc=new TextEncoder(),hex=(n,w=8)=>n.toString(16).padStart(w,'0'),ascii=b=>String.fromCharCode(...b);
const fail=message=>{throw Error(message);};
function bytes(value){
 if(!(value instanceof Uint8Array))fail('Choose a GBA ROM file.');
 if(value.length<0x200||value.length>MAX_ROM)fail('Only standard GBA ROMs up to 32 MB are accepted.');
 return value;
}
const rot=(n,s)=>(n<<s)|(n>>>(32-s));
export function sha1Fallback(input){
 if(!(input instanceof Uint8Array)||input.length>MAX_ROM)fail('SHA-1 input exceeds the supported size.');
 const padded=(Math.floor((input.length+8)/64)+1)*64,b=new Uint8Array(padded);b.set(input);b[input.length]=0x80;
 const dv=new DataView(b.buffer);dv.setUint32(padded-4,input.length*8,false);
 const w=new Uint32Array(80),h=new Uint32Array([0x67452301,0xefcdab89,0x98badcfe,0x10325476,0xc3d2e1f0]);
 for(let off=0;off<padded;off+=64){
  for(let i=0;i<16;i++)w[i]=dv.getUint32(off+i*4,false);
  for(let i=16;i<80;i++)w[i]=rot(w[i-3]^w[i-8]^w[i-14]^w[i-16],1);
  let [a,c,d,e,f]=h;
  for(let i=0;i<80;i++){
   const r=i<20?((c&d)|(~c&e)):i<40?(c^d^e):i<60?((c&d)|(c&e)|(d&e)):(c^d^e);
   const k=i<20?0x5a827999:i<40?0x6ed9eba1:i<60?0x8f1bbcdc:0xca62c1d6;
   const t=(rot(a,5)+r+f+k+w[i])>>>0;f=e;e=d;d=rot(c,30);c=a;a=t;
  }
  h[0]=(h[0]+a)>>>0;h[1]=(h[1]+c)>>>0;h[2]=(h[2]+d)>>>0;h[3]=(h[3]+e)>>>0;h[4]=(h[4]+f)>>>0;
 }
 return [...h].map(n=>hex(n)).join('');
}
async function sha1(b){
 if(globalThis.crypto?.subtle)try{return [...new Uint8Array(await crypto.subtle.digest('SHA-1',b))].map(n=>hex(n,2)).join('');}catch{}
 return sha1Fallback(b);
}
// Game hashes exclude the six mutable runtime-header bytes. The raw hash
// always names the actual file. Never modify even a single byte of that file.
export async function pokedaisyROMFacts(input){
 const b=bytes(input).slice(),code=ascii(b.subarray(0xac,0xb0));
 if(!/^[A-Z0-9]{4}$/.test(code))fail('Invalid GBA game code.');
 const raw=await sha1(b),crc=hex(crc32(b)),fingerprint=await sha256(b),revision=b[0xbc];
 const masked=b.subarray(0xc4,0xca).some(v=>v!==0);
 if(masked)b.fill(0,0xc4,0xca);
 return {sha1:raw,gameSha1:masked?await sha1(b):raw,sha256:fingerprint,crc32:crc,size:b.length,code,revision};
}
function profileFor(facts){
 return [...stock,...POKEDAISY_HACK_PROFILES].find(p=>p.sha256===facts.sha256&&p.code===facts.code&&p.revision===facts.revision&&hex(p.crc)===facts.crc32&&facts.size===(p.size??SIZE))||null;
}
const ptr=(b,i)=>new DataView(b.buffer,b.byteOffset,b.byteLength).getUint32(i,true)-BASE;
const glyph=n=>n===0||(n>=161&&n<=170)||(n>=187&&n<=238)||[171,172,173,174,180,181,182,186,240].includes(n);
function checkName(row){
 const end=row.indexOf(255);
 if(end<1||!row.subarray(0,end).some(n=>n!==0)||!row.subarray(0,end).every(glyph)||!row.subarray(end+1).every(n=>n===0||n===255))fail('A changed native name is empty, unterminated or uses an unsupported glyph/padding.');
}
function changed(a,b,begin,end){for(let i=begin;i<end;i++)if(a[i]!==b[i])return true;return false;}
// Expansion profile, not a vanilla table. These 268-byte species records
// carry inline names, and 68-byte move records use a packed type/power word.
// Confirm the exact original owner pointers and preserve every other byte.
function checkHnsChanges(original,final,p){
 if(final.length!==original.length)fail('This game kit cannot prove resized or relocated ROM data yet.');
 const t=p.tables;
 for(const [at,value] of [[0x1bc,t.species],[0x1cc,t.moves],[0x1c8,t.items],[0x214,t.abilities]])
  if(ptr(original,at)!==value||ptr(final,at)!==value)fail('An expansion data table owner changed. This kit only accepts the reviewed fixed layout.');
 const validType=n=>n>=1&&n<=19&&n!==10;
 const counts={nameRows:0,speciesRows:0,moveRows:0,itemRows:0,evolutionRows:0,changedBytes:0};
 const ranges=[],row=(a,z,key,checking)=>{
  if(a<0x200||z>original.length)fail('A reviewed expansion record is outside the ROM.');
  ranges.push([a,z]);if(changed(original,final,a,z)){checking(final.subarray(a,z),original.subarray(a,z));counts[key]++;}
 };
 for(let i=1;i<t.speciesCount;i++){
  const a=t.species+i*t.speciesStride;if(!original[a])continue;
  row(a,a+8,'speciesRows',v=>{if(v.subarray(0,6).some(n=>!n)||!validType(v[6])||!validType(v[7]))fail('Invalid Heart & Soul base stats or native type.');});
  row(a+44,a+57,'nameRows',checkName);
 }
 for(let i=1;i<t.moveCount;i++){
  const a=t.moves+i*t.moveStride, name=ptr(original,a);if(name<0x200||name>=original.length)continue;
  row(a+10,a+12,'moveRows',(v,b)=>{const word=v[0]|v[1]<<8, prior=b[0]|b[1]<<8;
   if(!validType(word&31)||(word>>>7)>255||((word^prior)&0x60))fail('Only Heart & Soul packed move type and power are reviewed; preserve category bits.');});
 }
 ranges.sort((a,b)=>a[0]-b[0]);let pos=0;
 for(const [a,z] of ranges){
  if(a<pos)fail('Overlapping expansion data ranges.');
  for(let i=pos;i<a;i++)if(original[i]!==final[i])fail('Unverified edit at ROM offset 0x'+hex(i,6)+'. Heart & Soul supports existing species names/stats/types and move power/type only.');
  for(let i=a;i<z;i++)if(original[i]!==final[i])counts.changedBytes++;pos=z;
 }
 for(let i=pos;i<original.length;i++)if(original[i]!==final[i])fail('Unverified edit at ROM offset 0x'+hex(i,6)+'. Heart & Soul supports existing species names/stats/types and move power/type only.');
 return counts;
}
// This is a read-only native evolution witness, not a vanilla probe or a
// serializer of new expansion conditions. The diff guard keeps it unchanged;
// the companion inherits its exact built-in H&S Pokédex reader.
function hnsEvolutionWitness(b,p){
 const t=p.tables,v=new DataView(b.buffer,b.byteOffset,b.byteLength);let edgeCount=0,sourceCount=0;
 for(let id=1;id<t.speciesCount;id++){
  const a=t.species+id*t.speciesStride;if(!b[a])continue;const raw=v.getUint32(a+0xa4,true);if(!raw)continue;
  const offset=raw-BASE;if(offset<0x200||offset+12>b.length||offset%4)fail('Heart & Soul evolution owner is invalid.');
  let seen=0,stopped=false;
  for(let j=0;j<256;j++){
   const at=offset+j*12;if(at+12>b.length)fail('Heart & Soul evolution list exceeds the ROM.');const method=v.getUint16(at,true);
   if(method===65535){stopped=true;break;}const target=v.getUint16(at+4,true),condition=v.getUint32(at+8,true);
   if(method<1||method>8||target<1||target>=t.speciesCount||!b[t.species+target*t.speciesStride]||(condition&&(condition<BASE||condition>=BASE+b.length)))fail('Heart & Soul evolution record is unverified.');
   seen++;edgeCount++;
  }
  if(!stopped)fail('Heart & Soul evolution list is not terminated.');if(seen)sourceCount++;
 }
 return {scheme:'HNS_INHERITED',edgeCount,sourceCount};
}
// CFRU/Radical Red is not a vanilla table. Long move names have their
// own live code references; the evolution table has 16 eight-byte rows per
// species. Keep the original native ABI, including all short move names,
// evolution conditions and guide/map data. Native Pokémon text is retained.
function checkRrChanges(original,final,p){
 if(final.length!==original.length)fail('This game kit cannot prove resized or relocated ROM data yet.');
 const t=p.tables,v=new DataView(original.buffer,original.byteOffset,original.byteLength);
 for(const [at,value] of [[0x144,t.species],[0x1bc,t.baseStats],[0x1c8,t.items],[0x1cc,t.battleMoves],[0xbfaa4,t.moves],[0x125be4,t.moves],[0x42f6c,t.evolutions]])
  if(ptr(original,at)!==value||ptr(final,at)!==value)fail('A Radical Red data table owner changed. This kit only accepts the reviewed fixed layout.');
 const validType=n=>n<=17||n===23;
 const counts={nameRows:0,speciesRows:0,moveRows:0,itemRows:0,evolutionRows:0,changedBytes:0},ranges=[];
 const row=(a,z,key,check)=>{
  if(a<0x200||z>original.length)fail('A reviewed Radical Red record is outside the ROM.');
  ranges.push([a,z]);if(changed(original,final,a,z)){check(final.subarray(a,z));counts[key]++;}
 };
 for(let i=1;i<t.speciesCount;i++){
  const a=t.baseStats+i*28,n=t.species+i*11;
  if(original[n]===0xac||original[n]===255||!original.subarray(a,a+6).every(Boolean))continue;
  row(a,a+8,'speciesRows',v=>{if(v.subarray(0,6).some(n=>!n)||!validType(v[6])||!validType(v[7]))fail('Invalid Radical Red base stats or type.');});
 }
 // Use only existing actual long-name records, never grant new move ids
 // or rewrite names that the game may also store in a short-name table.
 for(let i=1;i<t.moveCount;i++){
  const n=t.moves+i*17,m=t.battleMoves+i*12,name=original.subarray(n,n+17);
  // Gen3 text: Placeholder and Z-Move are omitted by the native generator.
  if(name[0]===0xac||name[0]===255||!name.includes(255)||
     [0xca,0xe0,0xd5,0xd7,0xd9,0xdc,0xe3,0xe0,0xd8,0xd9,0xe6].every((v,j)=>name[j]===v)||
     [0xd4,0xae,0xc7,0xe3,0xea,0xd9].every((v,j)=>name[j]===v))continue;
  row(m+1,m+3,'moveRows',v=>{if(!validType(v[1]))fail('Invalid Radical Red move type.');});
 }
 for(let i=1;i<t.itemCount;i++){
  const a=t.items+i*44;if(v.getUint16(a+14,true)!==i||original[a]===0xac||original[a]===255)continue;
  row(a+16,a+18,'itemRows',()=>{});
 }
 ranges.sort((a,b)=>a[0]-b[0]);let pos=0;
 const reject=i=>fail('Unverified edit at ROM offset 0x'+hex(i,6)+'. Radical Red supports existing stats/types, move power/type and item prices only.');
 for(const [a,z] of ranges){
  if(a<pos)fail('Overlapping Radical Red data ranges.');
  for(let i=pos;i<a;i++)if(original[i]!==final[i])reject(i);
  for(let i=a;i<z;i++)if(original[i]!==final[i])counts.changedBytes++;pos=z;
 }
 for(let i=pos;i<original.length;i++)if(original[i]!==final[i])reject(i);
 return counts;
}
function rrEvolutionWitness(b,p){
 const t=p.tables,v=new DataView(b.buffer,b.byteOffset,b.byteLength);let edgeCount=0,sourceCount=0;
 if(t.evolutions+t.speciesCount*16*8>b.length)fail('Radical Red evolution table exceeds ROM.');
 for(let id=1;id<t.speciesCount;id++){
  let seen=0;
  for(let i=0;i<16;i++){
   const a=t.evolutions+(id*16+i)*8,m=v.getUint16(a,true),target=v.getUint16(a+4,true);
   if(!m||m>=0xf0||!target||target===id||target>=t.speciesCount)continue;
   if(m>31||m===29)fail('Unverified Radical Red evolution method.');
   seen++;edgeCount++;
  }
  if(seen)sourceCount++;
 }
 const probe=t.evolutions+16*8;
 if(v.getUint16(probe,true)!==4||v.getUint16(probe+2,true)!==16||v.getUint16(probe+4,true)!==2)fail('Radical Red inherited evolution probe does not match.');
 return {scheme:'RR_INHERITED',edgeCount,sourceCount};
}
function checkAllowedChanges(original,final,p){
 if(p.hns)return checkHnsChanges(original,final,p);
 if(p.rr)return checkRrChanges(original,final,p);
 if(final.length!==original.length)fail('This game kit cannot prove resized or relocated ROM data yet.');
 if(!p.tables){
  if(changed(original,final,0,original.length))fail('Edited '+p.label+' layouts are not verified yet. Use the unmodified ROM or wait for its reviewed adapter.');
  return {nameRows:0,speciesRows:0,moveRows:0,itemRows:0,evolutionRows:0,changedBytes:0};
 }
 const t=p.tables;
 const ownerSites=p.ownerSites??{species:[324],moves:[328],baseStats:[444],items:[456],battleMoves:[460]};
 for(const [key,sites] of Object.entries(ownerSites))for(const at of sites){
  if(ptr(original,at)!==t[key]||ptr(final,at)!==t[key])fail('A data table moved or its owner changed. This kit only accepts the reviewed fixed layout.');
 }
 const validType=n=>n<=17||n===p.extraType;
 const ranges=[],counts={nameRows:0,speciesRows:0,moveRows:0,itemRows:0,evolutionRows:0,changedBytes:0};
 const row=(start,end,kind,check)=>{
  if(start<0x200||end>original.length)fail('A reviewed table is outside the ROM.');
  ranges.push([start,end]);if(changed(original,final,start,end)){check(final.subarray(start,end));counts[kind]++;}
 };
 for(let i=1;i<SPECIES;i++){
  const n=t.species+i*11,s=t.baseStats+i*28;
  row(n,n+11,'nameRows',checkName);
  row(s,s+8,'speciesRows',v=>{if(v.subarray(0,6).some(n=>n===0)||!validType(v[6])||!validType(v[7]))fail('Invalid base stats or type in the fixed native species table.');});
  const evo=p.evolutions-BASE+i*5*8;row(evo,evo+5*8,'evolutionRows',()=>{});
 }
 for(let i=1;i<(t.moveCount??MOVES);i++){
  const n=t.moves+i*13,m=t.battleMoves+i*12;
  row(n,n+13,'nameRows',checkName);
  row(m+1,m+6,'moveRows',v=>{if(!validType(v[1])||v[2]>100||v[3]<1||v[3]>64||v[4]>100)fail('Invalid move type, accuracy, PP or chance in the fixed native move table.');});
 }
 for(let i=1;i<t.itemCount;i++){
  const a=t.items+i*44;
  if(p.itemSlotsRequireId&&new DataView(original.buffer,original.byteOffset,original.byteLength).getUint16(a+14,true)!==i)continue;
  row(a,a+14,'nameRows',checkName);
  row(a+16,a+18,'itemRows',()=>{});
 }
 ranges.sort((a,b)=>a[0]-b[0]);let pos=0;
 for(const [start,end] of ranges){
  if(start<pos)fail('Overlapping fixed data ranges.');
  for(let i=pos;i<start;i++)if(original[i]!==final[i])fail('Unverified edit at ROM offset 0x'+hex(i,6)+'. Code, maps, expanded or relocated data require a reviewed adapter.');
  for(let i=start;i<end;i++)if(original[i]!==final[i])counts.changedBytes++;
  pos=end;
 }
 for(let i=pos;i<original.length;i++)if(original[i]!==final[i])fail('Unverified edit at ROM offset 0x'+hex(i,6)+'. Code, maps, expanded or relocated data require a reviewed adapter.');
 return counts;
}
// Exact known-table evolution validation. The helper does not discover tables or
// grant an unknown ROM a supported profile. A caller must know the native layout.
// PokéDaisy's table-shaped reader requires the FIRST decoded link for species 1
// to be species 2 with an explicit Level requirement. Default 16 silently drops
// every evolution if a reviewed hack has changed that level.
export function derivePokedaisyEvolutionLayout(input,{scheme='VANILLA',table,perMon=5,record=8,speciesCount=SPECIES,itemCount,probeLevel}={}){
 const b=bytes(input),off=table-BASE;
 if(scheme!=='VANILLA'||!Number.isInteger(table)||off<0x200||off%2||
    !Number.isInteger(perMon)||perMon<1||perMon>32||![6,8].includes(record)||
    !Number.isInteger(speciesCount)||speciesCount<3||speciesCount>4096||
    off+speciesCount*perMon*record>b.length||
    (itemCount!==undefined&&(!Number.isInteger(itemCount)||itemCount<2||itemCount>65536)))
  fail('Evolution table is outside the reviewed VANILLA layout; this kit cannot prove Pokédex evolution data.');
 const view=new DataView(b.buffer,b.byteOffset,b.byteLength),levels=new Set([4,8,9,10,11,12,13,14]);
 let edgeCount=0,sourceCount=0,first=null;
 for(let species=0;species<speciesCount;species++){
  let seen=0;
  for(let i=0;i<perMon;i++){
   const o=off+(species*perMon+i)*record,m=view.getUint16(o,true),p=view.getUint16(o+2,true),to=view.getUint16(o+4,true),pad=record===8?view.getUint16(o+6,true):0;
   if(!m){
    if(p||to||pad)fail('Evolution table has a nonempty inactive record for species '+species+'; layout not verified.');
    continue;
   }
   if(!species||m>15||!to||to===species||to>=speciesCount||pad||
      (levels.has(m)&&(p<1||p>100))||([6,7].includes(m)&&(!p||(itemCount!==undefined&&p>=itemCount))))
    fail('Unsupported evolution record for species '+species+'; this kit cannot guarantee complete Pokédex evolutions.');
   if(species===1&&!first)first={m,p,to};
   edgeCount++;seen++;
  }
  if(seen)sourceCount++;
 }
 // Method 13 also maps to a plain level requirement in upstream DexDetails.
 if(!first||![4,13].includes(first.m)||first.to!==2||!levels.has(first.m)||first.p<1||first.p>100)
  fail('Pokédex evolution probe cannot be represented: the first species must first evolve by level into species 2. No kit saved.');
 if(probeLevel!==undefined&&probeLevel!==first.p)fail('Pokédex evolution probe level does not match the final ROM.');
 return {scheme,table,perMon,record,probeLevel:first.p,edgeCount,sourceCount};
}
function evolutionToml(layout,dexBase){
 return ['','[config.pokedex]','base = '+quoted(dexBase),"evoLayout = { scheme = 'VANILLA', table = 0x"+hex(layout.table)+", perMon = "+layout.perMon+", record = "+layout.record+", probeLevel = "+layout.probeLevel+" }"];
}
const label=(value,key)=>{
 if(typeof value!=='string'||!value.trim()||[...value.trim()].length>64||/[\x00-\x1f\x7f-\x9f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff\ud800-\udfff]/u.test(value))fail(key+' must be 1–64 visible characters.');
 return value.trim();
};
const quoted=s=>JSON.stringify(s); // only visible strings allowed above
function metadata(input){
 const {id,name,author,title,gameVersion,version}=input||{};
 if(gameVersion!==undefined&&gameVersion!==null&&typeof gameVersion!=='string')fail('Game version must be text.');
 if(typeof id!=='string'||!/^[a-z0-9][a-z0-9._-]{2,63}$/.test(id)||id.startsWith('official.'))fail('Kit ID must be 3–64 lowercase letters, digits, dots, underscores or dashes, and not start with official.');
 if(!Number.isInteger(version)||version<1||version>1000000)fail('Kit version must be a whole number from 1 to 1,000,000.');
 return{id,name:label(name,'Kit name'),author:label(author,'Author'),title:label(title,'Game title'),version,...(gameVersion?.trim()?{gameVersion:label(gameVersion,'Game version')}:{} )};
}
// Recompute exact identity on actual bytes on every export. The caller
// cannot select a base by header or assign a claimed digest/profile.
export async function makePokedaisyKit(source,final,options){
 const info=metadata(options),original=bytes(source).slice(),target=bytes(final).slice();
 const sourceFacts=await pokedaisyROMFacts(original),profile=profileFor(sourceFacts);
 if(!profile)fail('The original ROM is not an exact supported stock revision or reviewed hack profile. Rebuilt/unknown hacks need their own verified game-kit profile.');
 const edits=checkAllowedChanges(original,target,profile),facts=await pokedaisyROMFacts(target);
 const evolution=profile.hns?hnsEvolutionWitness(target,profile):profile.rr?rrEvolutionWitness(target,profile):derivePokedaisyEvolutionLayout(target,{table:profile.evolutions,itemCount:profile.tables?.itemCount});
 if(facts.code!==profile.code||facts.revision!==profile.revision)fail('ROM identity changed.');
 const lines=['format = 1','','[kit]','id = '+quoted(info.id),'name = '+quoted(info.name),'author = '+quoted(info.author),'version = '+info.version,'','[game]','title = '+quoted(info.title),...(info.gameVersion?['version = '+quoted(info.gameVersion)]:[]),'engine = '+quoted(profile.engine),...(profile.kind?['kind = '+quoted(profile.kind)]:[]),'code = '+quoted(facts.code),'sha1 = ['+[...new Set([facts.sha1,facts.gameSha1])].map(quoted).join(', ')+']','crc32 = '+quoted(facts.crc32),'size = '+facts.size,'','[config]','base = '+quoted(profile.base)];
 if(profile.pc!==undefined)lines.push('pokemonStoragePtr = 0x'+hex(profile.pc));
 if(profile.tables&&!profile.ghostGrey&&!profile.hns&&!profile.rr)lines.push('shinyBelow = 8');
 if(profile.ghostGrey)lines.push('partyMenu = 0x0203b0a0','enemyParty = 0x0202402c','battlerPartyIndexes = 0x02023bce','battleStructPtr = 0x02023fe8','monToSwitchIntoOff = 0x5c','actionCursor = 0x02023ff8','moveCursor = 0x02023ffc');
 if(!profile.hns&&!profile.rr)lines.push(...evolutionToml(evolution,profile.dexBase));
 if(profile.hns)lines.push('partyMenu = 0x020341fc');
 if(profile.ghostGrey)lines.push('abilityNames = 0x08950000','categorySuffix = '+quoted('Pokémon'),'probeCategory = '+quoted('Grass Quill'),'probeHeight = 3','probeWeight = 15','probeSpecies = 1','','[config.guideTables]','base = '+quoted('GUIDE_TABLES_FIRERED_REV0'),'wildHeaders = 0x09300100','mapGroups = 0x083526a8','probeTrainer = 414','probeName = '+quoted('Aston'));
 if(profile.tables&&!profile.hns&&!profile.rr){
  const t=profile.tables;
  lines.push('','[names]','species = 0x'+hex(BASE+t.species),'speciesCount = '+SPECIES,'baseStats = 0x'+hex(BASE+t.baseStats),'moves = 0x'+hex(BASE+t.moves),'moveCount = '+(t.moveCount??MOVES),'battleMoves = 0x'+hex(BASE+t.battleMoves),'items = 0x'+hex(BASE+t.items),'itemCount = '+t.itemCount);
 }
 if(profile.hns){
  const t=profile.tables;
  const categoryNames=['','Normal','Fighting','Flying','Poison','Ground','Rock','Bug','Ghost','Steel','','Fire','Water','Grass','Electric','Psychic','Ice','Dragon','Dark','Fairy'];
  lines.push('','[names]','species = 0x'+hex(BASE+t.species),'speciesCount = '+t.speciesCount,'speciesStride = '+t.speciesStride,'speciesNameAt = 44','speciesNameLength = 13',
   'baseStats = 0x'+hex(BASE+t.species),'baseStatsStride = '+t.speciesStride,'typesAt = 6','genderAt = 18','growthAt = 21',
   'moves = 0x'+hex(BASE+t.moves),'moveCount = '+t.moveCount,'moveStride = '+t.moveStride,'movePointers = true','moveNameLength = 31',
   'battleMoves = 0x'+hex(BASE+t.moves),'battleMovesStride = '+t.moveStride,'movePacked = true','typeAt = 10',
   'typeNames = ['+categoryNames.map((name,id)=>name?'['+id+', '+quoted(name)+']':'').filter(Boolean).join(', ')+']');
 }
 if(profile.rr){
  const t=profile.tables;
  // Base kind already provides names, items, maps and its CFRU Dex reader.
  // Supply the live long move table explicitly, since KitText.read may run
  // before the new active kind is set; never fall back to another game's names.
  lines.push('','[names]','speciesCount = '+t.speciesCount,'baseStats = 0x'+hex(BASE+t.baseStats),'baseStatsStride = 28','typesAt = 6','genderAt = 16','growthAt = 19',
   'moves = 0x'+hex(BASE+t.moves),'moveCount = '+t.moveCount,'moveNameLength = 17','battleMoves = 0x'+hex(BASE+t.battleMoves),'battleMovesStride = 12','powerAt = 1','typeAt = 2','typeNames = [[23, "Fairy"]]');
 }
 if(profile.ghostGrey){
  lines.push('speciesNameLength = 11','baseStatsStride = 28','typesAt = 6','genderAt = 16','growthAt = 19','battleMovesStride = 12','powerAt = 1','typeAt = 2','itemStride = 44','itemNameLength = 14',
    'typeChart = 0x089619e0','typeNames = [[23, '+quoted('Fairy')+']]','mapSections = 0x083f1cac','mapSectionCount = 109','mapSectionFirst = 88','mapSectionStride = 4','mapSectionNameAt = 0','mapSectionNamePointer = true','mapSectionNameLength = 32','mixedCase = true',
    '','[map]','style = '+quoted('firered'),'tiles = 0x093d0f80','palette = 0x083ef2dc','tilemaps = [0x0880dc00, 0x08fe9b80, 0x08811500, 0x08811640]','names = 0x083f1cac','corners = 0x083f1e60','boxes = 0x083f2178','grids = [0x083f2490, 0x083f2724, 0x083f29b8, 0x083f2c4c]','regions = 0x083f1aa4','regionsStart = 0x8f','first = 0x58','sections = 109','gridNone = 0xc5',
    '','[guide]','keep = false');
 }
 const manifest=lines.join('\n')+'\n';if(enc.encode(manifest).length>256*1024)fail('Game kit manifest is too large.');
 const blob=makeZip([['kit.toml',manifest]]);if(blob.size>2*1024*1024)fail('Game kit is too large.');
 return {blob,manifest,filename:info.id+'.pdkit',profile:profile.label,facts,edits,evolution,scope:(profile.hns||profile.rr)?'Fixed hack layout and inherited original native evolution reader; candidate, not verified in PokéDaisy gameplay.':'Fixed reviewed layout with an explicit validated evolution probe; schema and profile candidate, not verified in PokéDaisy gameplay.'};
}
