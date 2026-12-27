// Reviewed stock US Emerald and FireRed 1.0. Hook the three *post-RNG* normal picker paths.
// The ROM's Random and modulo calls execute unchanged; dispatch only from
// verified regular GenerateWildMon/Fishing callers using their actual info pointer.
import {crc32} from './zip.js';
export const NATIVE_WEIGHT_SOURCE='a9dec84dfe7f62ab2220bafaef7479da0929d066ece16a6885f6226db19085af';
export const NATIVE_WEIGHT_SOURCE_FR='3d0c79f1627022e18765766f6cb5ea067f6b5bf7dca115552189ad65a5c3a8ac';
export const NATIVE_WEIGHT_SOURCES=Object.freeze([NATIVE_WEIGHT_SOURCE,NATIVE_WEIGHT_SOURCE_FR]);
const BASE=0x08000000,MAX=0x02000000,MAX_OVERRIDES=256;
export const NATIVE_WEIGHT_DEFAULTS=Object.freeze({land:[20,20,10,10,10,10,5,5,4,4,1,1],water:[60,30,5,4,1],rock:[60,30,5,4,1],fishing:[70,30,60,20,20,40,40,15,4,1]});
const RODS=[['Old Rod',0,2],['Good Rod',2,5],['Super Rod',5,10]];
export function nativeWeightTotals(kind,weights){const groups=kind==='fishing'?RODS:[['Table',0,NATIVE_WEIGHT_DEFAULTS[kind]?.length||0]];return groups.map(([group,start,end])=>({group,total:weights.slice(start,end).reduce((a,b)=>a+Number(b),0)}));}
export function validateNativeWeights(kind,weights){const defaults=NATIVE_WEIGHT_DEFAULTS[kind];if(!defaults||!Array.isArray(weights)||weights.length!==defaults.length||weights.some(n=>!Number.isInteger(n)||n<0||n>100)||nativeWeightTotals(kind,weights).some(g=>g.total!==100))throw Error('Use whole percentages 0–100; every encounter method or fishing rod must total 100%.');return weights;}
export const customNativeWeights=(kind,weights)=>weights!==undefined&&validateNativeWeights(kind,weights).some((w,i)=>w!==NATIVE_WEIGHT_DEFAULTS[kind][i]);
const EMERALD_HOOKS=Object.freeze([
 {kind:'land',at:0xb4ad8,expect:'0006010e132901d8',caller:0x080b4f9f,finish:0x080b4b7f,count:12,infoReg:5,default0:0x080b4ae1,default1:0x080b4ae5},
 {kind:'water',at:0xb4b94,expect:'0006010e0a1c3b29',caller:0x080b4fb7,finish:0x080b4bd5,count:5,infoReg:5,default0:0x080b4b9d},
 {kind:'fishing',at:0xb4bf0,expect:'0006010e012c0cd0',caller:0x080b5031,finish:0x080b4c6f,count:10,infoStack:20,default0:0x080b4bf9,default1:0x080b4c13}
]);
const FIRERED_HOOKS=Object.freeze([
 {kind:'land',at:0x8275c,expect:'0006010e132901d8',caller:0x08082b1b,finish:0x08082803,count:12,infoReg:7,default0:0x08082765,default1:0x08082769},
 {kind:'water',at:0x82818,expect:'0006010e0a1c3b29',caller:0x08082b21,finish:0x08082859,count:5,infoReg:7,default0:0x08082821},
 {kind:'fishing',at:0x82874,expect:'0006010e012c0cd0',caller:0x08082b71,finish:0x080828f3,count:10,infoStack:24,default0:0x0808287d,default1:0x08082897}
]);
const PROFILES=Object.freeze({
 [NATIVE_WEIGHT_SOURCE]:{label:'Emerald US 1.0',crc:0x1f1c08fb,wild:5582152,count:124,refs:[740680,742456,742616,742752,743036,743132,743208,743324,743388,743524,1297528,1297588,1666128],hooks:EMERALD_HOOKS,callers:[[0xb4f4c,'70b581b0051c'],[0xb4f9a,'fff795fd'],[0xb4fb2,'fff7e7fd'],[0xb5024,'30b5051c0806000efff7d4fd']]},
 [NATIVE_WEIGHT_SOURCE_FR]:{label:'FireRed US 1.0',crc:0xdd88761c,wild:3972280,count:132,refs:[534928,535884,536088,536232,536344,536424,536484,536548,536612,536748,537224,537260,1297016,1297200],hooks:FIRERED_HOOKS,callers:[[0x82aec,'f0b5474680b4071c'],[0x82b16,'fff719fe'],[0x82b1c,'fff774fe'],[0x82b64,'70b5061c0806000efff776fe']]}
});
const hex=s=>Uint8Array.from(s.match(/../g),v=>parseInt(v,16)),matches=(src,at,s)=>hex(s).every((v,i)=>src[at+i]===v);
function verifiedProfile(source,profile){
 const p=PROFILES[profile?.sourceSha256];return source&&source.length===0x1000000&&p&&profile?.capabilities?.encounters&&profile.wild===p.wild&&profile.wildCount===p.count&&!profile.wildTod&&(profile.wildStride||20)===20&&JSON.stringify(profile.wildRefs)===JSON.stringify(p.refs)&&crc32(source)===p.crc&&p.hooks.every(h=>matches(source,h.at,h.expect))&&p.callers.every(([at,s])=>matches(source,at,s))?p:null;
}
export function nativeEncounterWeightsSupported(source,profile){return !!verifiedProfile(source,profile);}
// Caller must already have verified the exact source profile. Refuse special
// duplicate-location headers (such as Altering Cave) and absent methods.
export function nativeEncounterWeightTableAvailable(source,profile,key,kind){
 const p=PROFILES[profile?.sourceSha256],j=['land','water','rock','fishing'].indexOf(kind),m=/^(\d+)\.(\d+)$/.exec(String(key));if(!p||!source||j<0||!m||p.wild+p.count*20>source.length)return false;
 let matches=0,ptr=0;const v=new DataView(source.buffer,source.byteOffset,source.byteLength);
 for(let i=0;i<p.count;i++){const at=p.wild+i*20;if(source[at]===+m[1]&&source[at+1]===+m[2]){matches++;ptr=v.getUint32(at+4+j*4,true);}}
 return matches===1&&ptr>=BASE+0x200&&ptr+8<=BASE+source.length&&ptr%4===0;
}
function fail(message){throw Error('Native encounter odds: '+message);}
const u32=(v,d,o)=>d.setUint32(o,v>>>0,true);

// Tiny Thumb-1 assembler. Every branch/literal is range checked, no ARMv5+ instructions.
function assembler(){
 const words=[],labels=new Map(),fix=[],lits=[];
 const emit=w=>words.push(w&0xffff),label=n=>{if(labels.has(n))fail('duplicate runtime label');labels.set(n,words.length*2);},branch=(condition,target)=>{fix.push({at:words.length*2,condition,target});emit(0);};
 const literal=(rd,value)=>{lits.push({at:words.length*2,rd,value:value>>>0});emit(0);};
 const done=()=>{while(words.length%2)emit(0x46c0);for(const l of lits){const offset=words.length*2-((l.at+4)&~3);if(offset<0||offset>1020||offset%4)fail('literal range');words[l.at/2]=0x4800|(l.rd<<8)|(offset>>2);emit(l.value&65535);emit(l.value>>>16);}
 for(const f of fix){const dest=labels.get(f.target),delta=(dest-f.at-4)/2;if(!Number.isInteger(delta))fail('invalid runtime branch');if(f.condition===null){if(delta< -1024||delta>1023)fail('branch range');words[f.at/2]=0xe000|(delta&2047);}else{if(delta< -128||delta>127)fail('conditional branch range');words[f.at/2]=0xd000|(f.condition<<8)|(delta&255);}}
 const bytes=new Uint8Array(words.length*2),d=new DataView(bytes.buffer);words.forEach((w,i)=>d.setUint16(i*2,w,true));return bytes;};
 return{emit,label,branch,literal,done};
}
function picker(h,registry){
 const a=assembler(),{emit:e,label:l,branch:b,literal:lit}=a,fish=h.kind==='fishing',mov=(d,s)=>e(0x1c00|(s<<3)|d),cmp=(n,m)=>e(0x4280|(m<<3)|n),ci=(n,v)=>e(0x2800|(n<<8)|v),mi=(n,v)=>e(0x2000|(n<<8)|v),add=(n,v)=>e(0x3000|(n<<8)|v),ls=(d,s,n)=>e((n<<6)|(s<<3)|d),rs=(d,s,n)=>e(0x0800|(n<<6)|(s<<3)|d),jump=address=>{lit(3,address);e(0x4718);};
 // Save scratch callee-preserved registers, keep exact original roll.
 e(0xb4f0);mov(6,0);e(0x9800|((fish?28:16)>>2));lit(1,h.caller);cmp(0,1);b(1,'default');
 if(fish)e(0x9800|(h.infoStack>>2));else mov(0,h.infoReg); // exact ordinary caller's actual info pointer
 lit(1,registry);l('lookup');e(0x680a);ci(2,0);b(0,'default');cmp(0,2);b(0,'found');add(1,16);b(null,'lookup');
 l('found');add(1,4);
 // Fishing retains original rod r4 (0,1,2), group starts 0,2,5.
 if(fish){ci(4,0);b(0,'old');ci(4,1);b(0,'good');ci(4,2);b(1,'default');mi(2,5);mi(3,10);b(null,'start');l('old');mi(2,0);mi(3,2);b(null,'start');l('good');mi(2,2);mi(3,5);}else{mi(2,0);mi(3,h.count);}
 l('start');mov(4,6);l('loop');e(0x5c00|(2<<6)|(1<<3));cmp(4,0);b(3,'chosen');e(0x1a00|(4<<3)|4);add(2,1);cmp(2,3);b(3,'loop');b(null,'default'); // fail closed if malformed data
 l('chosen');mov(0,2);e(0xbcf0);jump(h.finish);
 // Execute the original displaced instructions and jump back into the exact
 // original branch path. This preserves unmodified table behavior and native RNG.
 l('default');mov(0,6);e(0xbcf0);ls(0,0,24);rs(1,0,24);
 if(h.kind==='land'){ci(1,19);b(8,'landHigh');jump(h.default0);l('landHigh');jump(h.default1);}
 else if(h.kind==='water'){mov(2,1);ci(1,59);jump(h.default0);}
 else{ci(4,1);b(0,'goodDefault');jump(h.default0);l('goodDefault');jump(h.default1);}
 return a.done();
}
export function installNativeEncounterWeights(source,profile,rows,output){
 if(!rows.length)return 0;const reviewed=verifiedProfile(source,profile);if(!reviewed)fail('custom odds require a reviewed exact stock GBA source ROM (Emerald US 1.0 or FireRed US 1.0).');
 if(rows.length>MAX_OVERRIDES)fail('use up to '+MAX_OVERRIDES+' custom encounter tables.');
 const data=new Uint8Array((rows.length+1)*16),v=new DataView(data.buffer),seen=new Set();
 for(const [i,row]of rows.entries()){
  validateNativeWeights(row.kind,row.weights);if(!customNativeWeights(row.kind,row.weights))fail('default-only registry entry');
  if(!Number.isInteger(row.info)||row.info<BASE+0x200||row.info>BASE+MAX-8||row.info%4||seen.has(row.info))fail('ambiguous allocated encounter group');seen.add(row.info);
  if(output.bytes&&row.info-BASE+8>output.bytes.length)fail('encounter pointer outside allocated data');
  u32(row.info,v,i*16);data.set(row.weights,i*16+4);
 }
 const at=output.allocate(data,'Native encounter percentage registry');if(!Number.isInteger(at)||at<0x200||at%4||at+data.length>MAX)fail('invalid registry allocation');
 for(const h of reviewed.hooks){
  if(!rows.some(r=>r.kind===h.kind||(h.kind==='water'&&r.kind==='rock')))continue;
  if(output.bytes&&!matches(output.bytes,h.at,h.expect))fail('another ROM edit changed a reviewed picker hook');
  const code=picker(h,BASE+at),dest=output.allocate(code,'Native '+h.kind+' percentage picker');if(!Number.isInteger(dest)||dest<0x200||dest%4||dest+code.length>MAX)fail('invalid picker allocation');
  const veneer=new Uint8Array(8),d=new DataView(veneer.buffer);d.setUint16(0,0x4b00,true);d.setUint16(2,0x4718,true);u32(BASE+dest+1,d,4);output.write(h.at,veneer);
 }
 return rows.length;
}
export const NATIVE_WEIGHT_HOOKS=EMERALD_HOOKS;
export const NATIVE_WEIGHT_HOOKS_FR=FIRERED_HOOKS;
