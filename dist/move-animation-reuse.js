// Existing battle-animation script aliases, intentionally separate from move mechanics.
// The first supported pair must be verified on the exact baseline. Do not look
// for a plausible table in an unknown build or offer arbitrary script pointers.
import {sha256} from './sha256.js';

const BASELINE='a9dec84dfe7f62ab2220bafaef7479da0929d066ece16a6885f6226db19085af';
const SIZE=0x1000000;
const TABLE=0x2c8d6c;
const SCRATCH=10,TACKLE=33,EMBER=52,WATER_GUN=55,THUNDERBOLT=85;
const SCRATCH_SCRIPT=0x082cfd3f,THUNDERBOLT_SCRIPT=0x082ca40a;
const MOVE_NAMES=Object.freeze({[SCRATCH]:'Scratch',[TACKLE]:'Tackle',[EMBER]:'Ember',[WATER_GUN]:'Water Gun',[THUNDERBOLT]:'Thunderbolt'});
const pair=(moveId,donorId)=>Object.freeze({moveId,moveName:MOVE_NAMES[moveId],donorId,donorName:MOVE_NAMES[donorId]});
const PAIR=pair(SCRATCH,THUNDERBOLT);
const EXPANDED_CHOICES=new Map([SCRATCH,TACKLE].map(id=>[id,Object.freeze([THUNDERBOLT,EMBER,WATER_GUN].map(donor=>pair(id,donor)))]));
// US Emerald's Scratch createvisualtask calls AnimTask_ShakeMon with
// [target, x displacement, y displacement, steps, step delay].
const SHAKE_TASK=0x2cfd5a;
export const emeraldScratchShakeStrengths=Object.freeze([1,3,7]);
export const emeraldScratchShakeDefault=3;
export const scratchShakeStepCounts=Object.freeze([4,6,8,10,12]);
export const scratchShakeIntervals=Object.freeze([2,3,4,5]);
export const scratchShakeTimingDefaults=Object.freeze({steps:6,interval:2});
const supportsTimingProfile=profile=>profile===EMERALD||profile===FIRERED;
export function supportsStockShakeTiming(sourceHash,moveId){
 return moveId===SCRATCH&&supportsTimingProfile(byDigest.get(sourceHash));
}
const SHAKE_TASK_BYTES=Object.freeze([3,0xad,0x51,0x0d,0x08,2,5,1,0,3,0,0,0,6,0,1,0]);
const REASON='Animation reuse requires verified original US Emerald, FireRed, LeafGreen, Ruby or Sapphire stock ROM.';
const at=id=>TABLE+id*4;
const EMERALD=Object.freeze({name:'Emerald',table:TABLE,scratch:SCRATCH_SCRIPT,donor:THUNDERBOLT_SCRIPT,extra:Object.freeze({[TACKLE]:0x082c98f6,[EMBER]:0x082ca0d9,[WATER_GUN]:0x082d1c43}),shakeAt:SHAKE_TASK,shakeBytes:SHAKE_TASK_BYTES});
const FIRERED_SHA='3d0c79f1627022e18765766f6cb5ea067f6b5bf7dca115552189ad65a5c3a8ac';
const FIRERED=Object.freeze({name:'FireRed',table:0x1c68f4,scratch:0x081cd97a,donor:0x081c7faa,extra:Object.freeze({[TACKLE]:0x081c7492,[EMBER]:0x081c7c79,[WATER_GUN]:0x081cf87a}),shakeAt:0x1cd995,shakeBytes:Object.freeze([3,0xf9,0x89,0x09,0x08,2,5,1,0,3,0,0,0,6,0,1,0])});
// Verified with the symbol ELF from pret's byte-identical LeafGreen build.
const LEAFGREEN_SHA='78d310d557ceebc593bd393acc52d1b19a8f023fec40bc200e6063880d8531fc';
const LEAFGREEN=Object.freeze({name:'LeafGreen',demoTackle:0x081c746e,table:0x1c68d0,scratch:0x081cd956,donor:0x081c7f86,shakeAt:0x1cd971,shakeBytes:Object.freeze([3,0xcd,0x89,0x09,0x08,2,5,1,0,3,0,0,0,6,0,1,0])});
// These two independent 1.0 layouts come from the exact matching pokeruby build.
const RS_SHAKE_BYTES=Object.freeze([3,0x7d,0x7e,0x0a,0x08,2,5,1,0,3,0,0,0,6,0,1,0]);
const RUBY_SHA='53d591215de2cab847d14fbcf8c516f0128cfa8556f1236065e0535aa5936d4e';
const RUBY=Object.freeze({name:'Ruby',table:0x1c7168,scratch:0x081ce1d8,donor:0x081c880a,shakeAt:0x1ce1f3,shakeBytes:RS_SHAKE_BYTES});
const SAPPHIRE_SHA='c36c1b899503e8823ee7eb607eea583adcef7ea92ff804838b193c227f2c6657';
const SAPPHIRE=Object.freeze({name:'Sapphire',table:0x1c70f8,scratch:0x081ce168,donor:0x081c879a,shakeAt:0x1ce183,shakeBytes:RS_SHAKE_BYTES});
const byDigest=new Map([[BASELINE,EMERALD],[FIRERED_SHA,FIRERED],[LEAFGREEN_SHA,LEAFGREEN],[RUBY_SHA,RUBY],[SAPPHIRE_SHA,SAPPHIRE]]);
export function stockMoveAnimationGame(sourceHash,moveId){
 const p=byDigest.get(sourceHash);
 return p&&(moveId===SCRATCH||(p.extra&&moveId===TACKLE))?p.name:null;
}


// Keep the original one-pair helper contract for callers outside the editor.
export const emeraldAnimationReuseOptions=Object.freeze([PAIR]);
const NO_CHOICES=Object.freeze([]);
function animationOptions(profile,moveId){
 return profile?.extra?EXPANDED_CHOICES.get(moveId)??NO_CHOICES
  :profile&&moveId===SCRATCH?emeraldAnimationReuseOptions:NO_CHOICES;
}
export function stockAnimationReuseOptions(sourceHash,moveId){
 return animationOptions(byDigest.get(sourceHash),moveId);
}
function animationPointer(profile,id){
 return id===SCRATCH?profile.scratch:id===THUNDERBOLT?profile.donor:profile.extra?.[id];
}

function copyROM(input){
 if(!(input instanceof Uint8Array))throw Error('Animation reuse needs a byte array from the original ROM.');
 if(input.length!==SIZE)throw Error(REASON);
 // Hash and later write the same private snapshot. The caller can continue
 // editing its own array while hashing yields on slower devices.
 return Uint8Array.from(input);
}

async function verify(clean,emeraldOnly=false){
 const hash=globalThis.crypto?.subtle
  ? Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',clean)),b=>b.toString(16).padStart(2,'0')).join('')
  : await sha256(clean);
 const profile=byDigest.get(hash);
 if(!profile||(emeraldOnly&&profile!==EMERALD))throw Error(REASON);
 const words=new DataView(clean.buffer);
 if(words.getUint32(profile.table+SCRATCH*4,true)!==profile.scratch||words.getUint32(profile.table+THUNDERBOLT*4,true)!==profile.donor)
  throw Error('The verified animation table does not match its expected pointers.');
 return {profile,words};
}

export async function inspectEmeraldAnimationReuse(input){
 await verify(copyROM(input),true);
 return emeraldAnimationReuseOptions;
}

export async function reuseEmeraldMoveAnimation(input,moveId,donorId){
 if(moveId!==SCRATCH||donorId!==THUNDERBOLT)
  throw Error('That move and donor animation combination has not been verified.');
 const output=copyROM(input);
 const {words}=await verify(output,true);
 words.setUint32(at(moveId),words.getUint32(at(donorId),true),true);
 return output;
}

// gameContext supplies the digest of the opened source, not a header-based ID.
// Export verifies the original bytes again before staging the pointer write.
export function supportsEmeraldAnimationReuse(sourceHash,moveId){
 return sourceHash===BASELINE&&moveId===SCRATCH;
}

export async function installStockMoveAnimationEdits(input,moveEdits,output){
 const selected=Object.entries(moveEdits||{}).filter(([,edit])=>edit?.animationDonor!=null||edit?.animationShake!=null||edit?.animationShakeSteps!=null||edit?.animationShakeInterval!=null);
 if(!selected.length)return [];
 // Validate all entries before touching the output transaction. In particular,
 // changing Scratch must not stage a write if Tackle's saved choice is invalid.
 const entries=selected.map(([key,edit])=>{
  const id=Number(key);
  const {animationDonor:donor,animationShake:shake,animationShakeSteps:steps,animationShakeInterval:interval}=edit;
  const timing=steps!=null||interval!=null;
  if(String(id)!==key||!EXPANDED_CHOICES.has(id)||(donor!=null&&!EXPANDED_CHOICES.get(id).some(x=>x.donorId===donor))||(id!==SCRATCH&&(shake!=null||timing)))
   throw Error('That move and donor animation combination has not been verified.');
  if((steps!=null&&!scratchShakeStepCounts.includes(steps))||(interval!=null&&!scratchShakeIntervals.includes(interval)))
   throw Error('Unsupported Scratch impact timing.');
  if(shake!=null&&!emeraldScratchShakeStrengths.includes(shake))throw Error('Unsupported Scratch impact shake strength.');
  if((shake!=null||timing)&&donor!=null)throw Error('Impact shake can only be edited on Scratch’s original animation.');
  return {id,donor,shake,steps,interval,timing};
 });
 const stock=copyROM(input);
 const {profile,words}=await verify(stock);
 for(const {id,donor, timing} of entries){
  if(timing&&!supportsTimingProfile(profile))throw Error('Scratch impact timing is only verified for original US Emerald and FireRed 1.0.');
  if(donor==null){
   if(!profile.shakeBytes.every((byte,i)=>stock[profile.shakeAt+i]===byte))
    throw Error('Scratch’s verified animation command does not match.');
   continue;
  }
  if(!animationOptions(profile,id).some(x=>x.donorId===donor))
   throw Error('That move and donor animation combination has not been verified for this game.');
  for(const slot of [id,donor]){
   if(words.getUint32(profile.table+slot*4,true)!==animationPointer(profile,slot))
    throw Error('The verified animation table does not match its expected pointers.');
  }
 }
 const reports=[];
 for(const {id,donor,shake,steps,interval} of entries){
  if(donor!=null){
   output.int(profile.table+id*4,animationPointer(profile,donor));
   reports.push(`Battle animation: ${MOVE_NAMES[id]} uses ${MOVE_NAMES[donor]}’s visuals.`);
   continue;
  }
  if(shake!=null&&shake!==emeraldScratchShakeDefault){
   output.write(profile.shakeAt+9,Uint8Array.of(shake));
   reports.push(`Battle animation: Scratch impact shake set to ${shake} pixels.`);
  }
  if(steps!=null&&steps!==scratchShakeTimingDefaults.steps)
   output.write(profile.shakeAt+13,Uint8Array.of(steps));
  // The engine counts down to zero, so a raw delay of 1 is two frames.
  if(interval!=null&&interval!==scratchShakeTimingDefaults.interval)
   output.write(profile.shakeAt+15,Uint8Array.of(interval-1));
  if((steps!=null&&steps!==scratchShakeTimingDefaults.steps)||(interval!=null&&interval!==scratchShakeTimingDefaults.interval))
   reports.push(`Battle animation: Scratch impact uses ${steps??scratchShakeTimingDefaults.steps} steps, ${interval??scratchShakeTimingDefaults.interval} frames apart.`);
 }
 return reports;
}

export function supportsNativeMovePreview(sourceHash,moveId){
 return (sourceHash===LEAFGREEN_SHA||sourceHash===RUBY_SHA||sourceHash===SAPPHIRE_SHA)?moveId===SCRATCH:
  (sourceHash===BASELINE||sourceHash===FIRERED_SHA)&&EXPANDED_CHOICES.has(moveId);
}

// Point the demo's native Scratch (Emerald, Ruby and Sapphire) or Tackle (FRLG) slot at a
// verified animation on a disposable copy. Move mechanics and input stay intact.
async function previewROM(input,moveId,edit,expected){
 if(!EXPANDED_CHOICES.has(moveId))throw Error('No native preview for this move.');
 const output=copyROM(input);
 const {profile,words}=await verify(output);
 if(profile.name!==expected||![EMERALD,FIRERED,LEAFGREEN,RUBY,SAPPHIRE].includes(profile))
  throw Error('No native preview for this original ROM.');
 if((profile===LEAFGREEN||profile===RUBY||profile===SAPPHIRE)&&moveId!==SCRATCH)throw Error('No native preview for this move.');
 const slot=profile===EMERALD||profile===RUBY||profile===SAPPHIRE?SCRATCH:TACKLE;
 const pointer=id=>profile.table+id*4;
 for(const id of [slot,moveId]){
  const baseline=id===TACKLE&&profile===LEAFGREEN?profile.demoTackle:animationPointer(profile,id);
  if(words.getUint32(pointer(id),true)!==baseline)
   throw Error('The verified preview animation slot does not match.');
 }
 await installStockMoveAnimationEdits(output,{[moveId]:edit},{
  int:(address,value)=>words.setUint32(address,value,true),
  write:(address,bytes)=>output.set(bytes,address)
 });
 words.setUint32(pointer(slot),words.getUint32(pointer(moveId),true),true);
 // The in-memory FRLG demo changes only the demo slot, not the target move.
 if(slot!==moveId)words.setUint32(pointer(moveId),animationPointer(profile,moveId),true);
 return output;
}
export const emeraldMovePreviewROM=(input,id,edit)=>previewROM(input,id,edit,'Emerald');
export const fireRedMovePreviewROM=(input,id,edit)=>previewROM(input,id,edit,'FireRed');
export const leafGreenMovePreviewROM=(input,id,edit)=>previewROM(input,id,edit,'LeafGreen');
export const rubyMovePreviewROM=(input,id,edit)=>previewROM(input,id,edit,'Ruby');
export const sapphireMovePreviewROM=(input,id,edit)=>previewROM(input,id,edit,'Sapphire');

// Kept for existing tests and compatibility with earlier workbench imports.
export const installEmeraldMoveAnimationEdits=installStockMoveAnimationEdits;
