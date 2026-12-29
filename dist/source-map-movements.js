import {inspectSourceDialogue} from './source-map-dialogue.js';
import {sourceMovementBlocks,normalizeMovementStructure,movementMacroProfile,editableMovementStep,lockedMovementStep,movementDelta} from './source-map-movement-parser.js';
export {sourceMovementBlocks,normalizeMovementStructure,movementMacroProfile,editableMovementStep,lockedMovementStep,movementDelta};
const enc=new TextEncoder(),dec=new TextDecoder(),MAX_STEPS=128;
const text=(files,path)=>dec.decode(files.get(path));
const paths=new Set(['data/pikayellow/maps/PalletTown_Frlg/scripts.inc','data/pikayellow/maps/PalletTown_ProfessorOaksLab_Frlg/scripts.inc']);
const equal=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
const stepList=value=>Array.isArray(value)&&value.length<=MAX_STEPS&&value.every(x=>editableMovementStep(x)||lockedMovementStep(x));
export function inspectSourceMovements(files,engine){
 const allowed=movementMacroProfile(files);if(!allowed)return [];
 return inspectSourceDialogue(files,engine).map(p=>({path:p.path,name:p.name,choices:[...new Set(allowed)],rows:sourceMovementBlocks(text(files,p.path)).filter(r=>stepList(r.steps)&&r.steps.every(x=>lockedMovementStep(x)||allowed.includes(x)))})).filter(p=>p.rows.length);
}
export function validateSourceMovementEdits(s){
 if(s.sourceMovementEdits===undefined)return;
 if(!Array.isArray(s.sourceMovementEdits)||s.sourceMovementEdits.length>128)throw Error('Invalid source movement edits.');
 const ids=new Set();
 for(const r of s.sourceMovementEdits){
  if(!r||!Object.keys(r).every(k=>['path','label','original','steps'].includes(k))||!paths.has(r.path)||typeof r.label!=='string'||! /^[A-Za-z_][A-Za-z0-9_]*$/.test(r.label)||r.label.length>160||!stepList(r.original)||!stepList(r.steps)||!equal(r.original.filter(lockedMovementStep),r.steps.filter(lockedMovementStep)))throw Error('Invalid source movement edit or locked action changed.');
  const id=r.path+'::'+r.label;if(ids.has(id))throw Error('Duplicate source movement edit.');ids.add(id);
 }
}
export function queueSourceMovementEdit(settings,files,engine,path,label,steps){
 const p=inspectSourceMovements(files,engine).find(p=>p.path===path),row=p?.rows.find(r=>r.label===label);
 if(!row||!stepList(steps)||steps.some(x=>!lockedMovementStep(x)&&!p.choices.includes(x)))throw Error('Unreviewed source movement or action.');
 const edits=(settings.sourceMovementEdits||[]).filter(r=>r.path!==path||r.label!==label);
 if(!equal(steps,row.steps))edits.push({path,label,original:[...row.steps],steps:[...steps]});
 validateSourceMovementEdits({sourceMovementEdits:edits});return edits;
}
export function applySourceMovementEdits(original,files,engine,settings){
 validateSourceMovementEdits(settings);
 if(!settings.sourceMovementEdits?.length)return files;
 const before=inspectSourceMovements(original,engine),after=inspectSourceMovements(files,engine),out=new Map(files);
 for(const p of before){
  const edits=settings.sourceMovementEdits.filter(e=>e.path===p.path);if(!edits.length)continue;
  const now=after.find(x=>x.path===p.path);if(!now)throw Error('Source movement structure or native macros have changed.');
  let script=text(files,p.path);const replacements=[];
  for(const e of edits){
   const a=p.rows.find(r=>r.label===e.label),b=now.rows.find(r=>r.label===e.label);
   if(!a||!b||!equal(a.steps,e.original)||!equal(b.steps,e.original)||e.steps.some(x=>!lockedMovementStep(x)&&!now.choices.includes(x)))throw Error('Original movement differs: '+e.label);
   replacements.push({...b,replacement:e.steps.map(x=>'\t'+x+'\n').join('')+'\tstep_end\n'});
  }
  for(const r of replacements.sort((a,b)=>b.at-a.at))script=script.slice(0,r.at)+r.replacement+script.slice(r.end);
  out.set(p.path,enc.encode(script));
 }
 if(settings.sourceMovementEdits.some(e=>!before.some(p=>p.path===e.path)))throw Error('Source movement profile missing.');
 return out;
}
