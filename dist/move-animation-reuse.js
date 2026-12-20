// Existing battle-animation script aliases, intentionally separate from move mechanics.
// The first supported pair must be verified on the exact baseline. Do not look
// for a plausible table in an unknown build or offer arbitrary script pointers.
import {sha256} from './sha256.js';

const BASELINE='a9dec84dfe7f62ab2220bafaef7479da0929d066ece16a6885f6226db19085af';
const SIZE=0x1000000;
const TABLE=0x2c8d6c;
const SCRATCH=10,THUNDERBOLT=85;
const SCRATCH_SCRIPT=0x082cfd3f,THUNDERBOLT_SCRIPT=0x082ca40a;
const PAIR=Object.freeze({moveId:SCRATCH,moveName:'Scratch',donorId:THUNDERBOLT,donorName:'Thunderbolt'});
// US Emerald's Scratch createvisualtask calls AnimTask_ShakeMon with
// [target, x displacement, y displacement, steps, step delay].
const SHAKE_TASK=0x2cfd5a;
export const emeraldScratchShakeStrengths=Object.freeze([1,3,7]);
export const emeraldScratchShakeDefault=3;
export const scratchShakeStepCounts=Object.freeze([4,6,8,10,12]);
export const scratchShakeIntervals=Object.freeze([2,3,4,5]);
export const scratchShakeTimingDefaults=Object.freeze({steps:6,interval:2});
export function supportsStockShakeTiming(sourceHash,moveId){
 return sourceHash===BASELINE&&moveId===SCRATCH;
}
const SHAKE_TASK_BYTES=Object.freeze([3,0xad,0x51,0x0d,0x08,2,5,1,0,3,0,0,0,6,0,1,0]);
const REASON='Animation reuse requires verified original US Emerald, FireRed, LeafGreen, Ruby or Sapphire stock ROM.';
const at=id=>TABLE+id*4;
const EMERALD=Object.freeze({name:'Emerald',table:TABLE,scratch:SCRATCH_SCRIPT,donor:THUNDERBOLT_SCRIPT,shakeAt:SHAKE_TASK,shakeBytes:SHAKE_TASK_BYTES});
const FIRERED_SHA='3d0c79f1627022e18765766f6cb5ea067f6b5bf7dca115552189ad65a5c3a8ac';
const FIRERED=Object.freeze({name:'FireRed',table:0x1c68f4,scratch:0x081cd97a,donor:0x081c7faa,shakeAt:0x1cd995,shakeBytes:Object.freeze([3,0xf9,0x89,0x09,0x08,2,5,1,0,3,0,0,0,6,0,1,0])});
// Verified with the symbol ELF from pret's byte-identical LeafGreen build.
const LEAFGREEN_SHA='78d310d557ceebc593bd393acc52d1b19a8f023fec40bc200e6063880d8531fc';
const LEAFGREEN=Object.freeze({name:'LeafGreen',table:0x1c68d0,scratch:0x081cd956,donor:0x081c7f86,shakeAt:0x1cd971,shakeBytes:Object.freeze([3,0xcd,0x89,0x09,0x08,2,5,1,0,3,0,0,0,6,0,1,0])});
// These two independent 1.0 layouts come from the exact matching pokeruby build.
const RS_SHAKE_BYTES=Object.freeze([3,0x7d,0x7e,0x0a,0x08,2,5,1,0,3,0,0,0,6,0,1,0]);
const RUBY_SHA='53d591215de2cab847d14fbcf8c516f0128cfa8556f1236065e0535aa5936d4e';
const RUBY=Object.freeze({name:'Ruby',table:0x1c7168,scratch:0x081ce1d8,donor:0x081c880a,shakeAt:0x1ce1f3,shakeBytes:RS_SHAKE_BYTES});
const SAPPHIRE_SHA='c36c1b899503e8823ee7eb607eea583adcef7ea92ff804838b193c227f2c6657';
const SAPPHIRE=Object.freeze({name:'Sapphire',table:0x1c70f8,scratch:0x081ce168,donor:0x081c879a,shakeAt:0x1ce183,shakeBytes:RS_SHAKE_BYTES});
const byDigest=new Map([[BASELINE,EMERALD],[FIRERED_SHA,FIRERED],[LEAFGREEN_SHA,LEAFGREEN],[RUBY_SHA,RUBY],[SAPPHIRE_SHA,SAPPHIRE]]);
export function stockMoveAnimationGame(sourceHash,moveId){
 return moveId===SCRATCH?byDigest.get(sourceHash)?.name:null;
}


export const emeraldAnimationReuseOptions=Object.freeze([PAIR]);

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
 const [[id,edit]]=selected;
 if(selected.length!==1||id!==String(SCRATCH)||(edit.animationDonor!=null&&edit.animationDonor!==THUNDERBOLT))
  throw Error('That move and donor animation combination has not been verified.');
 const shake=edit.animationShake,steps=edit.animationShakeSteps,interval=edit.animationShakeInterval;
 const timing=steps!=null||interval!=null;
 if((steps!=null&&!scratchShakeStepCounts.includes(steps))||(interval!=null&&!scratchShakeIntervals.includes(interval)))
  throw Error('Unsupported Scratch impact timing.');
 if(shake!=null&&!emeraldScratchShakeStrengths.includes(shake))throw Error('Unsupported Scratch impact shake strength.');
 if((shake!=null||timing)&&edit.animationDonor!=null)throw Error('Impact shake can only be edited on Scratch’s original animation.');
 const stock=copyROM(input);
 const {profile,words}=await verify(stock);
 if(timing&&profile!==EMERALD)throw Error('Scratch impact timing is only verified for original US Emerald 1.0.');
 if(edit.animationDonor!=null){
  output.int(profile.table+SCRATCH*4,words.getUint32(profile.table+THUNDERBOLT*4,true));
  return ['Battle animation: Scratch uses Thunderbolt’s visuals.'];
 }
 if(!profile.shakeBytes.every((byte,i)=>stock[profile.shakeAt+i]===byte))
  throw Error('Scratch’s verified animation command does not match.');
 const reports=[];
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
 return reports;
}

// Kept for existing tests and compatibility with earlier workbench imports.
export const installEmeraldMoveAnimationEdits=installStockMoveAnimationEdits;
