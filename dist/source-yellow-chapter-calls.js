// Source-only reviewed chapter notification candidate. Do not expose as installed
// until native capacity and incoming-call regression have both passed.
import {sha256} from './sha256.js';
import {planYellowTrainerCapacity,reviewedYellowTrainerFlag} from './source-trainer-capacity.js';
const FIELD='src/field_control_avatar.c',EVENTS='data/event_scripts.s',CAMP='include/constants/pikayellow_campaign.h',SCRIPT='data/pokebacon_optional_chapter_calls.inc';
const reviewed=Object.freeze({
 [FIELD]:'0657499a6d884656f47cd5285faebb008efe5d21594ed94d1068009465566200',
 [EVENTS]:'49bc5338ac5753ae8584c808d6c87d3135e84b99b52b87a8ce55f96b449ae80f',
 'data/scripts/mom_savings.inc':'1b1fe7ff08d40eaeee52405c2789db88a78754bff41e081a1ceb815c161feec5',
 'include/regions.h':'bc715d17b6a51c726294449060d2f34b910c47a384e2c63e7043559342c40546',
 'src/scrcmd.c':'3c725d094ba87afd46ebfb922dbecbc7f5500abbb39bcebbfb9e40f8ab8bb915',
 'src/field_message_box.c':'3ae5db1d38e973b34b388d33827e2cd4f84a4786d86860fb41ead75c647a2c92',
 'src/data/pb_professor_phone.inc':'8982d00f39c1a794a6b68a695786581b6a205316e7ebecea2a0a0ba5d56e9168',
 'data/pikayellow/maps/PokemonTower_7F_Frlg/scripts.inc':'ec6006e3a5e54d2e6af47f30f47f09b3606ef21ac9ba357c23ecbc061bb862aa',
 'data/pikayellow/maps/SilphCo_11F_Frlg/scripts.inc':'f5db651a4869f315c68b3fde7f203a8688f346a7585e81336bbe7e27d4f88977',
 'src/post_battle_event_funcs.c':'17471f7cc6e87d0b3299d55c6f7aeba22e0149a309602a63b9e26095e71c52fe',
 'data/pikayellow/maps/ViridianCity_Mart_Frlg/scripts.inc':'c5ab271e95d493cd051be66d1741c3b4756f70feeeb144fcaae30e5bb49ba604',
});
const enc=new TextEncoder(),dec=new TextDecoder();
const check=(v,m)=>{if(!v)throw Error('Optional chapter call: '+m);};
const text=(files,p)=>dec.decode(files.get(p));
function replace(s,a,b){check(s.includes(a)&&s.indexOf(a)===s.lastIndexOf(a),'reviewed native anchor changed');return s.replace(a,()=>b);}
const caller=Object.freeze({elm:'FLAG_ENABLE_PROF_BIRCH_MATCH_CALL',oak:'FLAG_PY_STUDIO_PHONE_OAK'});
// Keep these expressions exactly aligned with the reviewed story windows.
// No arbitrary C or numeric flag input from a portable project.
const predicates=Object.freeze({
 fuji:'FlagGet(FLAG_PY_FRLG_RESCUED_MR_FUJI)',
 silphScene:'VarGet(VAR_PY_FRLG_MAP_SCENE_SILPH_CO_11F) == 1',
 silphDefeat:'HasTrainerBeenFought(TRAINER_PY_FRLG_BOSS_GIOVANNI_2)',
 league:'FlagGet(FLAG_SYS_GAME_CLEAR)',
});
const slots=Object.freeze([0xf74,0xf75]);
export const yellowChapterCallDefaults=(routeTrainerId,labTrainerId)=>[
 {id:'Route4',slot:0,caller:'elm',opens:['fuji'],closes:['silphScene','league'],trainerId:routeTrainerId,pages:[['ELM: Hey, {PLAYER}!'],['I just heard something','on the radio. Apparently,'],["someone's charging people",'to pass MT. MOON.'],["Maybe it's that YOUNGSTER",'with the famous RATTATA?'],['Haha! Anyway, keep an eye',"out if you're passing by."]]},
 {id:'OakLab',slot:1,caller:'oak',opens:['silphScene','silphDefeat'],closes:['league'],trainerId:labTrainerId,pages:[['OAK: Hello, {PLAYER}!'],['Some strange people are','hanging around my lab.'],['Come and see me when you','have a chance, will you?']]},
];
function validate(rows){
 check(Array.isArray(rows)&&rows.length>0&&rows.length<=slots.length,'choose one or two independently reviewed calls');
 const seen=new Set(),trainers=new Set(),usedSlots=new Set();
 for(const r of rows){
  check(r&&Object.keys(r).length===7&&/^[A-Za-z][A-Za-z0-9]{0,30}$/.test(r.id)&&!seen.has(r.id.toUpperCase())&&Object.hasOwn(caller,r.caller)&&Number.isInteger(r.slot)&&slots[r.slot]!==undefined&&!usedSlots.has(r.slot),'unknown or duplicate caller/scene');
  seen.add(r.id.toUpperCase());usedSlots.add(r.slot);check(reviewedYellowTrainerFlag(r.trainerId)!==null&&!trainers.has(r.trainerId),'choose a distinct reviewed extension trainer identifier');trainers.add(r.trainerId);
  for(const k of ['opens','closes'])check(Array.isArray(r[k])&&r[k].length<=4&&new Set(r[k]).size===r[k].length&&r[k].every(x=>Object.hasOwn(predicates,x)),'unknown or duplicate story condition');
  check(!r.opens.some(x=>r.closes.includes(x)),'opening and closing conditions conflict');
  check(Array.isArray(r.pages)&&r.pages.length>0&&r.pages.length<=8&&r.pages.every(p=>Array.isArray(p)&&p.length>=1&&p.length<=2&&p.every(l=>typeof l==='string'&&l.length>0&&l.replaceAll('{PLAYER}','WWWWWWW').length<=28&&/^[A-Za-z0-9 ',.:!?{}-]+$/.test(l)&&!l.replaceAll('{PLAYER}','').includes('{')&&!l.replaceAll('{PLAYER}','').includes('}'))),'use 1–2 safe text lines per page; no unreviewed custom controls');
 }
 return rows;
}
const stem=r=>'PBOptionalChapterCall_'+r.id;
const flag=r=>'FLAG_PB_OPTIONAL_CHAPTER_CALL_'+r.id.toUpperCase();
export function renderYellowChapterCalls(rows){
 validate(rows);
 const names=rows.map(r=>'extern const u8 '+stem(r)+'[];').join('\n');
 const branches=rows.map(r=>{
  const conditions=[`FlagGet(${caller[r.caller]})`,`!FlagGet(${flag(r)})`,`!HasTrainerBeenFought(${r.trainerId})`,...r.opens.map(x=>'('+predicates[x]+')'),...r.closes.map(x=>'!('+predicates[x]+')')];
  return '    if ('+conditions.join('\n        && ')+')\n    {\n        ScriptContext_SetupScript('+stem(r)+');\n        return TRUE;\n    }';
 });
 const c='#if IS_PIKAYELLOW\n'+names+'\nstatic bool8 PB_TryOptionalChapterCall(void)\n{\n    const u8 mapType = gMapHeader.mapType;\n    if (gSaveBlock3Ptr->challengeSettings.disableMatchCall\n        || !FlagGet(FLAG_HAS_MATCH_CALL) || !FlagGet(FLAG_SYS_POKENAV_GET)\n        || GetCurrentRegion() != REGION_KANTO\n        || FlagGet(FLAG_PY_FRLG_DEFEATED_ROCKETS_IN_WAREHOUSE)\n        || !IsFieldMessageBoxHidden() || IsMatchCallTaskActive()\n        || (mapType != MAP_TYPE_ROUTE && mapType != MAP_TYPE_OCEAN_ROUTE\n            && mapType != MAP_TYPE_CITY && mapType != MAP_TYPE_TOWN))\n        return FALSE;\n'+branches.join('\n')+'\n    return FALSE;\n}\n#endif\n';
 const asm=rows.map(r=>{
  const n=stem(r),lines=[];
  for(let pi=0;pi<r.pages.length;pi++)for(let li=0;li<r.pages[pi].length;li++){const last=li===r.pages[pi].length-1;const end=last?(pi===r.pages.length-1?'$':'\\p'):'\\n';lines.push('\t.string "'+r.pages[pi][li]+end+'"');}
  return n+'::\n\tlockall\n\tpokenavcall '+n+'_Text\n\twaitmessage\n\tdelay 30\n\tsetflag '+flag(r)+'\n\treleaseall\n\tend\n\n'+n+'_Text::\n'+lines.join('\n')+'\n';
 }).join('\n');
 return {c,asm,flags:rows.map(r=>'#define '+flag(r)+' 0x'+slots[r.slot].toString(16).toUpperCase()).join('\n')+'\n'};
}
export async function planYellowChapterCalls(original,engine,rows){
 const output=renderYellowChapterCalls(rows);
 for(const [p,h] of Object.entries(reviewed))check(original.get(p)&&await sha256(original.get(p))===h,'unreviewed source '+p);
 check(!original.has(SCRIPT),'a chapter-call source already exists');
 // Explicit full-tree audit of the two delivery bits. Generated #line offsets
 // are not save flags; all other hits require a new reviewed profile.
 for(const [p,b] of original){if(!/^(?:include|src|data|asm)\//.test(p)||!(/\.(?:c|h|s|inc|json|party)$/.test(p)))continue;let s=dec.decode(b);if(/^src\/data\/trainers[^/]*\.h$/.test(p))s=s.replace(/^\s*#line\s+\d+[^\n]*$/gm,'');check(!/\b(?:0x0*f7[45]|0*395[67])(?:[uUlL]{0,3})\b/i.test(s),'possible delivery flag collision in '+p);}
 // Use the exact same capacity guard. Generated call conditions still require
 // an actual trainer allocation/gameplay proof before any installation.
 const capacity=await planYellowTrainerCapacity(original,engine),files=new Map(capacity.files);
 const originalField=text(files,FIELD);
 let field=replace(originalField,'#include "rtc.h"\n#endif','#include "rtc.h"\n#include "regions.h"\n#endif');
 field=replace(field,'static bool8 TryStartStepBasedScript(struct MapPosition *position, u16 metatileBehavior, enum Direction direction)\n{',output.c+'\nstatic bool8 TryStartStepBasedScript(struct MapPosition *position, u16 metatileBehavior, enum Direction direction)\n{');
 field=replace(field,'    if (Mom_TryTriggerGiftCall() == TRUE)\n        return TRUE;\n#endif','    if (Mom_TryTriggerGiftCall() == TRUE)\n        return TRUE;\n#endif\n#if IS_PIKAYELLOW\n    if (!(gPlayerAvatar.flags & PLAYER_AVATAR_FLAG_FORCED_MOVE)\n        && !MetatileBehavior_IsForcedMovementTile(metatileBehavior)\n        && PB_TryOptionalChapterCall())\n        return TRUE;\n#endif');
 const event=replace(text(files,EVENTS),'\t.include "data/scripts/mom_savings.inc"','\t.include "data/scripts/mom_savings.inc"\n#if IS_PIKAYELLOW\n\t.include "'+SCRIPT+'"\n#endif');
 const camp=replace(text(files,CAMP),'#define FLAG_PY_STUDIO_PHONE_OAK 0xF73\n','#define FLAG_PY_STUDIO_PHONE_OAK 0xF73\n'+output.flags);
 for(const [p,s] of [[FIELD,field],[EVENTS,event],[CAMP,camp],[SCRIPT,output.asm]])files.set(p,enc.encode(s));
 return {files,changedPaths:[...new Set([...capacity.changedPaths,FIELD,EVENTS,CAMP,SCRIPT])],nativeProof:false,requiresActualTrainerAllocation:true};
}
