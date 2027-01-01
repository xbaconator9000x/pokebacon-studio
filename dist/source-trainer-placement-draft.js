// Unsaved trainer authoring drafts are device-local and never part of native export data.
// Scope by exact project and archive, so a replacement source cannot inherit an old draft.
const prefix='pokebacon:trainer-placement-draft:v1:';
const memory=new Map();
function key(project){const archive=project?.sourceEngine?.archiveId;return project?.id&&archive?prefix+JSON.stringify([project.id,archive]):null;}
function valid(x){return x?.version===1&&x.draft&&typeof x.draft.map==='string'&&typeof x.draft.class==='string'&&Array.isArray(x.draft.members)&&x.draft.members.length>=1&&x.draft.members.length<=6&&(x.editIndex===null||Number.isInteger(x.editIndex)&&x.editIndex>=0);}
export function readTrainerPlacementDraft(project,storage=globalThis.localStorage){const k=key(project);if(!k)return null;if(memory.has(k))return structuredClone(memory.get(k));try{const r=JSON.parse(storage?.getItem(k));return valid(r)?r:null;}catch{return null;}}
export function storeTrainerPlacementDraft(project,draft,editIndex,base,storage=globalThis.localStorage){const k=key(project);if(!k)return false;const r={version:1,draft:structuredClone(draft),editIndex,base};memory.set(k,r);try{storage.setItem(k,JSON.stringify(r));return true;}catch{return false;}}
export function clearTrainerPlacementDraft(project,storage=globalThis.localStorage){const k=key(project);if(!k)return;memory.delete(k);try{storage.removeItem(k);}catch{}}
