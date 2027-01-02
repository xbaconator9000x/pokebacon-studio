// Carries an NPC's own Sprite Workshop art into the reviewed source trainer
// picture queue. Validation and export stay in source-trainer-artwork.js.
import {spriteViewPalette} from './sprite-workbench.js';
import {packTrainerArtworkRGBA} from './source-trainer-artwork.js';

export function npcBattleImage(group,role){
 const key=role==='back'?'back':group?.views.portrait?'portrait':'front',view=group?.views[key],need=role==='back'?4:1;
 if(!view?.frames.some(frame=>frame.some(Boolean)))throw Error(role==='back'?'Draw or import this character’s battle backsprite first.':'Draw or import this character’s trainer front first.');
 if(view.width!==64||view.height!==64)throw Error('Battle pictures must be 64 × 64 pixels.');
 if(view.frames.length!==need)throw Error(role==='back'?'A native backsprite needs exactly 4 frames. This one has '+view.frames.length+'.':'A native trainer front is a single frame. This one has '+view.frames.length+'.');
 const palette=spriteViewPalette(group,key).map(hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)));
 const rgba=new Uint8Array(need*64*64*4);
 view.frames.forEach((frame,f)=>frame.forEach((n,i)=>{if(n)rgba.set([...palette[n],255],(f*4096+i)*4);}));
 return packTrainerArtworkRGBA(64,64*need,rgba,role);
}

// Only an unambiguous match is preselected: the saved choice, the Studio slot
// matching the NPC's trainer number, or a single trainer with the same name.
export function suggestNpcBattleTarget(candidates,role,actor,plan){
 const rows=candidates.filter(c=>c.role===role),only=list=>list.length===1?list[0].target:'';
 const saved=plan.battle?.[role];
 if(saved)return only(rows.filter(c=>c.target===saved));
 const slot=only(rows.filter(c=>plan.kind==='trainer'&&c.target==='TRAINER_PB_CUSTOM_'+plan.fallback));
 const name=String(actor.name||'').trim().toLowerCase();
 return slot||only(rows.filter(c=>String(c.name).trim().toLowerCase()===name));
}
