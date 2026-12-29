// Reviewed authored talk events, installed as new native objects. No replacement
// of existing story objects, arbitrary script code, or native binary hooks.
import {sha256Small} from './sha256.js';
import {sourceMapView,sourceMapWalkingCatalogue,blockCollision,blockElevation,blockMetatile} from './decomp-project.js';
import {wrapDialogue} from './world-model.js';
import {validateDialogueText} from './source-map-dialogue.js';
import {readFieldDialogueMetrics,assertFieldDialogueLayout} from './native-dialogue-composer.js';
import {validateMugshot} from './dialogue-mugshot.js';
const PINS={
 'data/event_scripts.s':'c54854d7a55f6b9c2a2e56e924fd81d1c80b4926b75efb83e71d8270304b51e9',
 'include/constants/event_objects.h':'41ce758e8a271d03a54a1537f6e53edacd1fcdd3b8b2051ec067c352fa40cd6d',
 'include/constants/global.h':'cd0ccc5434b637438e697d1a4abcb0436b30d01503ad5a93e8428c82856cd21e'
};
export const AUTHORED_NPC_REVIEW_PATHS=Object.keys(PINS);
export const AUTHORED_NPC_MAPS=['PalletTown_Frlg','PalletTown_ProfessorOaksLab_Frlg'];
export const AUTHORED_NPC_GRAPHICS=[['OBJ_EVENT_GFX_WOMAN_1_FRLG','Woman'],['OBJ_EVENT_GFX_FAT_MAN_FRLG','Man'],['OBJ_EVENT_GFX_SCIENTIST','Scientist'],['OBJ_EVENT_GFX_WORKER_F','Worker']];
const enc=new TextEncoder(),dec=new TextDecoder(),text=(f,p)=>dec.decode(f.get(p)||new Uint8Array()),nat=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b;
const mapPath=n=>'data/maps/'+n+'/map.json',scriptPath=n=>'data/pikayellow/maps/'+n+'/scripts.inc';
export function authoredNpcCapability(files,engine){
 try{return engine==='pokeemerald'&&Object.entries(PINS).every(([p,h])=>files.has(p)&&sha256Small(files.get(p))===h)&&AUTHORED_NPC_MAPS.some(n=>files.has(mapPath(n))&&files.has(scriptPath(n))&&sourceMapView(files,n).owners.length===1);}catch{return false;}
}
function authoredTalk(project,marker){
 const r=marker?.runtime;
 if(marker?.kind!=='event'||marker.rom||r?.action!=='sequence'||r.trigger!=='interact'||r.enabled!==true||r.once===true||r.onceFlag||r.itemAppearance||!Array.isArray(r.steps)||r.steps.length<1||r.steps.length>8||r.steps.some(s=>!s||s.type!=='say'||typeof s.text!=='string'||Object.keys(s).some(k=>!['type','text','mugshot'].includes(k))))throw Error('Choose an enabled repeatable interact event with 1–8 Show dialogue actions only.');
 if(!r.steps.some(s=>s.mugshot))throw Error('Choose at least one drawn dialogue mugshot in the event.');
 for(const s of r.steps){wrapDialogue(s.text);if(s.mugshot)validateMugshot(project,s.mugshot);}
 return r.steps;
}
export function authoredNpcEvents(project){
 return (project.maps||[]).flatMap(m=>(m.markers||[]).flatMap(n=>{try{const steps=authoredTalk(project,n);return [{mapId:m.id,eventId:n.id,title:n.title||'Talk event',mapName:m.name||m.title||'Map',steps}];}catch{return [];}}));
}
export function validateAuthoredNpcBindings(s){
 const rows=s.sourceNativeDialogueNpcs;if(rows===undefined)return;
 if(!Array.isArray(rows)||rows.length<1||rows.length>4)throw Error('Choose 1–4 native dialogue NPCs.');
 const locations=new Set(),events=new Set();
 for(const b of rows){
  if(!b||Object.keys(b).length!==6||Object.keys(b).some(k=>!['map','x','y','graphics','mapId','eventId'].includes(k))||!AUTHORED_NPC_MAPS.includes(b.map)||!nat(b.x,0,511)||!nat(b.y,0,511)||!AUTHORED_NPC_GRAPHICS.some(g=>g[0]===b.graphics)||!['mapId','eventId'].every(k=>typeof b[k]==='string'&&b[k].length>0&&b[k].length<=140))throw Error('Invalid reviewed native dialogue NPC binding.');
  const where=b.map+':'+b.x+':'+b.y,id=b.mapId+':'+b.eventId;if(locations.has(where)||events.has(id))throw Error('Choose separate NPC cells and authored events.');locations.add(where);events.add(id);
 }
}
function dialogueRaw(s,charmap,metrics){
 const raw=wrapDialogue(s.text);validateDialogueText(raw,charmap);const layout=assertFieldDialogueLayout(raw,metrics);if(!layout.metricsAvailable||layout.unknown.length)throw Error('Native dialogue layout cannot be verified. Use ordinary text and known line/page controls.');return raw;
}
function checkedMap(f,n){
 const p=mapPath(n),j=JSON.parse(text(f,p)),v=sourceMapView(f,n),cat=sourceMapWalkingCatalogue(f,n);
 if(v.owners.length!==1||j.shared_events_map||j.shared_scripts_map||j.object_events_no_include||!['object_events','warp_events','coord_events','bg_events'].every(k=>Array.isArray(j[k])&&j[k].every(q=>q&&nat(q.x,0,v.width-1)&&nat(q.y,0,v.height-1))))throw Error('Only an independently owned reviewed native map is supported.');
 return {p,j,v,cat};
}
function position(m,x,y){
 if(!nat(x,0,m.v.width-1)||!nat(y,0,m.v.height-1))return null;
 const b=m.v.blocks[y*m.v.width+x],attr=m.cat.get(blockMetatile(b)),el=blockElevation(b);
 if(!nat(el,1,15)||blockCollision(b)!==0||attr?.behavior!==0)return null;
 if(['warp_events','coord_events','bg_events'].some(k=>m.j[k].some(q=>q.x===x&&q.y===y)))return null;
 if(m.j.object_events.some(q=>Math.abs(q.x-x)<=(Number(q.movement_range_x)||0)&&Math.abs(q.y-y)<=(Number(q.movement_range_y)||0)))return null;
 return el;
}
export function applyAuthoredDialogueNpcs(out,original,engine,project,bindings,appendArt){
 if(!bindings?.length)return;
 validateAuthoredNpcBindings({sourceNativeDialogueNpcs:bindings});
 if(!authoredNpcCapability(original,engine)||!authoredNpcCapability(out,engine))throw Error('No reviewed native authored-dialogue map capability for this source.');
 const charmap=text(original,'charmap.txt'),metrics=readFieldDialogueMetrics(original);if(!metrics)throw Error('Native dialogue font unavailable.');
 const nativeCap=Number(/^\s*#define[ \t]+OBJECT_EVENT_TEMPLATES_COUNT[ \t]+(\d+)/m.exec(text(original,'include/constants/global.h'))?.[1]);
 if(!nat(nativeCap,1,254))throw Error('Native object capacity unavailable.');
 const maps=new Map();
 for(const b of bindings){
  const marker=project.maps?.find(m=>m.id===b.mapId)?.markers?.find(n=>n.id===b.eventId),steps=authoredTalk(project,marker);
  const m=maps.get(b.map)||checkedMap(out,b.map);maps.set(b.map,m);
  const el=position(m,b.x,b.y);if(!el||![[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>position(m,b.x+dx,b.y+dy)===el))throw Error('Choose a free ordinary walkable tile and leave a clear adjacent approach. Do not cover a native event or roaming range.');
  if(m.j.object_events.length>=nativeCap)throw Error('Native object capacity reached.');
  const p=scriptPath(b.map),include=text(original,'data/event_scripts.s');
  if(!original.has(p)||!out.has(p)||include.split(/\r?\n/).filter(l=>l.trim()==='.include "'+p+'"').length!==1)throw Error('Map script include not uniquely reviewed.');
  if(!new RegExp('^\\s*#define[ \\t]+'+b.graphics+'[ \\t]+\\S+','m').test(text(original,'include/constants/event_objects.h')))throw Error('Native actor graphics unavailable.');
  const label='PBDialogueNPC_'+b.map+'_'+m.j.object_events.length,old=text(out,p);
  if(old.includes(label+'::')||old.includes(label+'_Text_'))throw Error('Generated native dialogue label already exists.');
  let script='\n'+label+'::\n\tlock\n\tfaceplayer\n',strings='';
  for(const [i,s]of steps.entries()){
   const name=label+'_Text_'+i,raw=dialogueRaw(s,charmap,metrics);
   if(s.mugshot){const index=appendArt(s.mugshot,p,name);script+='\tspecial PBShowDialogueMugshot'+index+'\n';}else script+='\tspecial PBHideDialogueMugshot\n';
   script+='\tmsgbox '+name+', MSGBOX_DEFAULT\n\tspecial PBHideDialogueMugshot\n\tclosemessage\n';
   strings+='\n'+name+'::\n\t.string "'+raw+'$"\n';
  }
  script+='\trelease\n\tend\n'+strings;out.set(p,enc.encode(old+script));
  m.j.object_events.push({type:'object',graphics_id:b.graphics,x:b.x,y:b.y,elevation:el,movement_type:'MOVEMENT_TYPE_FACE_DOWN',movement_range_x:0,movement_range_y:0,trainer_type:'TRAINER_TYPE_NONE',trainer_sight_or_berry_tree_id:'0',script:label,flag:'0'});
 }
 for(const m of maps.values())out.set(m.p,enc.encode(JSON.stringify(m.j,null,2)+'\n'));
}
