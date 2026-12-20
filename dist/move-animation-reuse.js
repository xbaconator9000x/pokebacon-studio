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
const SHAKE_TASK_BYTES=Object.freeze([3,0xad,0x51,0x0d,0x08,2,5,1,0,3,0,0,0,6,0,1,0]);
const SHAKE_X=SHAKE_TASK+9;
const REASON='Animation reuse currently supports only the verified original US Emerald 1.0 ROM.';
const at=id=>TABLE+id*4;

export const emeraldAnimationReuseOptions=Object.freeze([PAIR]);

function copyROM(input){
 if(!(input instanceof Uint8Array))throw Error('Animation reuse needs a byte array from the original ROM.');
 if(input.length!==SIZE)throw Error(REASON);
 // Hash and later write the same private snapshot. The caller can continue
 // editing its own array while hashing yields on slower devices.
 return Uint8Array.from(input);
}

async function verify(clean){
 const hash=globalThis.crypto?.subtle
  ? Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',clean)),b=>b.toString(16).padStart(2,'0')).join('')
  : await sha256(clean);
 if(hash!==BASELINE)throw Error(REASON);
 const words=new DataView(clean.buffer);
 if(words.getUint32(at(SCRATCH),true)!==SCRATCH_SCRIPT||words.getUint32(at(THUNDERBOLT),true)!==THUNDERBOLT_SCRIPT)
  throw Error('The verified animation table does not match its expected pointers.');
 return words;
}

export async function inspectEmeraldAnimationReuse(input){
 await verify(copyROM(input));
 return emeraldAnimationReuseOptions;
}

export async function reuseEmeraldMoveAnimation(input,moveId,donorId){
 if(moveId!==SCRATCH||donorId!==THUNDERBOLT)
  throw Error('That move and donor animation combination has not been verified.');
 const output=copyROM(input);
 const words=await verify(output);
 words.setUint32(at(moveId),words.getUint32(at(donorId),true),true);
 return output;
}

// gameContext supplies the digest of the opened source, not a header-based ID.
// Export verifies the original bytes again before staging the pointer write.
export function supportsEmeraldAnimationReuse(sourceHash,moveId){
 return sourceHash===BASELINE&&moveId===SCRATCH;
}

export async function installEmeraldMoveAnimationEdits(input,moveEdits,output){
 const selected=Object.entries(moveEdits||{}).filter(([,edit])=>edit?.animationDonor!=null||edit?.animationShake!=null);
 if(!selected.length)return [];
 const [[id,edit]]=selected;
 if(selected.length!==1||id!==String(SCRATCH)||(edit.animationDonor!=null&&edit.animationDonor!==THUNDERBOLT))
  throw Error('That move and donor animation combination has not been verified.');
 const shake=edit.animationShake;
 if(shake!=null&&!emeraldScratchShakeStrengths.includes(shake))throw Error('Unsupported Scratch impact shake strength.');
 if(shake!=null&&edit.animationDonor!=null)throw Error('Impact shake can only be edited on Scratch’s original animation.');
 const stock=copyROM(input);
 const words=await verify(stock);
 if(edit.animationDonor!=null){
  output.int(at(SCRATCH),words.getUint32(at(THUNDERBOLT),true));
  return ['Battle animation: Scratch uses Thunderbolt’s visuals.'];
 }
 if(!SHAKE_TASK_BYTES.every((byte,i)=>stock[SHAKE_TASK+i]===byte))
  throw Error('Scratch’s verified animation command does not match.');
 if(shake===emeraldScratchShakeDefault)return [];
 output.write(SHAKE_X,Uint8Array.of(shake));
 return [`Battle animation: Scratch impact shake set to ${shake} pixels.`];
}
