import {crc32} from './zip.js';
const MOVEMENT=/^([A-Za-z_][A-Za-z0-9_]*)(:{1,2})\r?\n((?:[ \t]+[a-z][a-z0-9_]*[ \t]*\r?\n)+)/gm;
const STEP=/^[ \t]+([a-z][a-z0-9_]*)[ \t]*\r?$/gm;
export const editableMovementStep=step=>typeof step==='string'&&/^(?:(?:walk(?:_slow|_fast|_faster|_in_place(?:_slow|_fast|_faster)?)?|face)_(?:up|down|left|right)|delay_(?:1|2|4|8|16))$/.test(step);
export const lockedMovementStep=step=>step==='walk_to_lab'||step==='set_invisible'||step==='set_visible'||step==='jump_down';
export function movementMacroProfile(files){
 const b=files?.get('asm/macros/movement.inc');
 if(!b||b.length!==13362||crc32(b)!==0x7354b40c)return null;
 return [...new TextDecoder().decode(b).matchAll(/^[ \t]*create_movement_action[ \t]+([a-z][a-z0-9_]*),/gm)].map(m=>m[1]).filter(editableMovementStep);
}
export function sourceMovementBlocks(script){
 const rows=[...script.matchAll(MOVEMENT)].map(m=>({label:m[1],at:m.index+m[0].length-m[3].length,end:m.index+m[0].length,steps:[...m[3].matchAll(STEP)].map(x=>x[1])}))
   .filter(m=>m.label.includes('Movement')&&m.steps.at(-1)==='step_end'&&m.steps.slice(0,-1).every(x=>editableMovementStep(x)||lockedMovementStep(x)));
 if(new Set(rows.map(r=>r.label)).size!==rows.length)throw Error('Duplicate source movement label.');
 return rows.map(r=>({...r,steps:r.steps.slice(0,-1)}));
}
export function normalizeMovementStructure(script,allowed=null){
 let out=script;
 for(const r of sourceMovementBlocks(script).reverse()){if(allowed&&r.steps.some(x=>editableMovementStep(x)&&!allowed.includes(x)))continue;out=out.slice(0,r.at)+r.steps.filter(lockedMovementStep).map(x=>'\t'+x+'\n').join('')+'\tstep_end\n'+out.slice(r.end);}
 return out;
}
export function movementDelta(steps){
 let x=0,y=0;for(const step of steps){if(!/^walk(?:_slow|_fast|_faster)?_(up|down|left|right)$/.test(step))continue;const direction=step.split('_').at(-1);x+=(direction==='right')-(direction==='left');y+=(direction==='down')-(direction==='up');}
 return{x,y};
}
