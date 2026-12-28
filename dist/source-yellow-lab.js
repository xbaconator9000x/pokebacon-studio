// Reviewed single-ball Yellow opening for the already authored catch scene.
// The native SaveBlock3 layout, original object IDs and first rival routing stay intact.
import {crc32} from './zip.js';
import {inspectSourceDialogue,validateDialogueText} from './source-map-dialogue.js';
import {sourceCatchTutorialProfile} from './source-catch-tutorial.js';
const enc=new TextEncoder(),dec=new TextDecoder();
const MAP='data/maps/PalletTown_ProfessorOaksLab_Frlg/map.json';
const LAYOUT='data/layouts/PalletTown_ProfessorOaksLab_Frlg/map.bin';
const SCRIPT='data/pikayellow/maps/PalletTown_ProfessorOaksLab_Frlg/scripts.inc';
const TRAINERS='src/data/trainers_pikayellow.party';
const NATIVE={
 'src/battle_setup.c':[99369,0x945dd816],
 'src/battle_script_commands.c':[526589,0xc42e9182],
 'include/battle_setup.h':[4639,0x4d518fcd],
 'src/event_data.c':[8145,0xe569924e],
 'include/constants/pikayellow_campaign.h':[65055,0x5b0582b7],
 'data/pikayellow/reset_frlg.inc':[2544,0xc40fbeb0],
 'data/specials.inc':[26588,0x4033782e],
};
const BASE='PalletTown_ProfessorOaksLab_';
const BALLS=['LOCALID_BULBASAUR_BALL','LOCALID_SQUIRTLE_BALL','LOCALID_CHARMANDER_BALL'];
const CAPTURE_PARTY='TRAINER_PY_FRLG_RIVAL_OAKS_LAB_SQUIRTLE';
export const YELLOW_LAB_DIALOGUE=[
 ['arrival','Rival arrival','RIVAL: Took you long enough!'],
 ['invitation','Oak invites the player','OAK: The ball on the table is for you.'],
 ['intercept1','Rival protests','RIVAL: Hey! What about me?'],
 ['intercept2','Oak responds','OAK: Please wait a moment.'],
 ['intercept3','Rival insists','RIVAL: I want that one!'],
 ['snatch','Rival takes the ball','{RIVAL} took the ball!'],
 ['reply1','Oak objects','OAK: That was not yours.'],
 ['reply2','Rival responds','RIVAL: It is now!'],
 ['accept','Oak accepts and calls player','OAK: All right. Come here, {PLAYER}.'],
 ['gift','Oak gifts caught Pikachu','OAK: Take the PIKACHU I caught earlier.'],
 ['received','Received Pokémon message','{PLAYER} received {STR_VAR_1}!'],
 ['stop','Leave before receiving starter','OAK: Wait! Come back here.'],
 ['challenge','First rival challenge','RIVAL: Let us test our new POKéMON!'],
 ['loss','Rival loses','RIVAL: I need more practice!'],
 ['win','Rival wins','RIVAL: I won this time!'],
 ['exit','Rival leaves','RIVAL: Time to get stronger!'],
];
const defaults=()=>Object.fromEntries(YELLOW_LAB_DIALOGUE.map(([k,,v])=>[k,v]));
export const defaultYellowLabDialogue=defaults;
const read=(files,path)=>{const b=files.get(path);if(!b)throw Error('Missing reviewed lab source: '+path);return dec.decode(b);};
const same=(a,b)=>a&&b&&a.length===b.length&&a.every((v,i)=>v===b[i]);
const pin=(files,p,len,crc)=>files.get(p)?.length===len&&crc32(files.get(p))===crc;
const installedCapture=files=>Object.entries(NATIVE).every(([p,[len,crc]])=>pin(files,p,len,crc)||(p==='src/battle_setup.c'&&pin(files,p,99492,0x8c918fdb))||(p==='src/battle_script_commands.c'&&pin(files,p,526591,0x0db5b62f)));
function trainerRecord(src){
 const matches=[...src.matchAll(new RegExp('^=== '+CAPTURE_PARTY+' ===\\n[\\s\\S]*?(?=^=== |(?![\\s\\S]))','gm'))];
 if(matches.length!==1)throw Error('Missing or duplicated reviewed immediate rival trainer record.');
 const b=enc.encode(matches[0][0]);if(b.length!==292||crc32(b)!==0xed7bf7f8)throw Error('Immediate rival trainer record differs from the reviewed source.');
 return matches[0];
}
export function inspectYellowLab(files,engine){
 if(!files||engine!=='pokeemerald'||!pin(files,MAP,8128,0xed645ebb)||!pin(files,LAYOUT,364,0xafe455be)
 ||!inspectSourceDialogue(files,engine).some(p=>p.path===SCRIPT))return null;
 try{
  trainerRecord(read(files,TRAINERS));
  const rows=JSON.parse(read(files,MAP)).object_events.filter(e=>BALLS.includes(e.local_id));
  if(rows.length!==3||BALLS.some(id=>rows.filter(r=>r.local_id===id).length!==1))return null;
  return {balls:rows.map(({local_id,x,y})=>({id:local_id,x,y})),captureInstalled:installedCapture(files),captureQueuePossible:sourceCatchTutorialProfile(files,engine)};
 }catch{return null;}
}
export function validateYellowLabSettings(s){
 const draft=s.sourceLabArrivalDraft;if(draft!==undefined){
  if(!draft||Object.keys(draft).some(k=>!['version','visibleBall'].includes(k))||draft.version!==1||!BALLS.includes(draft.visibleBall))throw Error('Invalid lab arrival design.');
 }
 const r=s.sourceYellowLab;if(r===undefined)return;
 if(!r||Object.keys(r).some(k=>!['version','dialogue'].includes(k))||r.version!==1||!r.dialogue||Array.isArray(r.dialogue)||Object.keys(r.dialogue).length!==YELLOW_LAB_DIALOGUE.length)throw Error('Invalid complete lab sequence.');
 for(const [key] of YELLOW_LAB_DIALOGUE)if(!Object.hasOwn(r.dialogue,key)||typeof r.dialogue[key]!=='string'||r.dialogue[key].length<1||r.dialogue[key].length>1024)throw Error('Missing or invalid lab text: '+key);
 if(!r.dialogue.received.includes('{STR_VAR_1}'))throw Error('Received Pokémon message must contain the dynamic species name {STR_VAR_1}.');
 if(draft!==undefined)throw Error('Complete the lab sequence or keep a staged design, not both.');
}
export function validateYellowLabDialogue(files,dialogue){
 validateYellowLabSettings({sourceYellowLab:{version:1,dialogue}});
 const charmap=read(files,'charmap.txt');
 for(const [key]of YELLOW_LAB_DIALOGUE)validateDialogueText(dialogue[key],charmap);
 return dialogue;
}
export function yellowLabExportBlocker(s){
 validateYellowLabSettings(s);
 return s.sourceLabArrivalDraft?'The lab arrival design is staged but its starter route is not queued. Complete the Yellow starter sequence or restore the original lab before exporting. Other edits are kept.':null;
}
function one(src,anchor,replacement,label){
 const i=src.indexOf(anchor);if(i<0||src.indexOf(anchor,i+anchor.length)>=0)throw Error('Reviewed lab anchor changed: '+label);
 return src.slice(0,i)+replacement+src.slice(i+anchor.length);
}
const patch=(out,path,fn)=>out.set(path,enc.encode(fn(read(out,path))));
 // The centre counter cell is elevation 0 (transition). In this engine its
 // object retains the initial previous elevation for OAM priority while
 // current elevation becomes zero, which still matches adjacent players.
 export function patchYellowLabCenterBall(src){
  const anchor='      "local_id": "LOCALID_SQUIRTLE_BALL",\n      "type": "object",\n      "graphics_id": "OBJ_EVENT_GFX_ITEM_BALL",\n      "x": 9,\n      "y": 4,\n      "elevation": 0,';
  return one(src,anchor,anchor.replace('"elevation": 0','"elevation": 4'),'visible centre ball above counter');
 }

const newNative=
'// Persistent pending handoff in previously unused existing campaign flags and vars.\n'+
'#define STUDIO_CAUGHT_PIKACHU_PID 0x5678\n#define STUDIO_CAUGHT_PIKACHU_TAG 0x5940\n'+
'static EWRAM_DATA struct Pokemon sStudioCaughtPikachu = {0};\n'+
'static EWRAM_DATA bool8 sStudioCaughtPikachuStaged = FALSE;\n'+
'static void ClearStudioCaughtPikachuStage(void)\n{\n    memset(&sStudioCaughtPikachu, 0, sizeof(sStudioCaughtPikachu));\n    sStudioCaughtPikachuStaged = FALSE;\n}\n\n'+
'void StageStudioCaughtPikachu(void)\n{\n'+
'    // The native tutorial ball-throw branch guarantees capture. Preserve the actual mon\n'+
'    // before battle teardown destroys the enemy party; publish nothing until outcome CAUGHT.\n'+
'    if (IsStudioCatchTutorial() && !sStudioCaughtPikachuStaged)\n    {\n        memcpy(&sStudioCaughtPikachu, &gEnemyParty[0], sizeof(sStudioCaughtPikachu));\n        sStudioCaughtPikachuStaged = TRUE;\n    }\n}\n\n'+
'static void ClearStudioCaughtPikachu(void)\n{\n'+
'    FlagClear(FLAG_PY_STUDIO_CAUGHT_PIKACHU);\n'+
'    VarSet(VAR_PY_STUDIO_CAUGHT_IVS_LO, 0);\n    VarSet(VAR_PY_STUDIO_CAUGHT_IVS_HI, 0);\n    VarSet(VAR_PY_STUDIO_CAUGHT_TAG, 0);\n}\n\n'+
'static bool8 RecordStudioCaughtPikachu(void)\n{\n'+
'    struct Pokemon *mon = &sStudioCaughtPikachu;\n'+
'    u32 ivs = GetMonData(mon, MON_DATA_IVS);\n'+
'    u32 ability = GetMonData(mon, MON_DATA_ABILITY_NUM);\n'+
'    u32 shiny = GetMonData(mon, MON_DATA_IS_SHINY);\n'+
'    u32 trainerId;\n    memcpy(&trainerId, gSaveBlock2Ptr->playerTrainerId, sizeof(trainerId));\n'+
'    if (!sStudioCaughtPikachuStaged || GetMonData(mon, MON_DATA_SPECIES_OR_EGG) != SPECIES_PIKACHU\n'+
'        || GetMonData(mon, MON_DATA_PERSONALITY) != STUDIO_CAUGHT_PIKACHU_PID\n'+
'        || GetMonData(mon, MON_DATA_OT_ID) != trainerId\n'+
'        || GetMonData(mon, MON_DATA_LEVEL) != 5 || ivs > 0x3FFFFFFF || ability > 2 || shiny > 1)\n        return FALSE;\n'+
'    VarSet(VAR_PY_STUDIO_CAUGHT_IVS_LO, ivs & 0xFFFF);\n'+
'    VarSet(VAR_PY_STUDIO_CAUGHT_IVS_HI, ivs >> 16);\n'+
'    VarSet(VAR_PY_STUDIO_CAUGHT_TAG, STUDIO_CAUGHT_PIKACHU_TAG | (shiny << 2) | ability);\n'+
'    FlagSet(FLAG_PY_STUDIO_CAUGHT_PIKACHU);\n    return TRUE;\n}\n\n'+
'u8 CanStartStudioYellowLab(void)\n{\n'+
'    u32 i, tag = VarGet(VAR_PY_STUDIO_CAUGHT_TAG);\n'+
'    if (!FlagGet(FLAG_PY_STUDIO_CAUGHT_PIKACHU) || FlagGet(FLAG_PY_FRLG_SYS_POKEMON_GET)\n'+
'        || (tag & 0xFFF8) != STUDIO_CAUGHT_PIKACHU_TAG || (tag & 3) > 2\n'+
'        || VarGet(VAR_PY_STUDIO_CAUGHT_IVS_HI) > 0x3FFF || gPlayerPartyCount != 0)\n        return FALSE;\n'+
'    for (i = 0; i < PARTY_SIZE; i++)\n'+
'        if (GetMonData(&gPlayerParty[i], MON_DATA_SPECIES_OR_EGG) != SPECIES_NONE)\n            return FALSE;\n'+
'    return TRUE;\n}\n\n'+
'u8 CanGiveStudioCaughtPikachu(void)\n{\n'+
'    return CanStartStudioYellowLab() && FlagGet(FLAG_PY_STUDIO_RIVAL_TOOK_EEVEE);\n}\n\n'+
'u8 GiveStudioCaughtPikachu(void)\n{\n'+
'    struct Pokemon mon;\n    u32 i, ivs, tag, ability, shiny;\n'+
'    if (!CanGiveStudioCaughtPikachu())\n        return FALSE;\n'+
'    ivs = VarGet(VAR_PY_STUDIO_CAUGHT_IVS_LO) | ((u32)VarGet(VAR_PY_STUDIO_CAUGHT_IVS_HI) << 16);\n'+
'    tag = VarGet(VAR_PY_STUDIO_CAUGHT_TAG);\n    ability = tag & 3;\n    shiny = (tag >> 2) & 1;\n'+
'    // The scripted encounter has a fixed personality; actual IVs, ability and\n'+
'    // shiny state survive ordinary save/reload. Capture and gift share player OT.\n'+
'    CreateMonWithIVs(&mon, SPECIES_PIKACHU, 5, STUDIO_CAUGHT_PIKACHU_PID, OTID_STRUCT_PLAYER_ID, 10);\n'+
'    SetMonData(&mon, MON_DATA_IVS, &ivs);\n    SetMonData(&mon, MON_DATA_ABILITY_NUM, &ability);\n    SetMonData(&mon, MON_DATA_IS_SHINY, &shiny);\n'+
'    SetMonMoveSlot(&mon, MOVE_THUNDER_SHOCK, 0);\n    SetMonMoveSlot(&mon, MOVE_GROWL, 1);\n'+
'    for (i = 2; i < MAX_MON_MOVES; i++)\n        SetMonMoveSlot(&mon, MOVE_NONE, i);\n'+
'    CalculateMonStats(&mon);\n    HealPokemon(&mon);\n'+
'    // Empty party verified above: use the native explicit slot grant, no PC fallback.\n'+
'    if (GiveScriptedMonToPlayer(&mon, 0) != MON_GIVEN_TO_PARTY)\n        return FALSE;\n'+
'    gPlayerPartyCount = 1;\n'+
'    FlagSet(FLAG_PY_FRLG_SYS_POKEMON_GET);\n    FlagSet(FLAG_PY_FRLG_PALLET_LADY_NOT_BLOCKING_SIGN);\n'+
'    VarSet(VAR_STARTER_MON, 2);\n    ClearStudioCaughtPikachu();\n    return TRUE;\n}\n\n';
const stageLabel=key=>BASE+'Text_StudioYellow_'+key;
const msg=key=>'\tmsgbox '+stageLabel(key)+'\n';
const scene=BASE+'EventScript_StudioYellow';
function generatedLabScripts(d){
 return '\n'+scene+'Visibility::\n'+
  '\tsetflag FLAG_PY_FRLG_HIDE_BULBASAUR_BALL\n\tsetflag FLAG_PY_FRLG_HIDE_CHARMANDER_BALL\n'+
  '\tgoto_if_set FLAG_PY_STUDIO_RIVAL_TOOK_EEVEE, '+scene+'HideCentre\n'+
  '\tgoto_if_set FLAG_PY_FRLG_SYS_POKEMON_GET, '+scene+'HideCentre\n'+
  '\tclearflag FLAG_PY_FRLG_HIDE_SQUIRTLE_BALL\n\treturn\n\n'+
  scene+'HideCentre::\n\tsetflag FLAG_PY_FRLG_HIDE_SQUIRTLE_BALL\n'+
  '\tgoto_if_unset FLAG_PY_STUDIO_RIVAL_TOOK_EEVEE, Common_EventScript_NopReturn\n'+
  '\tcall_if_eq VAR_PY_FRLG_MAP_SCENE_PALLET_TOWN_PROFESSOR_OAKS_LAB, 2, '+scene+'RivalPosition\n'+
  '\tcall_if_eq VAR_PY_FRLG_MAP_SCENE_PALLET_TOWN_PROFESSOR_OAKS_LAB, 3, '+scene+'RivalPosition\n\treturn\n\n'+
  scene+'RivalPosition::\n\tsetobjectxyperm LOCALID_OAKS_LAB_RIVAL, 9, 5\n\tsetobjectmovementtype LOCALID_OAKS_LAB_RIVAL, MOVEMENT_TYPE_FACE_UP\n\treturn\n\n'+
  scene+'InviteBall::\n'+msg('invitation')+'\treleaseall\n\tend\n\n'+
  scene+'TakeBall::\n'+
  '\tspecialvar VAR_RESULT, CanStartStudioYellowLab\n\tgoto_if_eq VAR_RESULT, FALSE, '+scene+'MissingCatch\n'+
  '\tgoto_if_set FLAG_PY_STUDIO_RIVAL_TOOK_EEVEE, '+scene+'MissingCatch\n'+
  '\tgetplayerxy VAR_0x8004, VAR_0x8005\n'+
  '\tgoto_if_ne VAR_0x8004, 9, '+scene+'WrongSide\n\tgoto_if_ne VAR_0x8005, 5, '+scene+'WrongSide\n'+
  '\ttextcolor NPC_TEXT_COLOR_MALE\n'+
  '\tapplymovement LOCALID_OAKS_LAB_RIVAL, '+BASE+'Movement_RivalReact\n\twaitmovement 0\n'+
  msg('intercept1')+msg('intercept2')+msg('intercept3')+'\tclosemessage\n'+
  '\tapplymovement LOCALID_PLAYER, '+BASE+'Movement_StudioYellowStepAside\n\twaitmovement 0\n'+
  '\tapplymovement LOCALID_OAKS_LAB_RIVAL, '+BASE+'Movement_RivalWalksToSquirtle\n\twaitmovement 0\n'+
  '\tremoveobject LOCALID_SQUIRTLE_BALL\n\tsetflag FLAG_PY_FRLG_HIDE_SQUIRTLE_BALL\n'+
  '\tsetflag FLAG_PY_STUDIO_RIVAL_TOOK_EEVEE\n\tcall '+scene+'RivalPosition\n'+
  '\ttextcolor NPC_TEXT_COLOR_NEUTRAL\n'+msg('snatch')+
  '\ttextcolor NPC_TEXT_COLOR_MALE\n'+msg('reply1')+msg('reply2')+msg('accept')+
  '\treleaseall\n\tend\n\n'+
  BASE+'Movement_StudioYellowStepAside::\n\twalk_down\n\tface_up\n\tstep_end\n\n'+
  scene+'OakBeforeGift::\n\tgoto_if_set FLAG_PY_STUDIO_RIVAL_TOOK_EEVEE, '+scene+'GivePikachu\n\tgoto '+scene+'InviteBall\n\tend\n\n'+
  scene+'GivePikachu::\n\tlockall\n'+
  '\tspecialvar VAR_RESULT, CanGiveStudioCaughtPikachu\n\tgoto_if_eq VAR_RESULT, FALSE, '+scene+'MissingCatch\n'+
  '\ttextcolor NPC_TEXT_COLOR_MALE\n'+msg('gift')+'\tclosemessage\n'+
  '\tspecialvar VAR_RESULT, GiveStudioCaughtPikachu\n\tgoto_if_eq VAR_RESULT, FALSE, '+scene+'MissingCatch\n'+
  '\tbufferspeciesname STR_VAR_1, SPECIES_PIKACHU\n\ttextcolor NPC_TEXT_COLOR_NEUTRAL\n'+
  '\tmessage '+stageLabel('received')+'\n\twaitmessage\n\tplayfanfare MUS_RG_OBTAIN_KEY_ITEM\n\twaitfanfare\n'+
  '\tmsgbox gText_NicknameThisPokemon, MSGBOX_YESNO\n\tgoto_if_eq VAR_RESULT, YES, '+scene+'Nickname\n\tgoto '+scene+'GiftDone\n\tend\n\n'+
  scene+'Nickname::\n\tsetvar VAR_0x8004, 0\n\tcall Common_EventScript_NameReceivedPartyMon\n\tgoto '+scene+'GiftDone\n\tend\n\n'+
  scene+'GiftDone::\n\tsetvar VAR_PY_FRLG_MAP_SCENE_PALLET_TOWN_PROFESSOR_OAKS_LAB, 3\n'+
  '\tcall_if_set FLAG_OPENED_START_MENU, '+BASE+'EventScript_ReadyEndSignLadyScene\n\treleaseall\n\tend\n\n'+
  scene+'MissingCatch::\n\tmsgbox '+BASE+'Text_StudioYellowMissingCatch\n\treleaseall\n\tend\n\n'+
  scene+'WrongSide::\n\tmsgbox '+BASE+'Text_StudioYellowWrongSide\n\treleaseall\n\tend\n\n'+
  BASE+'Text_StudioYellowMissingCatch::\n\t.string "The starter record is not ready.\\pUse a fresh save for this opening.$"\n\n'+
  BASE+'Text_StudioYellowWrongSide::\n\t.string "Stand in front of the table.$"\n\n'+
  YELLOW_LAB_DIALOGUE.map(([k])=>stageLabel(k)+'::\n\t.string "'+d[k]+'$"\n').join('\n');
}
function patchLabScript(src,d){
 src=one(src,'PalletTown_ProfessorOaksLab_OnTransition::\n\tsetflag FLAG_PY_FRLG_VISITED_OAKS_LAB','PalletTown_ProfessorOaksLab_OnTransition::\n\tcall '+scene+'Visibility\n\tsetflag FLAG_PY_FRLG_VISITED_OAKS_LAB','visible centre ball and cold rival position');
 const arrival='\tmsgbox PalletTown_ProfessorOaksLab_Text_RivalFedUpWithWaiting\n\tclosemessage\n\tdelay 60\n\tmsgbox PalletTown_ProfessorOaksLab_Text_OakThreeMonsChooseOne\n\tclosemessage\n\tdelay 30\n\tapplymovement LOCALID_OAKS_LAB_RIVAL, PalletTown_ProfessorOaksLab_Movement_RivalReact\n\twaitmovement 0\n\tmsgbox PalletTown_ProfessorOaksLab_Text_RivalNoFairWhatAboutMe\n\tmsgbox PalletTown_ProfessorOaksLab_Text_OakBePatientRival\n';
 src=one(src,arrival,msg('arrival')+'\tclosemessage\n\tdelay 40\n'+msg('invitation')+'\tclosemessage\n','arrival ends with free approach');
 const ball='PalletTown_ProfessorOaksLab_EventScript_SquirtleBall::\n\tlock\n\tfaceplayer\n\tsetvar PLAYER_STARTER_NUM, 1\n\tsetvar PLAYER_STARTER_SPECIES, SPECIES_SQUIRTLE\n\tsetvar RIVAL_STARTER_SPECIES, SPECIES_BULBASAUR\n\tsetvar RIVAL_STARTER_ID, LOCALID_BULBASAUR_BALL\n\tgoto_if_ge VAR_PY_FRLG_MAP_SCENE_PALLET_TOWN_PROFESSOR_OAKS_LAB, 3, PalletTown_ProfessorOaksLab_EventScript_LastPokeBall\n\tgoto_if_eq VAR_PY_FRLG_MAP_SCENE_PALLET_TOWN_PROFESSOR_OAKS_LAB, 2, PalletTown_ProfessorOaksLab_EventScript_ConfirmStarterChoice\n\tmsgbox PalletTown_ProfessorOaksLab_Text_ThoseArePokeBalls\n\trelease\n\tend\n';
 src=one(src,ball,'PalletTown_ProfessorOaksLab_EventScript_SquirtleBall::\n\tlockall\n\tgoto_if_eq VAR_PY_FRLG_MAP_SCENE_PALLET_TOWN_PROFESSOR_OAKS_LAB, 2, '+scene+'TakeBall\n\treleaseall\n\tend\n','interact with lone centre object');
 src=one(src,'\tmsgbox PalletTown_ProfessorOaksLab_Text_OakWhichOneWillYouChoose\n\trelease\n\tend\n','\tgoto_if_eq VAR_PY_FRLG_MAP_SCENE_PALLET_TOWN_PROFESSOR_OAKS_LAB, 2, '+scene+'OakBeforeGift\n\tmsgbox PalletTown_ProfessorOaksLab_Text_OakWhichOneWillYouChoose\n\trelease\n\tend\n','Oak interaction before gift');
 src=one(src,'PalletTown_ProfessorOaksLab_EventScript_RivalWaitingForStarter::\n\tmsgbox','PalletTown_ProfessorOaksLab_EventScript_RivalWaitingForStarter::\n\tgoto_if_set FLAG_PY_STUDIO_RIVAL_TOOK_EEVEE, PalletTown_ProfessorOaksLab_EventScript_RivalChoseStarter\n\tmsgbox','rival retains Eevee after save');
 src=one(src,'\tmsgbox PalletTown_ProfessorOaksLab_Text_OakHeyDontGoAwayYet\n',msg('stop'),'original pre-gift exit guard');
 src=one(src,'\tmsgbox PalletTown_ProfessorOaksLab_Text_RivalLetsCheckOutMons\n',msg('challenge'),'first rival battle challenge');
 src=one(src,'trainerbattle_earlyrival TRAINER_PY_FRLG_RIVAL_OAKS_LAB_SQUIRTLE, RIVAL_BATTLE_TUTORIAL, PalletTown_ProfessorOaksLab_Text_RivalDefeat, Text_RivalVictory','trainerbattle_earlyrival TRAINER_PY_FRLG_RIVAL_OAKS_LAB_SQUIRTLE, RIVAL_BATTLE_TUTORIAL, '+stageLabel('loss')+', '+stageLabel('win'),'only immediate centre rival branch');
 src=one(src,'\tmsgbox PalletTown_ProfessorOaksLab_Text_RivalGoToughenMyMon\n',msg('exit'),'first battle exit');
 return src+generatedLabScripts(d);
}
export function applyYellowLab(original,files,engine,s){
 validateYellowLabSettings(s);
 const blocker=yellowLabExportBlocker(s);if(blocker)throw Error(blocker);
 if(!s.sourceYellowLab)return files;
 const profile=inspectYellowLab(original,engine),current=inspectYellowLab(files,engine);
 if(!profile||!current||!current.captureInstalled)throw Error('The exact reviewed early lab and completed Oak catching source are required. Queue the catching demonstration first, or attach its exported source.');
 const d=validateYellowLabDialogue(files,s.sourceYellowLab.dialogue),out=new Map(files);
 // Guard the reserved IDs even on a previously authored exact capture export.
 patch(out,'include/constants/pikayellow_campaign.h',x=>{
  if(/\b0x(?:BFD|BFE|418B|418C|418D)\b/i.test(x))throw Error('Reserved lab flag or variable ID is already in use.');
  x=one(x,'#define FLAG_PY_FRLG_HIDE_STUDIO_PIKACHU 0xBFC','#define FLAG_PY_FRLG_HIDE_STUDIO_PIKACHU 0xBFC\n#define FLAG_PY_STUDIO_CAUGHT_PIKACHU 0xBFD\n#define FLAG_PY_STUDIO_RIVAL_TOOK_EEVEE 0xBFE','reserved existing flag byte');
  return one(x,'#define PY_VAR_COUNT 224','#define PY_VAR_COUNT 224\n#define VAR_PY_STUDIO_CAUGHT_IVS_LO 0x418B\n#define VAR_PY_STUDIO_CAUGHT_IVS_HI 0x418C\n#define VAR_PY_STUDIO_CAUGHT_TAG 0x418D','three reserved existing campaign vars');
 });
 patch(out,MAP,patchYellowLabCenterBall);
 patch(out,'src/event_data.c',x=>one(x,'id <= FLAG_PY_FRLG_HIDE_STUDIO_PIKACHU','id <= FLAG_PY_STUDIO_RIVAL_TOOK_EEVEE','existing flag storage limit'));
 patch(out,'data/pikayellow/reset_frlg.inc',x=>one(x,'\tsetflag FLAG_PY_FRLG_HIDE_STUDIO_PIKACHU','\tsetflag FLAG_PY_FRLG_HIDE_STUDIO_PIKACHU\n\tclearflag FLAG_PY_STUDIO_CAUGHT_PIKACHU\n\tclearflag FLAG_PY_STUDIO_RIVAL_TOOK_EEVEE\n\tsetvar VAR_PY_STUDIO_CAUGHT_IVS_LO, 0\n\tsetvar VAR_PY_STUDIO_CAUGHT_IVS_HI, 0\n\tsetvar VAR_PY_STUDIO_CAUGHT_TAG, 0\n\tsetflag FLAG_PY_FRLG_HIDE_BULBASAUR_BALL\n\tsetflag FLAG_PY_FRLG_HIDE_CHARMANDER_BALL\n\tclearflag FLAG_PY_FRLG_HIDE_SQUIRTLE_BALL','new game pending and centre visibility'));
 patch(out,'include/battle_setup.h',x=>one(x,'bool8 IsStudioCatchTutorial(void);','bool8 IsStudioCatchTutorial(void);\nvoid StageStudioCaughtPikachu(void);\nu8 CanStartStudioYellowLab(void);\nu8 CanGiveStudioCaughtPikachu(void);\nu8 GiveStudioCaughtPikachu(void);','new reviewed native specials'));
 patch(out,'src/battle_setup.c',x=>{
  x=one(x,'#include "constants/moves.h"','#include "constants/moves.h"\n#include "constants/pokemon.h"','native gift constant');
  x=one(x,'static void CB2_EndStudioCatchTutorial(void)\n{\n',newNative+'static void CB2_EndStudioCatchTutorial(void)\n{\n    if (gBattleOutcome == B_OUTCOME_CAUGHT && !RecordStudioCaughtPikachu())\n    {\n        gBattleOutcome = B_OUTCOME_LOST;\n        gSpecialVar_Result = gBattleOutcome;\n    }\n    ClearStudioCaughtPikachuStage();\n','commit staged catch only on successful outcome; reject invalid catch');
  x=one(x,'void StartStudioCatchTutorialBattle(void)\n{\n    u32 i;','void StartStudioCatchTutorialBattle(void)\n{\n    u32 i;\n    ClearStudioCaughtPikachuStage();\n    ClearStudioCaughtPikachu();','fresh pending state');
  return one(x,'CreateMonWithIVs(&gEnemyParty[0], SPECIES_PIKACHU, 5, 0x5678, OTID_STRUCT_RANDOM_NO_SHINY, 10);','CreateMonWithIVs(&gEnemyParty[0], SPECIES_PIKACHU, 5, STUDIO_CAUGHT_PIKACHU_PID, OTID_STRUCT_PLAYER_ID, 10);','same permanent owner through handoff');
 });
 patch(out,'src/battle_script_commands.c',x=>one(x,'    else if (gBattleTypeFlags & BATTLE_TYPE_CATCH_TUTORIAL)\n    {\n        BtlController_EmitBallThrowAnim(gBattlerAttacker, B_COMM_TO_CONTROLLER, BALL_3_SHAKES_SUCCESS);','    else if (gBattleTypeFlags & BATTLE_TYPE_CATCH_TUTORIAL)\n    {\n        if (IsStudioCatchTutorial())\n            StageStudioCaughtPikachu();\n        BtlController_EmitBallThrowAnim(gBattlerAttacker, B_COMM_TO_CONTROLLER, BALL_3_SHAKES_SUCCESS);','capture actual mon before native teardown'));
 patch(out,'data/specials.inc',x=>x+'\n\tdef_special CanStartStudioYellowLab\n\tdef_special CanGiveStudioCaughtPikachu\n\tdef_special GiveStudioCaughtPikachu\n');
 patch(out,SCRIPT,x=>patchLabScript(x,d));
 patch(out,TRAINERS,x=>{const m=trainerRecord(x);return x.slice(0,m.index)+one(m[0],'\nSquirtle\nLevel: 5\n','\nEevee\nLevel: 5\n','centre rival initial species')+x.slice(m.index+m[0].length);});
 return out;
}
