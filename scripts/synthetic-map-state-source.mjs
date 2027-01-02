// Synthetic decomp envelope, no original ROM or private source.
import {placementFixture,rewritePlacementQaModule} from './synthetic-trainer-placement-source.mjs';
import {sha256Small} from '../dist/sha256.js';
const enc=s=>new TextEncoder().encode(s),dec=b=>new TextDecoder().decode(b);
export function mapStateFixture(){
 const f=placementFixture(),files=f.files,put=(p,s)=>files.set(p,enc(s)),get=p=>dec(files.get(p));
 const flag='FLAG_PY_FRLG_RECOVERED_SAPPHIRE',writer='data/pikayellow/maps/FiveIsland_RocketWarehouse_Frlg/scripts.inc';
 put('include/constants/pikayellow_campaign.h',get('include/constants/pikayellow_campaign.h')+'\n#define '+flag+' 0xBB7\n');
 put(writer,'SyntheticWriter::\n\tsetflag '+flag+'\n\tend\n');put('data/event_scripts.s',get('data/event_scripts.s')+'\t.include "'+writer+'"\n');
 for(const p of ['src/scrcmd.c','src/event_data.c','src/field_control_avatar.c','tools/mapjson/mapjson.cpp'])put(p,'Synthetic reviewed transition envelope.\n');
 put('src/overworld.c',[
 'static void LoadCurrentMapData(void)\n{\n gMapHeader = *Overworld_GetMapHeaderByGroupAndId(x,y);\n gSaveBlock1Ptr->mapLayoutId = gMapHeader.mapLayoutId;\n gMapHeader.mapLayout = GetMapLayout(gMapHeader.mapLayoutId);\n}',
 'static void LoadSaveblockMapHeader(void)\n{\n gMapHeader = *Overworld_GetMapHeaderByGroupAndId(x,y);\n gMapHeader.mapLayout = GetMapLayout(gSaveBlock1Ptr->mapLayoutId);\n}',
 'void SetCurrentMapLayout(u16 mapLayoutId)\n{\n gSaveBlock1Ptr->mapLayoutId = mapLayoutId;\n gMapHeader.mapLayout = GetMapLayout(mapLayoutId);\n}',
 'static void LoadMapFromWarp(bool32 a1)\n{\n LoadCurrentMapData();\n LoadObjEventTemplatesFromHeader();\n ClearTempFieldEventData();\n RunOnTransitionMapScript();\n InitMap();\n}',
 'void LoadMapFromCameraTransition(u8 mapGroup, u8 mapNum)\n{\n LoadCurrentMapData();\n RunOnTransitionMapScript();\n InitMap();\n}',
 'void CB2_ContinueSavedGame(void)\n{\n LoadSaveblockMapHeader();\n InitMapFromSavedGame();\n}'
 ].join('\n'));
 put('src/event_object_movement.c','Synthetic reviewed NPC visibility envelope.\n');put('include/constants/flags.h',get('include/constants/flags.h')+'\n#define TEMP_FLAGS_START 0x0\n#define FLAG_TEMP_F      (TEMP_FLAGS_START + 0xF)  // Unused Flag\n');
 const nativeFiles=['asm/macros/event.inc','src/scrcmd.c','src/fieldmap.c','src/event_data.c','src/field_control_avatar.c','tools/mapjson/mapjson.cpp'];
 return {...f,flag,mapStateProfile:Object.fromEntries(nativeFiles.map(p=>[p,sha256Small(files.get(p))]))};
}
export function rewriteMapStateQaModule(name,text,f){text=rewritePlacementQaModule(name,text,f);if(name==='source-map-states.js'){const pattern=/const PROFILE=\{[\s\S]*?\n\};/;if(!pattern.test(text))throw Error('Missing exact map-state profile anchor');return text.replace(pattern,'const PROFILE='+JSON.stringify(f.mapStateProfile)+';').replace(/NPC_ENGINE_HASH='[a-f0-9]{64}'/,'NPC_ENGINE_HASH='+JSON.stringify(sha256Small(f.files.get('src/event_object_movement.c'))));}return text;}

export function mapStateDoorFixture(){const f=mapStateFixture(),files=f.files,get=p=>JSON.parse(dec(files.get(p))),put=(p,j)=>files.set(p,enc(JSON.stringify(j))),target='PB_TestGarden',mp='data/maps/'+f.map+'/map.json',dp='data/maps/'+target+'/map.json',doc=get(mp),layouts=get('data/layouts/layouts.json'),row=layouts.layouts[0],groups=get('data/maps/map_groups.json'),newRow={...row,id:'LAYOUT_PB_TEST_GARDEN',name:target+'_Layout',blockdata_filepath:'data/layouts/'+target+'/map.bin',border_filepath:'data/layouts/'+target+'/border.bin'};files.set(newRow.blockdata_filepath,files.get(row.blockdata_filepath).slice());files.set(newRow.border_filepath,files.get(row.border_filepath).slice());put(dp,{...doc,id:'MAP_PB_TEST_GARDEN',name:target,layout:newRow.id,coord_events:[],warp_events:[],object_events:[],bg_events:[],connections:null});layouts.layouts.push(newRow);put('data/layouts/layouts.json',layouts);groups.gGroup.push(target);put('data/maps/map_groups.json',groups);const p='data/maps/'+target+'/scripts.inc';files.set(p,enc(target+'_MapScripts::\n\t.byte 0\n'));files.set('data/event_scripts.s',enc(dec(files.get('data/event_scripts.s'))+'\n\t.include "'+p+'"\n'));const dv=new DataView(files.get(row.blockdata_filepath).buffer);dv.setUint16(33*2,dv.getUint16(33*2,true)|0x400,true);return {...f,target};}

export function mapStateNpcFixture(f=mapStateFixture()){const p='data/maps/'+f.map+'/map.json',sp='data/pikayellow/maps/'+f.map+'/scripts.inc',doc=JSON.parse(dec(f.files.get(p)));doc.object_events.push({type:'object',local_id:'1',graphics_id:'OBJ_EVENT_GFX_HIKER_FRLG',x:5,y:5,elevation:3,movement_type:'MOVEMENT_TYPE_FACE_DOWN',movement_range_x:0,movement_range_y:0,trainer_type:'TRAINER_TYPE_NONE',trainer_sight_or_berry_tree_id:'0',script:'PracticeNpc',flag:'0'});f.files.set(p,enc(JSON.stringify(doc)));f.files.set(sp,enc(dec(f.files.get(sp))+'\nPracticeNpc::\n\tmsgbox PracticeText, MSGBOX_NPC\n\tend\nPracticeText:\n\t.string "Hello$"\n'));return f;}

export const mapStateDoorNpcFixture=()=>mapStateNpcFixture(mapStateDoorFixture());
