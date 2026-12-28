// App-first reviewed Viridian parcel handoff. Source project remains the
// authority for map, scene, native Pokégear flags and existing quest contracts.
import {crc32} from './zip.js';
import {validateDialogueText} from './source-map-dialogue.js';
import {readFieldDialogueMetrics,fitFieldDialogue,measureFieldDialogue} from './native-dialogue-composer.js';
const dec=new TextDecoder(),enc=new TextEncoder();
export const PARCEL_MAP='data/maps/ViridianCity_Mart_Frlg/map.json';
export const PARCEL_SCRIPT='data/pikayellow/maps/ViridianCity_Mart_Frlg/scripts.inc';
const CELLS='data/layouts/Mart_Frlg/map.bin';
const PINS={
 [PARCEL_MAP]:[2279,0xfcf7565f],
 [PARCEL_SCRIPT]:[3142,0xb0efc0a6],
 [CELLS]:[198,0x51732a6f],
 'data/maps/ViridianCity_Frlg/map.json':[7162,0x34c8a775],
 'data/maps/NewBarkTown_Lab_hns/scripts.inc':[32255,0xee0e8403],
 'data/maps/NewBarkTown_PlayersHouse_1F_hns/scripts.inc':[11632,0x4418295],
 'src/pokenav_match_call_data.c':[60249,0xc11a929e],
 'src/pokenav_menu_handler.c':[18930,0x80c83659],
 'src/match_call.c':[94669,0x517fe4d0],
 'include/constants/flags_hns.h':[231866,0x629771fa],
};
const text=(files,path)=>dec.decode(files.get(path)||new Uint8Array());
const same=(a,b)=>a&&b&&a.length===b.length&&a.every((v,i)=>v===b[i]);
const pin=(files,path,len,crc)=>files.get(path)?.length===len&&crc32(files.get(path))===crc;
const BASE='ViridianCity_Mart_';
const S=BASE+'EventScript_StudioElm';
const V='VAR_PY_FRLG_MAP_SCENE_VIRIDIAN_CITY_MART';
const OAK='VAR_PY_FRLG_MAP_SCENE_PALLET_TOWN_PROFESSOR_OAKS_LAB';
const ELM='LOCALID_VIRIDIAN_MART_STUDIO_ELM';
const CLERK='LOCALID_VIRIDIAN_MART_CLERK';
const DOOR=[4,7],PLAYER_STOP=[4,4],ELM_START=[4,3],PLAYER_ASIDE=[5,4];
export const PARCEL_SCENE_STEPS=[
 ['Conversation in progress','Elm faces the clerk; the player remains by the door.'],
 ['Reaction','Elm turns to the player, exclaims, and waits as the player approaches.'],
 ['Parcel','Elm introduces himself, explains the mistake and asks for the delivery.'],
 ['Pokégear','Native Pokégear acquired message and H&S registration popup.'],
 ['Farewell','Elm invites the player to New Bark Town, then walks through the door.'],
 ['Delivered as normal','The original Oak quest advances unchanged.'],
];
// Original, editable draft lines. Auto-fit them against the source font.
export const PARCEL_DIALOGUE=[
  [
    "clerk",
    "Clerk: mid-conversation",
    "CLERK: Oh! So you sent the wrong item?"
  ],
  [
    "elmReply",
    "Elm: explains the mix-up",
    "ELM: Yes, terribly sorry! I sent Professor Oak the wrong item.\\pI brought the correct one myself, but I should really be getting back."
  ],
  [
    "notice",
    "Elm: notices player",
    "ELM: Oh! Are you from Pallet Town, by any chance?"
  ],
  [
    "intro",
    "Elm: introduction",
    "ELM: I'm Professor Elm, from the Johto region.\\pIf you're heading home, would you mind giving this to Professor Oak?"
  ],
  [
    "late",
    "Elm: asks the favour",
    "ELM: I've spent so long sorting this out that I'm running late. I'd really appreciate your help!"
  ],
  [
    "parcel",
    "Parcel received popup",
    "{PLAYER} received OAK'S PARCEL from Professor Elm."
  ],
  [
    "thanks",
    "Elm: thanks player",
    "ELM: Thank you! That saves me a trip."
  ],
  [
    "gear",
    "Elm: gives Pokégear",
    "ELM: Here, take this Pokégear. They're all the rage back in Johto!"
  ],
  [
    "acquired",
    "Pokégear obtained popup",
    "{PLAYER} obtained the POKéGEAR."
  ],
  [
    "number",
    "Elm: registers number",
    "ELM: Let me put my number in there for you."
  ],
  [
    "registered",
    "Native contact registration popup",
    "Registered PROF. ELM in the POKéGEAR."
  ],
  [
    "bye",
    "Elm: says goodbye",
    "ELM: If you're ever in New Bark Town, come by my lab!\\pAnd please say hello to Professor Oak for me."
  ],
  [
    "full",
    "Parcel cannot fit",
    "ELM: Oh, your Bag seems to be full. Make some room and talk to me again, okay?"
  ]
];
export function defaultParcelDialogue(files){
 const metrics=readFieldDialogueMetrics(files);
 if(!metrics)throw Error('Native field text metrics unavailable.');
 const dialogue=Object.fromEntries(PARCEL_DIALOGUE.map(([k,,v])=>[k,fitFieldDialogue(v,metrics)]));
 dialogue.registered='Registered PROF. ELM\\nin the POKéGEAR.';
 return dialogue;
}
export function validateParcelSettings(settings){
 const r=settings.sourceYellowParcel;
 if(r===undefined)return;
 if(!r||r.version!==1||Object.keys(r).some(k=>!['version','dialogue'].includes(k))||!r.dialogue||Array.isArray(r.dialogue)||Object.keys(r.dialogue).length!==PARCEL_DIALOGUE.length)
  throw Error('Invalid Viridian parcel scene.');
 for(const [key] of PARCEL_DIALOGUE)if(!Object.hasOwn(r.dialogue,key)||typeof r.dialogue[key]!=='string'||!r.dialogue[key].length||r.dialogue[key].length>1024)
  throw Error('Missing or invalid parcel dialogue: '+key);
}
export function validateParcelDialogue(files,dialogue){
 validateParcelSettings({sourceYellowParcel:{version:1,dialogue}});
 const metrics=readFieldDialogueMetrics(files);
 if(!metrics)throw Error('Native field text metrics unavailable.');
 for(const [key] of PARCEL_DIALOGUE){
  validateDialogueText(dialogue[key],text(files,'charmap.txt'));
  for(const line of dialogue[key].split(/\\[nlp]/))if(measureFieldDialogue(line,metrics)>metrics.width)throw Error('Text exceeds native message width: '+key+'. Use Auto-fit.');
 }
 return dialogue;
}
export function inspectYellowParcel(files,engine){
 if(!files||engine!=='pokeemerald'||!text(files,'Makefile').includes('BUILD_NAME := pikayellow')||!files.has('include/constants/pikayellow_campaign.h'))return null;
 if(!Object.entries(PINS).every(([p,[len,crc]])=>pin(files,p,len,crc)))return null;
 if(!/^#define OBJ_EVENT_GFX_ELM_HNS\s+498\s*$/m.test(text(files,'include/constants/event_objects.h')))return null;
 try{
  const map=JSON.parse(text(files,PARCEL_MAP)),from=JSON.parse(text(files,'data/maps/ViridianCity_Frlg/map.json'));
  if(map.object_events.length!==3||map.object_events[0].local_id!==CLERK||
     map.object_events.some(o=>o.flag==='FLAG_TEMP_1')||
     map.warp_events[1]?.x!==DOOR[0]||map.warp_events[1]?.y!==DOOR[1]||
     from.warp_events[4]?.dest_map!==map.id||String(from.warp_events[4]?.dest_warp_id)!=='1')return null;
  // Check both deliberate movement paths, actor placement and safe step aside.
  const cells=new DataView(files.get(CELLS).buffer,files.get(CELLS).byteOffset,files.get(CELLS).byteLength);
  const route=[DOOR,PLAYER_STOP,ELM_START,PLAYER_ASIDE,[4,5],[4,6]];
  if(route.some(([x,y])=>{const w=cells.getUint16(2*(y*11+x),true);return (w&0xc00)!==0||(w>>>12)!==3;}))return null;
  if(!readFieldDialogueMetrics(files))return null;
  return {map:map.name,clerk:[2,3],elm:ELM_START,entry:DOOR,approach:PLAYER_STOP,exit:DOOR,aside:PLAYER_ASIDE};
 }catch{return null;}
}
const label=key=>BASE+'Text_StudioElm_'+key;
const msg=key=>'\tmsgbox '+label(key)+'\n';
const mv=(actor,movement)=>'\tapplymovement '+actor+', '+BASE+'Movement_StudioElm'+movement+'\n\twaitmovement 0\n';
function generatedScene(d){
 return BASE+'EventScript_ParcelScene::\n'+
 '\tlockall\n\tsetvar VAR_TEMP_1, 0\n\tgetplayerxy VAR_0x8004, VAR_0x8005\n'+
 '\tgoto_if_ne VAR_0x8004, 4, '+S+'Wait\n\tgoto_if_ne VAR_0x8005, 7, '+S+'Wait\n'+
 '\ttextcolor NPC_TEXT_COLOR_MALE\n'+mv(ELM,'Talking')+msg('clerk')+msg('elmReply')+'\tclosemessage\n'+
 mv(ELM,'Notice')+msg('notice')+'\tclosemessage\n'+mv('LOCALID_PLAYER','Approach')+
 '\tgoto '+S+'Handoff\n\n'+
 S+'Wait::\n\treleaseall\n\tend\n\n'+
 S+'Interact::\n\tlockall\n\tfaceplayer\n\tgoto_if_ne '+V+', 0, '+S+'Wait\n\ttextcolor NPC_TEXT_COLOR_MALE\n\tgoto '+S+'Handoff\n\n'+
 S+'Handoff::\n'+msg('intro')+msg('late')+'\tclosemessage\n'+
 '\tcheckitem ITEM_OAKS_PARCEL\n\tgoto_if_eq VAR_RESULT, TRUE, '+S+'ParcelDone\n'+
 '\tcheckitemspace ITEM_OAKS_PARCEL\n\tgoto_if_eq VAR_RESULT, FALSE, '+S+'Full\n'+
 '\tadditem ITEM_OAKS_PARCEL, 1\n\tgoto_if_eq VAR_RESULT, FALSE, '+S+'Full\n'+
 '\ttextcolor NPC_TEXT_COLOR_NEUTRAL\n\tmsgreceiveditem '+label('parcel')+', ITEM_OAKS_PARCEL, 1, MUS_RG_OBTAIN_KEY_ITEM\n'+
 S+'ParcelDone::\n\tsetvar '+V+', 1\n\tsetvar '+OAK+', 5\n'+
 '\ttextcolor NPC_TEXT_COLOR_MALE\n'+msg('thanks')+
 '\tgoto_if_set FLAG_SYS_POKENAV_GET, '+S+'Register\n'+msg('gear')+'\tclosemessage\n'+
 '\ttextcolor NPC_TEXT_COLOR_NEUTRAL\n\tplayfanfare MUS_REGISTER_MATCH_CALL\n'+msg('acquired')+'\twaitfanfare\n\tclosemessage\n'+
 S+'Register::\n\tsetflag FLAG_SYS_POKENAV_GET\n\tsetflag FLAG_HAS_MATCH_CALL\n\tsetflag FLAG_RECEIVED_POKENAV\n\tsetflag FLAG_ADDED_MATCH_CALL_TO_POKENAV\n'+
 '\tgoto_if_set FLAG_ENABLE_PROF_BIRCH_MATCH_CALL, '+S+'Farewell\n'+
 '\ttextcolor NPC_TEXT_COLOR_MALE\n'+msg('number')+'\tclosemessage\n'+
 '\ttextcolor NPC_TEXT_COLOR_NEUTRAL\n\tplayfanfare MUS_REGISTER_MATCH_CALL\n'+msg('registered')+'\twaitfanfare\n\tsetflag FLAG_ENABLE_PROF_BIRCH_MATCH_CALL\n'+
 S+'Farewell::\n\ttextcolor NPC_TEXT_COLOR_MALE\n'+msg('bye')+'\tclosemessage\n'+
 // Only the player directly below Elm needs to step aside. In a retry
 // interaction from another valid adjacent tile, the exit is already clear.
 '\tgetplayerxy VAR_0x8004, VAR_0x8005\n\tgoto_if_ne VAR_0x8004, 4, '+S+'Exit\n\tgoto_if_ne VAR_0x8005, 4, '+S+'Exit\n'+
 mv('LOCALID_PLAYER','Aside')+
 S+'Exit::\n'+mv(ELM,'Exit')+'\tremoveobject '+ELM+'\n\tsetflag FLAG_TEMP_1\n\treleaseall\n\tend\n\n'+
 S+'Full::\n\ttextcolor NPC_TEXT_COLOR_MALE\n'+msg('full')+'\treleaseall\n\tend\n\n'+
 BASE+'Movement_StudioElmTalking::\n\tface_left\n\tdelay_16\n\tstep_end\n\n'+
 BASE+'Movement_StudioElmNotice::\n\tface_down\n\temote_exclamation_mark\n\tdelay_16\n\tstep_end\n\n'+
 BASE+'Movement_StudioElmApproach::\n\twalk_up\n\twalk_up\n\twalk_up\n\tface_up\n\tstep_end\n\n'+
 BASE+'Movement_StudioElmAside::\n\twalk_right\n\tface_left\n\tstep_end\n\n'+
 BASE+'Movement_StudioElmExit::\n\twalk_down\n\twalk_down\n\twalk_down\n\twalk_down\n\tstep_end\n\n'+
 PARCEL_DIALOGUE.map(([key])=>label(key)+'::\n\t.string "'+d[key]+'$"\n').join('\n')+'\n';
}
function one(src,a,b){
 const i=src.indexOf(a);
 if(i<0||src.indexOf(a,i+a.length)>=0)throw Error('Reviewed parcel scene anchor changed.');
 return src.slice(0,i)+b+src.slice(i+a.length);
}
export function applyYellowParcel(original,files,engine,settings){
 const r=settings.sourceYellowParcel;
 if(!r)return files;
 if(!inspectYellowParcel(original,engine)||!inspectYellowParcel(files,engine))throw Error('Parcel scene needs the unchanged reviewed Viridian Mart source, layout and native Pokégear bindings.');
 for(const p of [PARCEL_MAP,PARCEL_SCRIPT,CELLS])if(!same(original.get(p),files.get(p)))throw Error('Parcel scene conflicts with an existing map or dialogue edit: '+p);
 validateParcelDialogue(files,r.dialogue);
 const map=JSON.parse(text(files,PARCEL_MAP));
 map.object_events.push({local_id:ELM,type:'object',graphics_id:'OBJ_EVENT_GFX_ELM_HNS',x:4,y:3,elevation:3,movement_type:'MOVEMENT_TYPE_FACE_LEFT',movement_range_x:0,movement_range_y:0,trainer_type:'TRAINER_TYPE_NONE',trainer_sight_or_berry_tree_id:'0',script:S+'Interact',flag:'FLAG_TEMP_1'});
 let src=text(files,PARCEL_SCRIPT);
 src=one(src,'\tmap_script MAP_SCRIPT_ON_LOAD, ViridianCity_Mart_OnLoad','\tmap_script MAP_SCRIPT_ON_TRANSITION, ViridianCity_Mart_StudioElmVisibility\n\tmap_script MAP_SCRIPT_ON_LOAD, ViridianCity_Mart_OnLoad');
 src=one(src,BASE+'OnFrame::\n\tmap_script_2 '+V+', 0, '+BASE+'EventScript_ParcelScene',BASE+'StudioElmVisibility::\n\tsetflag FLAG_TEMP_1\n\tsetvar VAR_TEMP_1, 0\n\tgoto_if_ne '+V+', 0, '+S+'AlreadyDone\n\tclearflag FLAG_TEMP_1\n\tsetvar VAR_TEMP_1, 1\n'+S+'AlreadyDone::\n\tend\n\n'+BASE+'OnFrame::\n\tmap_script_2 VAR_TEMP_1, 1, '+BASE+'EventScript_ParcelScene');
 const start=src.indexOf(BASE+'EventScript_ParcelScene::\n'),end=src.indexOf(BASE+'Movement_ApproachCounter::\n',start);
 if(start<0||end<=start)throw Error('Cannot locate original parcel handoff.')
 src=src.slice(0,start)+generatedScene(r.dialogue)+src.slice(end);
 const out=new Map(files);
 out.set(PARCEL_MAP,enc.encode(JSON.stringify(map,null,2)+'\n'));
 out.set(PARCEL_SCRIPT,enc.encode(src));
 return out;
}
