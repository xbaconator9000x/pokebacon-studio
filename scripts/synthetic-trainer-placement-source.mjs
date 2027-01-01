// Synthetic authored source envelope; no original ROM/game source or private project data.
import {trainerFixture} from './synthetic-trainer-team-source.mjs';
import {sha256Small} from '../dist/sha256.js';
const enc=s=>new TextEncoder().encode(s),dec=b=>new TextDecoder().decode(b);
export function placementFixture(){
 const {files,profile}=trainerFixture(),put=(p,s)=>files.set(p,typeof s==='string'?enc(s):s),get=p=>dec(files.get(p)),json=(p,v)=>put(p,JSON.stringify(v));
 const map='PracticeTown_Frlg',layout='LAYOUT_PRACTICE_TOWN',lf='data/layouts/'+map;
 for(const k of [...files.keys()])if(k.includes('/EarlyTown/')||k.includes('/EmeraldTown/'))files.delete(k);
 json('data/maps/map_groups.json',{group_order:['gGroup'],gGroup:[map]});
 json('data/layouts/layouts.json',{layouts_table_label:'gMapLayouts',layouts:[{id:layout,name:map+'_Layout',width:10,height:10,layout_version:'frlg',game_version:'frlg',primary_tileset:'gTileset_Primary',secondary_tileset:'gTileset_Secondary',border_width:2,border_height:2,border_filepath:lf+'/border.bin',blockdata_filepath:lf+'/map.bin'}]});
 let grid=new Uint8Array(200),v=new DataView(grid.buffer);for(let y=0;y<10;y++)for(let x=0;x<10;x++)v.setUint16((y*10+x)*2, x===0||y===0||x===9||y===9?0x3402:0x3001,true);
 put(lf+'/map.bin',grid);put(lf+'/border.bin',new Uint8Array(8));
 json('data/maps/'+map+'/map.json',{id:'MAP_PRACTICE_TOWN',name:map,layout,game_version:'frlg',map_type:'MAP_TYPE_TOWN',connections:null,object_events:[],warp_events:[],coord_events:[],bg_events:[]});
 put('data/maps/'+map+'/scripts.inc',map+'_MapScripts::\n\t.byte 0\n');
 put('data/pikayellow/maps/'+map+'/scripts.inc',map+'_MapScripts::\n\t.byte 0\n');
 put('data/event_scripts.s','.if IS_PIKAYELLOW\n\t.include "data/pikayellow/maps/'+map+'/scripts.inc"\n.else\n\t.include "data/maps/'+map+'/scripts.inc"\n.endif\n');
 put('include/global.fieldmap.h',get('include/global.fieldmap.h')+'\n#define METATILE_ATTR_BEHAVIOR_MASK 0xFF\n#define METATILE_ATTR_LAYER_MASK 0xF000\n#define METATILE_ATTR_BEHAVIOR_MASK_FRLG 0x1FF\n#define METATILE_ATTR_LAYER_MASK_FRLG 0x60000000\n');
 put('src/fieldmap.c',get('src/fieldmap.c')+'\nif (layoutVersion == LAYOUT_VERSION_FRLG) return GetAttributeByMetatileIdAndMapLayoutFrlg(id);\n[METATILE_ATTRIBUTE_ENCOUNTER_TYPE] = 0x07000000\n');
 put('include/constants/metatile_behaviors_frlg.h','#define MB_FRLG_NORMAL 0\n');put('include/constants/metatile_behaviors.h','#define MB_TALL_GRASS 2\n');
 put('include/constants/pikayellow_campaign.h','#define TRAINER_PY_STUDIO_MOON_PAIR 863\n#define PY_TRAINER_COUNT 1488\n#define PY_TRAINER_BASE 864\n');
 put('include/constants/flags.h','#define PY_TRAINER_FLAG(id) ((id) < PY_TRAINER_BASE ? TRAINER_FLAGS_START + (id) : 0)\n');
 let keys=['include/constants/flags.h','include/constants/opponents.h','include/constants/opponents_hns.h','include/constants/opponents_frlg.h','include/constants/event_objects.h','src/trainer_see.c','src/battle_setup.c'];
 for(const p of keys)if(!files.has(p))put(p,'/* synthetic authored profile */\n');
 put('src/fonts.c','gFontNormalLatinGlyphWidths[] = {'+Array(256).fill(6).join(',')+'};');
 put('src/menu.c','sStandardTextBox_WindowTemplates[] = { {.height = 4, .width = 28,}, };\nu16 AddTextPrinterParameterized2() { printer.x = 0; printer.letterSpacing = 0; }\nAddTextPrinterParameterized2(0, FONT_NORMAL, gStringVar4,');
 put('src/text.c','[FONT_NORMAL] = {.letterSpacing = 0, .maxLetterHeight = 16,}');
 put('charmap.txt',Array.from(' ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!?.').map((c,i)=>"'" +c+"' = "+i.toString(16).padStart(2,'0').toUpperCase()).join('\n'));
 put('include/constants/global.h','#define PLAYER_NAME_LENGTH 7\n#define POKEMON_NAME_LENGTH 10\n');
 put('asm/macros/event.inc','/* synthetic reviewed double-battle macro envelope; no native assets */\n');
 return{files,profile,engineProfile:Object.fromEntries(keys.map(p=>[p,sha256Small(files.get(p))])),map};
}
export function rewritePlacementQaModule(name,text,f){if(name==='source-trainer-teams.js'){const a='const reviewed=trainerTeamTools(REVIEWED_PROFILE);';if(!text.includes(a))throw Error('Missing exact synthetic test anchor');return text.replace(a,()=> 'const reviewed=trainerTeamTools('+JSON.stringify(f.profile)+');');}if(name==='source-trainer-placement.js'){const a=/const ENGINE_FILES=\{[\s\S]*?\n\};/;if(!a.test(text))throw Error('Missing exact synthetic placement profile anchor');return text.replace(a,()=> 'const ENGINE_FILES='+JSON.stringify(f.engineProfile)+';').replace(/const DOUBLE_MACRO_SHA='[a-f0-9]{64}';/,()=>"const DOUBLE_MACRO_SHA='"+sha256Small(f.files.get('asm/macros/event.inc'))+"';");}return text;}
