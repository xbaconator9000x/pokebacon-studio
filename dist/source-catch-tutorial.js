// Reviewed additive native catch demonstration for the combined R7 H&S engine.
// No native Wally/Old Man scripts, animations, sprites or save layout are replaced.
import {crc32} from './zip.js';
import {sourceMovementBlocks} from './source-map-movements.js';
import {inspectSourceDialogue} from './source-map-dialogue.js';
import {spritePNG} from './source-assets.js';
import {spriteViewPalette,mergeLayers} from './sprite-workbench.js';
const enc=new TextEncoder(),dec=new TextDecoder();
const MAP='data/maps/PalletTown_Frlg/map.json',CELLS='data/layouts/PalletTown_Frlg/map.bin',SCRIPT='data/pikayellow/maps/PalletTown_Frlg/scripts.inc';
const PNG='graphics/trainers/back_pics/studio_oak_tutorial.png';
const PINS={
 'src/battle_setup.c':[97638,0x7a81e1de],
 'include/battle_setup.h':[4561,0x99f75a8f],
 'src/battle_controller_wally.c':[15385,0xad4ca365],
 'src/reshow_battle_screen.c':[15532,0x8bd475d0],
 'src/battle_message.c':[218450,0x61a0547c],
 'src/battle_script_commands.c':[526484,0x6f8b8ada],
 'src/battle_util.c':[418461,0xfa414bdb],
 'include/constants/trainers.h':[29937,0x5eb882f0],
 'src/data/graphics/trainers.h':[77943,0x1e7ec3eb],
 'data/specials.inc':[26543,0xc2195a30],
 'include/constants/pikayellow_campaign.h':[65008,0xb2beee02],
 'src/event_data.c':[8141,0x1a7597b3],
 'data/pikayellow/reset_frlg.inc':[2502,0xca46dac9],
 [MAP]:[4203,0x9ea9ad75],
 'data/event_scripts.s':[141224,0xc5457d55],
 'include/constants/event_objects.h':[44794,0x89325f90],
 'data/layouts/layouts.json':[614564,0x6c4dd0c4],
 [CELLS]:[960,0xa8b2705b],
};
const same=(a,b)=>a&&b&&a.length===b.length&&a.every((v,i)=>v===b[i]);
function read(files,path){if(!files.has(path))throw Error('Missing reviewed source: '+path);return dec.decode(files.get(path));}
function reviewedTerrain(files){
 try{
  const map=JSON.parse(read(files,MAP)),b=files.get(CELLS)?.slice();
  if(!b||b.length!==960)return false;
  const cells=new DataView(b.buffer,b.byteOffset,b.byteLength);
  for(const [i,original]of [0x32a6,0x32a7].entries()){
   const at=(12+i)*2,value=cells.getUint16(at,true);
   if(value!==original&&value!==0x300d)return false;
   cells.setUint16(at,original,true);
   const below=(24+12+i)*2,oldBelow=0x32ae+i,nextBelow=cells.getUint16(below,true);
   if(nextBelow!==oldBelow&&nextBelow!==original)return false;
   cells.setUint16(below,oldBelow,true);
  }
  for(const [i,side]of ['Left','Right'].entries()){
   const rows=map.coord_events.filter(e=>e.script==='PalletTown_EventScript_OakTrigger'+side);
   if(rows.length!==1||rows[0].x!==12+i||![0,1].includes(rows[0].y))return false;
   rows[0].y=1;
  }
  const normalized=enc.encode(JSON.stringify(map,null,2)+'\n');
  return normalized.length===PINS[MAP][0]&&crc32(normalized)===PINS[MAP][1]&&crc32(b)===PINS[CELLS][1];
 }catch{return false;}
}
export function reviewedGrassTransition(cells){
 return cells instanceof DataView&&cells.byteLength===960&&[12,13].every((x,i)=>cells.getUint16(x*2,true)===0x300d&&cells.getUint16((24+x)*2,true)===0x32a6+i);
}
export function sourceCatchTutorialProfile(files,engine){
 if(!files||engine!=='pokeemerald'||files.has(PNG))return false;
 return Object.entries(PINS).every(([p,[len,crc]])=>!([MAP,CELLS].includes(p))?files.get(p)?.length===len&&crc32(files.get(p))===crc:true)
  &&reviewedTerrain(files)&&inspectSourceDialogue(files,engine).some(p=>p.path===SCRIPT);
}
export const STUDIO_CATCH_CUTSCENE_DEFAULTS=Object.freeze({warningHold:85,arrivalBeat:30,rustleBeat:12,standFrames:32,postCatchBeat:30,standBack:"Stand back, it's\nnot safe!"});
export function studioCatchCutscene(value){
 const r={...STUDIO_CATCH_CUTSCENE_DEFAULTS,...(value||{})};
 if(value!==undefined&&(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!Object.hasOwn(STUDIO_CATCH_CUTSCENE_DEFAULTS,k))))throw Error('Invalid cutscene controls.');
 for(const key of ['warningHold','arrivalBeat','rustleBeat','postCatchBeat'])if(!Number.isInteger(r[key])||r[key]<0||r[key]>180)throw Error('Use 0–180 frames for cutscene pauses.');
 if(!Number.isInteger(r.standFrames)||r.standFrames<16||r.standFrames>96||r.standFrames%16)throw Error('Pikachu stand duration must be 16–96 frames, in steps of 16.');
 const lines=typeof r.standBack==='string'?r.standBack.split('\n'):[];
 if(!lines.length||lines.length>2||lines.some(x=>!x.length||x.length>28||!/^[A-Za-z0-9 ,.!?':;-]+$/.test(x)))throw Error('Stand-back dialogue supports one or two plain-text lines of up to 28 characters.');
 return r;
}
export function validateSourceCatchTutorial(s){
 const r=s.sourceCatchTutorial;if(r===undefined)return;
 if(!r||!Object.keys(r).every(k=>['version','groupId','frameOrder','cutscene'].includes(k))||r.version!==1||typeof r.groupId!=='string'||!r.groupId.length||r.groupId.length>160||!Array.isArray(r.frameOrder)||r.frameOrder.length!==4||new Set(r.frameOrder).size!==4||r.frameOrder.some(n=>!Number.isInteger(n)||n<0||n>3))throw Error('Invalid catch tutorial selection or frame order.');
 studioCatchCutscene(r.cutscene);
}
const validBackFrame=f=>Array.isArray(f)&&f.length===4096&&f.every(n=>Number.isInteger(n)&&n>=0&&n<=15)&&f.some(n=>n!==0);
function committedBackLayers(project,g){
 const prefix='custom:'+g.id+':back:';
 return Object.entries(project.spriteStudio.drafts||{}).filter(([key])=>key.startsWith(prefix)).every(([key,d])=>{
  const index=key.slice(prefix.length);
  if(!/^[0-3]$/.test(index)||!d||d.width!==64||d.height!==64||!Array.isArray(d.layers)||d.layers.length<1||d.layers.length>8)return false;
  if(d.layers.some(l=>!l||!Array.isArray(l.pixels)||l.pixels.length!==4096||l.pixels.some(n=>!Number.isInteger(n)||n<0||n>15)))return false;
  // Sprite Workshop keeps saved, editable layer metadata for every frame.
  // Only stale/mismatching back-layer data is unsafe; unrelated views are not.
  return same(mergeLayers(d.layers,4096),g.views.back.frames[Number(index)]);
 });
}
export function tutorialSpriteGroups(project){return (project?.spriteStudio?.groups||[]).filter(g=>g.views?.back?.width===64&&g.views.back.height===64&&g.views.back.frames?.length===4&&g.views.back.frames.every(validBackFrame)&&committedBackLayers(project,g));}
export function tutorialSpriteSheet(project,r){
 const g=tutorialSpriteGroups(project).find(g=>g.id===r.groupId);
 if(!g)throw Error('Choose a finished trainer back sprite group containing four nonblank 64 × 64 frames; save any edited Back layers first.');
 const frames=r.frameOrder.map(i=>g.views.back.frames[i]);
 if(frames.some(f=>!Array.isArray(f)||f.length!==4096||f.some(n=>!Number.isInteger(n)||n<0||n>15)||!f.some(n=>n!==0)))throw Error('Four valid, nonblank 16-index back sprites are required.');
 return spritePNG(frames.flat(),64,256,spriteViewPalette(g,'back',false));
}
function one(src,anchor,replacement,label){
 const i=src.indexOf(anchor);if(i<0||src.indexOf(anchor,i+anchor.length)>=0)throw Error('Reviewed catch tutorial anchor unavailable: '+label);
 return src.slice(0,i)+replacement+src.slice(i+anchor.length);
}
function many(src,anchor,replacement,count,label){
 const rows=src.split(anchor);if(rows.length!==count+1)throw Error('Reviewed catch tutorial reference changed: '+label);
 return rows.join(replacement);
}
const patch=(out,path,fn)=>out.set(path,enc.encode(fn(read(out,path))));
const setupCode=
'// Studio scripted demonstration. Keep the real party outside the temporary battle.\n'+
'static EWRAM_DATA bool8 sStudioCatchTutorialActive = FALSE;\n'+
'static EWRAM_DATA struct Pokemon sStudioCatchParty[PARTY_SIZE] = {0};\n'+
'static EWRAM_DATA u8 sStudioCatchPartyCount = 0;\n'+
'\n'+
'bool8 IsStudioCatchTutorial(void)\n{\n    return sStudioCatchTutorialActive;\n}\n'+
'\n'+
'static void CB2_EndStudioCatchTutorial(void)\n{\n'+
'    memcpy(gPlayerParty, sStudioCatchParty, sizeof(sStudioCatchParty));\n'+
'    gPlayerPartyCount = sStudioCatchPartyCount;\n'+
'    sStudioCatchTutorialActive = FALSE;\n'+
'    memset(sStudioCatchParty, 0, sizeof(sStudioCatchParty));\n'+
'    sStudioCatchPartyCount = 0;\n'+
'    CB2_ReturnToFieldContinueScriptPlayMapMusic();\n}\n'+
'\n'+
'void StartStudioCatchTutorialBattle(void)\n{\n'+
'    u32 i;\n'+
'    memcpy(sStudioCatchParty, gPlayerParty, sizeof(sStudioCatchParty));\n'+
'    sStudioCatchPartyCount = gPlayerPartyCount;\n'+
'    ZeroPlayerPartyMons();\n'+
'    ZeroEnemyPartyMons();\n'+
'    CreateMonWithIVs(&gPlayerParty[0], SPECIES_BULBASAUR, 13, 0x1234, OTID_STRUCT_RANDOM_NO_SHINY, 10);\n'+
'    CreateMonWithIVs(&gEnemyParty[0], SPECIES_PIKACHU, 5, 0x5678, OTID_STRUCT_RANDOM_NO_SHINY, 10);\n'+
'    SetMonMoveSlot(&gPlayerParty[0], MOVE_LEECH_SEED, 0);\n'+
'    SetMonMoveSlot(&gPlayerParty[0], MOVE_VINE_WHIP, 1);\n'+
'    SetMonMoveSlot(&gPlayerParty[0], MOVE_POISON_POWDER, 2);\n'+
'    SetMonMoveSlot(&gPlayerParty[0], MOVE_SLEEP_POWDER, 3);\n'+
'    SetMonMoveSlot(&gEnemyParty[0], MOVE_GROWL, 0);\n'+
'    for (i = 1; i < MAX_MON_MOVES; i++)\n    {\n'+
'        SetMonMoveSlot(&gEnemyParty[0], MOVE_NONE, i);\n    }\n'+
'    gPlayerPartyCount = 1;\n'+
'    gEnemyPartyCount = 1;\n'+
'    sStudioCatchTutorialActive = TRUE;\n'+
'    LockPlayerFieldControls();\n'+
'    gMain.savedCallback = CB2_EndStudioCatchTutorial;\n'+
'    gBattleTypeFlags = BATTLE_TYPE_CATCH_TUTORIAL;\n'+
'    CreateBattleStartTask(B_TRANSITION_SLICE, 0);\n}\n\n';
// Reviewed blocking choreography; every coordinate-changing command is
// represented in this table so the same paths can be validated against map.bin.
const repeat=(move,n)=>Array(n).fill(move);
const movement=(label,steps)=>'\nPalletTown_Movement_Studio'+label+'::\n'+steps.map(a=>'\t'+a+'\n').join('')+'\tstep_end\n';
const sidePlan=(side,cutscene=STUDIO_CATCH_CUTSCENE_DEFAULTS)=>{
 const left=side==='Left',turn=left?'left':'right',px=left?12:13,rx=left?13:12;
 return {px,rx,retreat:[...repeat('walk_down',3),'face_up'],
  approach:[...approach[left?'OakEnterRight':'OakEnterLeft'].slice(0,-2),'face_'+turn],
  glance:['face_'+(left?'right':'left')],
  protect:['walk_up','walk_'+turn,'face_up'],
  reveal:['set_visible','jump_down',...repeat('delay_16',cutscene.standFrames/16)],
  charge:['walk_fast_down','face_'+turn],
  align:[...repeat('walk_left',left?1:2),'walk_down','walk_down'],
  oakLead:[...repeat('walk_down',10),...repeat('walk_right',5),'walk_in_place_faster_up'],
  playerLead:[...repeat('walk_left',left?1:2),...repeat('walk_down',11),...repeat('walk_right',4)]};
};
export function validateStudioCatchChoreography(cells,map,side,cutscene=STUDIO_CATCH_CUTSCENE_DEFAULTS){
 if(!['Left','Right'].includes(side)||cells.byteLength!==960)throw Error('Unsupported capture choreography terrain.');
 const plan=sidePlan(side,studioCatchCutscene(cutscene)),base=map.object_events.find(x=>x.local_id==='LOCALID_PALLET_PROF_OAK');
 if(!base||base.x!==10||base.y!==8)throw Error('Reviewed Oak spawn changed.');
 let player=[plan.px,0],oak=[base.x,base.y],pikachu=null;
 const points=[],key=p=>p?.join(',');const move=(p,step)=>{
  if(!p)return p;const a=/^(?:walk(?:_fast)?|jump)_(up|down|left|right)$/.exec(step||'');if(!a)return p;
  const d={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]}[a[1]],q=[p[0]+d[0],p[1]+d[1]];
  if(q[0]<0||q[0]>=24||q[1]<0||q[1]>=20)throw Error('Capture choreography leaves Pallet Town.');
  const b=cells.getUint16((q[1]*24+q[0])*2,true);if(b&0xC00||(b>>>12)!==3)throw Error('Capture choreography enters an obstructed or wrong-elevation tile at '+q.join(','));
  return q;
 };
 const tick=(phase,ps,os,ks)=>{
  const old=[player,oak,pikachu],next=[move(player,ps),move(oak,os),move(pikachu,ks)],active=next.filter(Boolean);
  if(new Set(active.map(key)).size!==active.length)throw Error('Capture choreography overlaps actors in '+phase+'.');
  for(let i=0;i<3;i++)for(let j=i+1;j<3;j++)if(old[i]&&old[j]&&key(old[i])===key(next[j])&&key(old[j])===key(next[i]))throw Error('Capture choreography swaps actors in '+phase+'.');
  [player,oak,pikachu]=next;points.push({phase,player:[...player],oak:[...oak],pikachu:pikachu&&[...pikachu],actions:[ps,os,ks].map(x=>x||'').filter(Boolean)});
 };
 for(const v of plan.retreat)tick('retreat',v);
 for(const v of plan.approach)tick('approach',null,v);
 for(const v of plan.glance)tick('warning',v);
 tick('warning');
 tick('rustle','face_up','face_up');
 tick('exclaim',null,'emote_exclamation_mark');
 pikachu=[plan.rx,0];
 for(const v of plan.reveal)tick('reveal',null,null,v);
 for(const v of plan.protect)tick('protect',null,v);
 for(const v of plan.charge)tick('charge',null,null,v);
 if(key(oak)!==plan.px+',2'||key(player)!==plan.px+',3'||key(pikachu)!==plan.rx+',2')throw Error('Unexpected catch stage positions.');
 pikachu=null;
 for(const v of plan.align)tick('align',null,v);
 for(let i=0;i<Math.max(plan.oakLead.length,plan.playerLead.length);i++)tick('lead',plan.playerLead[i],plan.oakLead[i]);
 if(key(oak)!=='16,14'||key(player)!=='15,14')throw Error('Capture choreography does not reach reviewed lab approach.');
 return points;
}
const buildActorScripts=cutscene=>{
 let script='\nPalletTown_Text_StudioStandBack::\n\t.string '+JSON.stringify(cutscene.standBack+'$')+'\n';
 script+=movement('Retreat',sidePlan('Left').retreat)+movement('LookNorth',['face_up']);
 for(const side of ['Left','Right']){
  const p=sidePlan(side,cutscene);
  script+='\nPalletTown_EventScript_StudioApproach'+side+'::\n\tapplymovement LOCALID_PALLET_PROF_OAK, PalletTown_Movement_StudioApproach'+side+'\n\twaitmovement 0\n\tapplymovement LOCALID_PLAYER, PalletTown_Movement_StudioGlance'+side+'\n\twaitmovement 0\n\treturn\n';
  script+='\nPalletTown_EventScript_StudioRustle'+side+'::\n'+
   '\tsetobjectxyperm LOCALID_PALLET_STUDIO_PIKACHU, '+p.rx+', 0\n'+
   '\taddobject LOCALID_PALLET_STUDIO_PIKACHU\n'+
   '\tsetfieldeffectargument 0, '+(p.rx+7)+'\n\tsetfieldeffectargument 1, 7\n\tsetfieldeffectargument 2, 3\n\tsetfieldeffectargument 3, 2\n\tdofieldeffect FLDEFF_JUMP_TALL_GRASS\n\treturn\n';
  script+='\nPalletTown_EventScript_StudioProtect'+side+'::\n\tapplymovement LOCALID_PALLET_PROF_OAK, PalletTown_Movement_StudioProtect'+side+'\n\twaitmovement 0\n\treturn\n';
  for(const phase of ['Reveal','Charge'])script+='\nPalletTown_EventScript_Studio'+phase+side+'::\n\tapplymovement LOCALID_PALLET_STUDIO_PIKACHU, PalletTown_Movement_Studio'+phase+side+'\n\twaitmovement 0\n\treturn\n';
  script+='\nPalletTown_EventScript_StudioLead'+side+'::\n\tapplymovement LOCALID_PALLET_PROF_OAK, PalletTown_Movement_StudioAlign'+side+'\n\twaitmovement 0\n\tapplymovement LOCALID_PALLET_PROF_OAK, PalletTown_Movement_StudioOakLead'+side+'\n\tapplymovement LOCALID_PLAYER, PalletTown_Movement_StudioPlayerLead'+side+'\n\twaitmovement 0\n\treturn\n';
  script+=movement('Approach'+side,p.approach)+movement('Glance'+side,p.glance)+movement('Protect'+side,p.protect)+movement('Reveal'+side,p.reveal)+movement('Charge'+side,p.charge)+movement('Align'+side,p.align)+movement('OakLead'+side,p.oakLead)+movement('PlayerLead'+side,p.playerLead);
 }
 return script+'\nPalletTown_EventScript_StudioCatchAbort::\n\tremoveobject LOCALID_PALLET_PROF_OAK\n\tsetflag FLAG_PY_FRLG_HIDE_OAK_IN_PALLET_TOWN\n\treleaseall\n\tend\n';
};
const catchHook=cutscene=>
'\tcall_if_eq VAR_TEMP_1, 0, PalletTown_EventScript_StudioRustleLeft\n'+
'\tcall_if_eq VAR_TEMP_1, 1, PalletTown_EventScript_StudioRustleRight\n'+
'\tapplymovement LOCALID_PLAYER, PalletTown_Movement_StudioLookNorth\n\tapplymovement LOCALID_PALLET_PROF_OAK, PalletTown_Movement_StudioLookNorth\n\twaitmovement 0\n\tplayse SE_PIN\n\tapplymovement LOCALID_PALLET_PROF_OAK, Common_Movement_ExclamationMark\n\twaitmovement 0\n'+
'\twaitfieldeffect FLDEFF_JUMP_TALL_GRASS\n\tdelay '+cutscene.rustleBeat+'\n'+
'\tcall_if_eq VAR_TEMP_1, 0, PalletTown_EventScript_StudioRevealLeft\n'+
'\tcall_if_eq VAR_TEMP_1, 1, PalletTown_EventScript_StudioRevealRight\n'+
'\tcall_if_eq VAR_TEMP_1, 0, PalletTown_EventScript_StudioProtectLeft\n'+
'\tcall_if_eq VAR_TEMP_1, 1, PalletTown_EventScript_StudioProtectRight\n'+
'\tmsgbox PalletTown_Text_StudioStandBack\n\tclosemessage\n'+
'\tcall_if_eq VAR_TEMP_1, 0, PalletTown_EventScript_StudioChargeLeft\n'+
'\tcall_if_eq VAR_TEMP_1, 1, PalletTown_EventScript_StudioChargeRight\n'+
'\tplaymoncry SPECIES_PIKACHU, CRY_MODE_NORMAL\n\twaitmoncry\n'+
'\tsetflag FLAG_PY_FRLG_HIDE_STUDIO_PIKACHU\n'+
'\tspecial StartStudioCatchTutorialBattle\n\twaitstate\n'+
'\tremoveobject LOCALID_PALLET_STUDIO_PIKACHU\n'+
'\tspecialvar VAR_RESULT, GetBattleOutcome\n'+
'\tgoto_if_ne VAR_RESULT, B_OUTCOME_CAUGHT, PalletTown_EventScript_StudioCatchAbort\n';
const approach={
 OakEnterLeft:['walk_up','walk_up','walk_right','walk_up','walk_up','walk_right','walk_up','walk_up','walk_up'],
 OakEnterRight:['walk_right','walk_up','walk_up','walk_right','walk_up','walk_up','walk_right','walk_up','walk_up','walk_up'],
 OakWalkToLabLeft:['walk_down','walk_down','walk_to_lab','walk_right','walk_in_place_faster_up'],
 OakWalkToLabRight:['walk_down','walk_down','walk_left','walk_to_lab','walk_right','walk_in_place_faster_up'],
 PlayerWalkToLabLeft:['walk_down','walk_down','walk_down','walk_to_lab'],
 PlayerWalkToLabRight:['walk_down','walk_down','walk_down','walk_left','walk_to_lab'],
};
export function catchTutorialPrerequisites(files){
 if(!reviewedTerrain(files))throw Error('The early map differs beyond the four reviewed grass/path cells and coordinate triggers.');
 const map=JSON.parse(read(files,MAP)),b=files.get(CELLS);
 if(!b||b.length!==960||map.layout!=='LAYOUT_PALLET_TOWN'||map.id!=='MAP_PALLET_TOWN')throw Error('Unexpected Pallet Town map or layout.');
 const cells=new DataView(b.buffer,b.byteOffset,b.byteLength);
 if(!reviewedGrassTransition(cells))throw Error('Paint the two northern grass cells and move their original path-edge tiles one row south. Keep collision clear and elevation 3 (four cells total).');
 for(const [i,side]of ['Left','Right'].entries()){
  const rows=map.coord_events.filter(e=>e.script==='PalletTown_EventScript_OakTrigger'+side);
  if(rows.length!==1||rows[0].x!==12+i||rows[0].y!==0||rows[0].elevation!==3||rows[0].var!=='VAR_PY_FRLG_MAP_SCENE_PALLET_TOWN_OAK'||String(rows[0].var_value)!=='0')throw Error('Move both original Oak grass triggers north to y0 without changing their conditions.');
 }
 const steps=sourceMovementBlocks(read(files,SCRIPT));
 for(const [label,expected]of Object.entries(approach)){
  const r=steps.find(x=>x.label==='PalletTown_Movement_'+label);
  if(!r||!same(r.steps,expected))throw Error('Adjust one-tile Oak and player movement offset first: '+label);
 }
 if(map.object_events.some(x=>x.local_id==='LOCALID_PALLET_STUDIO_PIKACHU'||(x.x===12||x.x===13)&&x.y===0))throw Error('Tutorial actor position or identifier already occupied.');
 for(const side of ['Left','Right'])validateStudioCatchChoreography(cells,map,side);
 return map;
}
export function sourceCatchSceneScript(source,cutsceneValue){
  let x=source;const cutscene=studioCatchCutscene(cutsceneValue);
  x=one(x,'\tmessage PalletTown_Text_OakDontGoOut\n\twaitmessage\n\tdelay 85\n','\tmessage PalletTown_Text_OakDontGoOut\n\twaitmessage\n\tdelay '+cutscene.warningHold+'\n','warning hold');
  x=one(x,'\taddobject LOCALID_PALLET_PROF_OAK\n\tcall_if_eq VAR_TEMP_1, 0, PalletTown_EventScript_OakEnterLeft\n\tcall_if_eq VAR_TEMP_1, 1, PalletTown_EventScript_OakEnterRight\n','\tapplymovement LOCALID_PLAYER, PalletTown_Movement_StudioRetreat\n\twaitmovement 0\n\taddobject LOCALID_PALLET_PROF_OAK\n\tcall_if_eq VAR_TEMP_1, 0, PalletTown_EventScript_StudioApproachLeft\n\tcall_if_eq VAR_TEMP_1, 1, PalletTown_EventScript_StudioApproachRight\n','safe opposite-column approach');
  x=one(x,'\tdelay 30\n\tmsgbox PalletTown_Text_OakGrassUnsafeNeedMon\n','\tmessage PalletTown_Text_StudioWarning\n\twaitmessage\n\tdelay '+cutscene.arrivalBeat+'\n\tclosemessage\n'+catchHook(cutscene)+'\tmsgbox PalletTown_Text_OakGrassUnsafeNeedMon\n','warning, interrupted capture, post-encounter text');
  x=one(x,'\tclosemessage\n\tdelay 30\n\tcall_if_eq VAR_TEMP_1, 0, PalletTown_EventScript_OakLeadPlayerToLabLeft\n\tcall_if_eq VAR_TEMP_1, 1, PalletTown_EventScript_OakLeadPlayerToLabRight\n','\tclosemessage\n\tdelay '+cutscene.postCatchBeat+'\n\tcall_if_eq VAR_TEMP_1, 0, PalletTown_EventScript_StudioLeadLeft\n\tcall_if_eq VAR_TEMP_1, 1, PalletTown_EventScript_StudioLeadRight\n','safe staged original lab approach');
  // Split the existing reviewed grass-warning page from the private
  // project-authored dialogue. A preceding close-call page remains after capture.
  const label='PalletTown_Text_OakGrassUnsafeNeedMon::\n';
  const block=/PalletTown_Text_OakGrassUnsafeNeedMon::\n((?:\t.string "[^"\n]*"\n)+)/.exec(x);
  if(!block)throw Error('Reviewed catch tutorial anchor unavailable: warning dialogue');
  const body=[...block[1].matchAll(/\t.string "([^"\n]*)"/g)].map(m=>m[1]).join('');
  if(!body.endsWith('$'))throw Error('Reviewed catch tutorial warning terminator changed.');
  const pages=body.slice(0,-1).split('\\p'),matches=pages.map((page,index)=>({page,index})).filter(({page})=>/\bwild\b/i.test(page.replace(/\\[nl]/g,' '))&&/tall\s+grass/i.test(page.replace(/\\[nl]/g,' ')));
  if(matches.length!==1||pages.length<2)throw Error('Reviewed catch tutorial warning page boundary changed.');
  const warning=matches[0].page,post=pages.filter((p,i)=>i!==matches[0].index).join('\\p');
  x=one(x,block[0],label+'\t.string "'+post+'$"\n\nPalletTown_Text_StudioWarning::\n\t.string "'+warning+'$"\n','split warning from post-catch dialogue');
  return x+buildActorScripts(cutscene);
}
export function applySourceCatchTutorial(original,files,engine,s,project){
 validateSourceCatchTutorial(s);
 const r=s.sourceCatchTutorial;if(r===undefined)return files;
 if(!sourceCatchTutorialProfile(original,engine))throw Error('This catching tutorial is restricted to the exact reviewed combined campaign source.');
 // Never overwrite conflicting advanced/source features. The map and movements
 // may be changed by their own existing reviewed tools.
 for(const p of Object.keys(PINS))if(![MAP,CELLS].includes(p)&&!same(original.get(p),files.get(p)))throw Error('Catch tutorial conflicts with another source edit: '+p);
 if(!inspectSourceDialogue(files,engine).some(p=>p.path===SCRIPT)||files.has(PNG))throw Error('Reviewed early campaign script has changed or tutorial art path is occupied.');
 const map=catchTutorialPrerequisites(files),art=tutorialSpriteSheet(project,r),out=new Map(files);
 patch(out,'include/battle_setup.h',x=>one(x,'void StartWallyTutorialBattle(void);','void StartWallyTutorialBattle(void);\nvoid StartStudioCatchTutorialBattle(void);\nbool8 IsStudioCatchTutorial(void);','public declarations'));
 patch(out,'src/battle_setup.c',x=>one(one(x,'#include "constants/items.h"','#include "constants/items.h"\n#include "constants/moves.h"\n#include "pokemon.h"','native moves include'),'// Initiates battle where Wally catches Ralts',setupCode+'// Initiates battle where Wally catches Ralts','native tutorial insert'));
 patch(out,'src/battle_controller_wally.c',x=>{
  x=many(x,'TRAINER_PIC_BACK_WALLY','(IsStudioCatchTutorial() ? TRAINER_PIC_BACK_STUDIO_OAK : TRAINER_PIC_BACK_WALLY)',4,'trainer back reference');
  x=one(x,'    case 1:\n        if (--gBattleStruct->wallyWaitFrames == 0)\n        {\n            PlaySE(SE_SELECT);\n            BtlController_EmitTwoReturnValues(battler, B_COMM_TO_ENGINE, B_ACTION_USE_MOVE, 0);\n            BtlController_Complete(battler);\n            gBattleStruct->wallyBattleState++;','    case 1:\n        if (--gBattleStruct->wallyWaitFrames == 0)\n        {\n            PlaySE(SE_SELECT);\n            BtlController_EmitTwoReturnValues(battler, B_COMM_TO_ENGINE, B_ACTION_USE_MOVE, 0);\n            BtlController_Complete(battler);\n            gBattleStruct->wallyBattleState += IsStudioCatchTutorial() ? 2 : 1;','only one move before throw');
  x=one(x,'        InitMoveSelectionsVarsAndStrings(battler);','        if (IsStudioCatchTutorial()) gMoveSelectionCursor[battler] = 3;\n        InitMoveSelectionsVarsAndStrings(battler);','select native Sleep Powder slot');
  x=one(x,'B_ACTION_EXEC_SCRIPT, 0x100);','B_ACTION_EXEC_SCRIPT, IsStudioCatchTutorial() ? 0x103 : 0x100);','execute Sleep Powder only in Studio demonstration');
  return one(x,'BattleStringExpandPlaceholdersToDisplayedString(gText_WhatWillWallyDo);','BattleStringExpandPlaceholdersToDisplayedString(IsStudioCatchTutorial() ? COMPOUND_STRING("What will\\nOAK do?") : gText_WhatWillWallyDo);','actor prompt');
 });
 patch(out,'src/reshow_battle_screen.c',x=>one(x,'#define CATCH_TUTORIAL_TRAINER_PIC_BACK (IS_FRLG ? TRAINER_PIC_BACK_OLD_MAN : TRAINER_PIC_BACK_WALLY)','#include "battle_setup.h"\n#define CATCH_TUTORIAL_TRAINER_PIC_BACK (IsStudioCatchTutorial() ? TRAINER_PIC_BACK_STUDIO_OAK : IS_FRLG ? TRAINER_PIC_BACK_OLD_MAN : TRAINER_PIC_BACK_WALLY)','reshow actor'));
 patch(out,'src/battle_message.c',x=>{
  x=one(x,'const u8 gText_WhatWillWallyDo[]','static const u8 sText_StudioOakUsedItem[] = _("OAK used {B_LAST_ITEM}!");\nstatic const u8 sText_StudioOakThrowBall[] = _("Now, a Poké Ball!");\nconst u8 gText_WhatWillWallyDo[]','static actor messages');
  return one(x,'stringPtr = gBattleStringsTable[stringID];','if (IsStudioCatchTutorial() && stringID == STRINGID_WALLYUSEDITEM)\n                stringPtr = sText_StudioOakUsedItem;\n            else if (IsStudioCatchTutorial() && stringID == STRINGID_YOUTHROWABALLNOWRIGHT)\n                stringPtr = sText_StudioOakThrowBall;\n            else\n                stringPtr = gBattleStringsTable[stringID];','actor item prompt');
 });
 patch(out,'src/battle_script_commands.c',x=>one(x,'    if (ShouldSkipFRLGAccuracyCheck()\n','    if ((IsStudioCatchTutorial() && gCurrentMove == MOVE_SLEEP_POWDER && IsOnPlayerSide(gBattlerAttacker))\n     || ShouldSkipFRLGAccuracyCheck()\n','scripted accuracy'));
 patch(out,'include/constants/trainers.h',x=>one(x,'    TRAINER_PIC_COUNT,\n','    TRAINER_PIC_BACK_STUDIO_OAK,\n    TRAINER_PIC_COUNT,\n','append trainer without shifting existing IDs'));
 patch(out,'src/data/graphics/trainers.h',x=>{
  x=one(x,'const u8 gTrainerBackPic_SilverHns[] = INCBIN_U8("graphics/trainers/back_pics/silver_hns.4bpp");','const u8 gTrainerBackPic_SilverHns[] = INCBIN_U8("graphics/trainers/back_pics/silver_hns.4bpp");\nconst u8 gTrainerBackPic_StudioOak[] = INCBIN_U8("graphics/trainers/back_pics/studio_oak_tutorial.4bpp");\nconst u16 gTrainerBackPicPalette_StudioOak[] = INCBIN_U16("graphics/trainers/back_pics/studio_oak_tutorial.gbapal");','new trainer assets');
  return one(x,'    TRAINER_BACK_SPRITE(TRAINER_PIC_BACK_SILVER_HNS, 4, gTrainerBackPic_SilverHns, gTrainerBackPicPalette_SilverHns, sBackAnims_Hoenn),','    TRAINER_BACK_SPRITE(TRAINER_PIC_BACK_SILVER_HNS, 4, gTrainerBackPic_SilverHns, gTrainerBackPicPalette_SilverHns, sBackAnims_Hoenn),\n    TRAINER_BACK_SPRITE(TRAINER_PIC_BACK_STUDIO_OAK, 4, gTrainerBackPic_StudioOak, gTrainerBackPicPalette_StudioOak, sBackAnims_Hoenn),','new trainer entry');
 });
 patch(out,'data/specials.inc',x=>x+'\n\tdef_special StartStudioCatchTutorialBattle\n');
 patch(out,'include/constants/pikayellow_campaign.h',x=>one(x,'#define FLAG_PY_FRLG_SYS_POKEMON_GET 0xBFB','#define FLAG_PY_FRLG_SYS_POKEMON_GET 0xBFB\n#define FLAG_PY_FRLG_HIDE_STUDIO_PIKACHU 0xBFC','one previously unallocated flag within existing sidecar byte'));
 patch(out,'src/event_data.c',x=>one(x,'id <= FLAG_PY_FRLG_SYS_POKEMON_GET','id <= FLAG_PY_FRLG_HIDE_STUDIO_PIKACHU','flag within unchanged storage'));
 patch(out,'data/pikayellow/reset_frlg.inc',x=>one(x,'\tsetflag FLAG_PY_FRLG_HIDE_OAK_IN_PALLET_TOWN','\tsetflag FLAG_PY_FRLG_HIDE_OAK_IN_PALLET_TOWN\n\tsetflag FLAG_PY_FRLG_HIDE_STUDIO_PIKACHU','initially hide actor'));
 // Only the compiled early campaign script gets the insertion. Post-encounter
 // dialogue and movement edits are applied by the existing tools first.
 patch(out,SCRIPT,x=>sourceCatchSceneScript(x,r.cutscene));
 map.object_events.push({local_id:'LOCALID_PALLET_STUDIO_PIKACHU',type:'object',graphics_id:'OBJ_EVENT_GFX_PIKACHU_FRLG',x:13,y:0,elevation:3,movement_type:'MOVEMENT_TYPE_INVISIBLE',movement_range_x:0,movement_range_y:0,trainer_type:'TRAINER_TYPE_NONE',trainer_sight_or_berry_tree_id:'0',script:'0x0',flag:'FLAG_PY_FRLG_HIDE_STUDIO_PIKACHU'});
 out.set(MAP,enc.encode(JSON.stringify(map,null,2)+'\n'));out.set(PNG,art);
 return out;
}
