import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import path from 'node:path';
import {inspectYellowParcel,defaultParcelDialogue,validateParcelSettings,validateParcelDialogue,applyYellowParcel,PARCEL_DIALOGUE,PARCEL_MAP,PARCEL_SCRIPT} from '../dist/source-yellow-parcel.js';
const originalFiles=['Makefile','include/constants/pikayellow_campaign.h','include/constants/event_objects.h',PARCEL_MAP,PARCEL_SCRIPT,'data/layouts/Mart_Frlg/map.bin','data/maps/ViridianCity_Frlg/map.json','data/maps/NewBarkTown_Lab_hns/scripts.inc','data/maps/NewBarkTown_PlayersHouse_1F_hns/scripts.inc','src/pokenav_match_call_data.c','src/pokenav_menu_handler.c','src/match_call.c','include/constants/flags_hns.h','src/fonts.c','src/menu.c','src/text.c','charmap.txt','include/constants/global.h'];
const root=process.env.PB_YELLOW_SOURCE_ROOT;
const load=()=>new Map(originalFiles.map(k=>[k,new Uint8Array(readFileSync(path.join(root,k)))]));
const dec=new TextDecoder();
test('parcel setting rejects malformed states and remains an exact no-op when disabled',()=>{
 const blank=new Map();
 assert.equal(inspectYellowParcel(blank,'pokeemerald'),null);
 assert.strictEqual(applyYellowParcel(blank,blank,'pokeemerald',{}),blank);
 const valid={version:1,dialogue:Object.fromEntries(PARCEL_DIALOGUE.map(([k])=>[k,'A']))};
 assert.doesNotThrow(()=>validateParcelSettings({sourceYellowParcel:valid}));
 for(const value of [null,{version:2,dialogue:valid.dialogue},{...valid,unknown:1},{...valid,dialogue:[]},{...valid,dialogue:{...valid.dialogue,extra:'a'}},{...valid,dialogue:{...valid.dialogue,clerk:''}}])
  assert.throws(()=>validateParcelSettings({sourceYellowParcel:value}),/parcel/i);
 assert.throws(()=>applyYellowParcel(blank,blank,'pokeemerald',{sourceYellowParcel:valid}),/unchanged reviewed/);
});
test('actual campaign verifies native layout, exact map ownership and scene progression',{skip:!root},()=>{
 const files=load();const profile=inspectYellowParcel(files,'pokeemerald');
 assert.deepEqual({...profile,installed:undefined},{map:'ViridianCity_Mart_Frlg',clerk:[2,3],elm:[4,3],entry:[4,7],approach:[4,4],exit:[4,7],aside:[5,4],installed:undefined});
 assert.equal(inspectYellowParcel(files,'pokefirered'),null);
 const dialogue=defaultParcelDialogue(files);validateParcelDialogue(files,dialogue);
 const settings={sourceYellowParcel:{version:1,dialogue}};
 const output=applyYellowParcel(files,files,'pokeemerald',settings);
 assert.deepEqual([...output].filter(([k,v])=>v!==files.get(k)).map(([k])=>k).sort(),profile.installed?[PARCEL_SCRIPT]:[PARCEL_MAP,PARCEL_SCRIPT].sort());
 const before=JSON.parse(dec.decode(files.get(PARCEL_MAP))),after=JSON.parse(dec.decode(output.get(PARCEL_MAP)));
 const elm=after.object_events.pop();
 if(profile.installed)before.object_events.pop();
 assert.deepEqual(after,before);
 assert.equal(elm.graphics_id,'OBJ_EVENT_GFX_ELM_HNS');assert.equal(elm.flag,'FLAG_TEMP_1');assert.deepEqual([elm.x,elm.y,elm.elevation],[4,3,3]);
 const script=dec.decode(output.get(PARCEL_SCRIPT));const prior=dec.decode(files.get(PARCEL_SCRIPT));
 const unchangedFrom='ViridianCity_Mart_Movement_ApproachCounter::';
 assert.equal(script.slice(script.indexOf(unchangedFrom)),prior.slice(prior.indexOf(unchangedFrom)));
 assert.match(script,/map_script MAP_SCRIPT_ON_TRANSITION, ViridianCity_Mart_StudioElmVisibility/);
 assert.match(script,/map_script_2 VAR_TEMP_1, 1, ViridianCity_Mart_EventScript_ParcelScene/);
 assert.match(script,/checkitem ITEM_OAKS_PARCEL[\s\S]*checkitemspace ITEM_OAKS_PARCEL[\s\S]*additem ITEM_OAKS_PARCEL, 1[\s\S]*goto_if_eq VAR_RESULT, FALSE/);
 assert.match(script,/setvar VAR_PY_FRLG_MAP_SCENE_VIRIDIAN_CITY_MART, 1\n\tsetvar VAR_PY_FRLG_MAP_SCENE_PALLET_TOWN_PROFESSOR_OAKS_LAB, 5/);
 for(const flag of ['FLAG_SYS_POKENAV_GET','FLAG_HAS_MATCH_CALL','FLAG_RECEIVED_POKENAV','FLAG_ADDED_MATCH_CALL_TO_POKENAV','FLAG_ENABLE_PROF_BIRCH_MATCH_CALL'])
  assert.match(script,new RegExp('setflag '+flag));
 assert.doesNotMatch(script,/setflag FLAG_REGISTER_RIVAL_POKENAV/);
 assert.match(script,/emote_exclamation_mark/);
 assert.match(script,/Movement_StudioElmFrameReaction::\n\twalk_up\n\twalk_up\n\tstep_end/);
 assert.match(script,/Movement_StudioElmTurn::\n\tface_down\n\tstep_end/);
 assert.match(script,/Movement_StudioElmNotice::\n\temote_exclamation_mark\n\tdelay_16\n\tdelay_16\n\tstep_end/);
 assert.match(script,/applymovement LOCALID_PLAYER, ViridianCity_Mart_Movement_StudioElmFrameReaction\n\twaitmovement 0\n\tapplymovement LOCALID_VIRIDIAN_MART_STUDIO_ELM, ViridianCity_Mart_Movement_StudioElmTurn\n\twaitmovement 0\n\tplayse SE_PIN\n\tapplymovement LOCALID_VIRIDIAN_MART_STUDIO_ELM, ViridianCity_Mart_Movement_StudioElmNotice/);
 assert.match(script,/Movement_StudioElmApproach::\n\twalk_up\n\tface_up/);
 assert.equal((script.match(/msgreceiveditem .*MUS_RG_OBTAIN_KEY_ITEM/g)||[]).length,1);
 assert.equal((script.match(/playfanfare MUS_REGISTER_MATCH_CALL/g)||[]).length,2);
 assert.match(script,/Movement_StudioElmExit::\n\twalk_down\n\twalk_down\n\twalk_down\n\twalk_down/);
 assert.match(script,/removeobject LOCALID_VIRIDIAN_MART_STUDIO_ELM\n\tsetflag FLAG_TEMP_1/);
 assert.match(script,/Registered PROF\. ELM\\nin the POKéGEAR/);
 assert.equal(inspectYellowParcel(output,'pokeemerald')?.installed,true,'Reviewed installed scene can be reopened.');
 assert.deepEqual(defaultParcelDialogue(output),dialogue);
 assert.strictEqual(applyYellowParcel(output,output,'pokeemerald',settings),output,'Requeue unchanged scene is a no-op.');
 const scriptDrift=new Map(output);scriptDrift.set(PARCEL_SCRIPT,new TextEncoder().encode(script.replace('playse SE_PIN','playse SE_DING_DONG')));
 assert.equal(inspectYellowParcel(scriptDrift,'pokeemerald'),null,'Unexpected executable scene edits fail closed.');
});
test('actual source fails closed on drift and overly long or invalid dialogue',{skip:!root},()=>{
 const files=load(),dialogue=defaultParcelDialogue(files),settings={sourceYellowParcel:{version:1,dialogue}};
 for(const key of [PARCEL_MAP,PARCEL_SCRIPT,'data/layouts/Mart_Frlg/map.bin','src/pokenav_match_call_data.c']){
  const drift=new Map(files),bytes=files.get(key).slice();bytes[0]^=1;drift.set(key,bytes);
  assert.equal(inspectYellowParcel(drift,'pokeemerald'),null);assert.throws(()=>applyYellowParcel(files,drift,'pokeemerald',settings),/unchanged reviewed/);
 }
 assert.throws(()=>validateParcelDialogue(files,{...dialogue,bye:'A'.repeat(100)}),/native message width/);
 assert.throws(()=>validateParcelDialogue(files,{...dialogue,bye:'Bad$'}),/Literal dollar/);
});
