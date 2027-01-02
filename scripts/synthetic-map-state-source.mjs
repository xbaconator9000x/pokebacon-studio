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
 'static void LoadMapFromWarp(bool32 a1)\n{\n LoadCurrentMapData();\n RunOnTransitionMapScript();\n InitMap();\n}',
 'void LoadMapFromCameraTransition(u8 mapGroup, u8 mapNum)\n{\n LoadCurrentMapData();\n RunOnTransitionMapScript();\n InitMap();\n}',
 'void CB2_ContinueSavedGame(void)\n{\n LoadSaveblockMapHeader();\n InitMapFromSavedGame();\n}'
 ].join('\n'));
 const nativeFiles=['asm/macros/event.inc','src/scrcmd.c','src/fieldmap.c','src/event_data.c','src/field_control_avatar.c','tools/mapjson/mapjson.cpp'];
 return {...f,flag,mapStateProfile:Object.fromEntries(nativeFiles.map(p=>[p,sha256Small(files.get(p))]))};
}
export function rewriteMapStateQaModule(name,text,f){text=rewritePlacementQaModule(name,text,f);if(name==='source-map-states.js'){const pattern=/const PROFILE=\{[\s\S]*?\n\};/;if(!pattern.test(text))throw Error('Missing exact map-state profile anchor');return text.replace(pattern,'const PROFILE='+JSON.stringify(f.mapStateProfile)+';');}return text;}
