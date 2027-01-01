import {sha256Small} from '../dist/sha256.js';
import {placementFixture} from './synthetic-trainer-placement-source.mjs';
import {giftTools,DEFAULT_GIFT_DIALOGUE} from '../dist/source-gift-events.js';
const enc=s=>new TextEncoder().encode(s),dec=b=>new TextDecoder().decode(b);
export const wild='#include "wild_encounter.h"\nvoid Test(void) {\n    {\n        CreateWildMon(species, level);\n    }\n    return TRUE;\n}';
export function giftFixture(){
 const {files,map}=placementFixture(),put=(p,t)=>files.set(p,enc(t)),event='data/maps/'+map+'/map.json';
 put('src/wild_encounter.c',wild);
 const campaign='include/constants/pikayellow_campaign.h';
 put(campaign,dec(files.get(campaign))+'\n#define PY_PROGRESSION_FLAG_BASE 0xE70\n#define PY_PROGRESSION_FLAG_BYTES 64\n#define FLAG_PY_FRLG_BADGE03_GET 0xBF5\n');
 put('include/constants/species.h','#define SPECIES_BULBASAUR 1\n#define SPECIES_CHARMANDER 4\n#define SPECIES_PRACTICEFOX 9\n');
 put('include/constants/event_objects.h','#define OBJ_EVENT_GFX_YOUNGSTER 1\n');
 put('include/config/species_enabled.h',[1,2,3,4].map(n=>'#define P_GEN_'+n+'_POKEMON TRUE').join('\n'));
 for(const n of [1,2,3,4])put('src/data/pokemon/species_info/gen_'+n+'_families.h',n===1?'[SPECIES_BULBASAUR] = {0}, [SPECIES_CHARMANDER] = {0}, [SPECIES_PRACTICEFOX] = {0},':'// Practice');
 put('src/data/wild_encounters.json',JSON.stringify({wild_encounter_groups:[{label:'gWildMonHeaders',for_maps:true,encounters:[{map:'MAP_PRACTICE_TOWN',base_label:'Practice',land_mons:{encounter_rate:20,mons:Array(12).fill({species:'SPECIES_PRACTICEFOX',min_level:3,max_level:5})}}]}]}));
 const profile={id:'synthetic-gift',wild:sha256Small(files.get('src/wild_encounter.c')),files:{}};
 const p={slot:0,name:'Practice gift',species:'SPECIES_BULBASAUR',level:10,map,x:3,y:3,gfx:'OBJ_EVENT_GFX_YOUNGSTER',facing:'down',condition:{kind:'friendship',value:255},display:null,rareMaps:['MAP_PRACTICE_TOWN'],chance:1,dialogue:{...DEFAULT_GIFT_DIALOGUE,offer:'Will you take this friend?',party:'You received Bulbasaur!',pc:'Your new friend went to the PC.',full:'Please make room first.'}};
 return{files,map,event,p,profile,tools:giftTools(profile)};
}
