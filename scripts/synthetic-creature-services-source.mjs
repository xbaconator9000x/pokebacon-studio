import {OLD_TRADE_WIRED,OLD_TRADE_NAME} from '../dist/source-creature-trade-native.js';
// Entirely synthetic QA source; no copyrighted ROM assets or private inputs.
import {trainerPartyFixture,rewriteTrainerPartyFixture} from './synthetic-trainer-party-source.mjs';
import {REVIEWED_CREATURE_SERVICE_PROFILE} from '../dist/source-creature-services.js';
import {sha256Small} from '../dist/sha256.js';
const enc=s=>new TextEncoder().encode(s),dec=b=>new TextDecoder().decode(b);
export function creatureServiceFixture(){
 const f=trainerPartyFixture(),files=f.files,put=(p,s)=>files.set(p,enc(s)),read=p=>dec(files.get(p));
 const family='src/data/pokemon/species_info/gen_1_families.h',config='include/config/pokemon.h',enabled='include/config/species_enabled.h';
 put(config,'#define P_UPDATED_ABILITIES GEN_LATEST\n');put(enabled,'#define P_FAMILY_PRACTICE TRUE\n');
 put(family,read(family).replace('        .levelUpLearnset','        .abilities = { ABILITY_PRACTICE, ABILITY_NONE, ABILITY_HIDDEN },\n        .levelUpLearnset'));
 for(const p of [family,config])f.learnProfile[p]=sha256Small(files.get(p));
 put('include/constants/event_objects.h','#define OBJ_EVENT_GFX_HIKER_FRLG 4\n#define OBJ_EVENT_GFX_GENTLEMAN 5\n');
 // Existing trainer profile may pin event graphics.
 for(const profile of [f.profile.files,f.engineProfile,f.policyProfile])if(profile?.['include/constants/event_objects.h'])profile['include/constants/event_objects.h']=sha256Small(files.get('include/constants/event_objects.h'));
 put('charmap.txt',read('charmap.txt')+"'é' = 78\nSTR_VAR_1 = FD 02\nSTR_VAR_2 = FD 03\n");
 // Preserve the inherited synthetic learnset and stat-rule pins after adding a native nature.
 put('include/constants/pokemon.h',read('include/constants/pokemon.h')+'#define NATURE_MODEST 15\n');
 f.learnProfile['include/constants/pokemon.h']=sha256Small(files.get('include/constants/pokemon.h'));
 put('include/constants/trade.h','enum NativeTrade\n{\n    INGAME_TRADE_SEEL,\n};\n');
 put('src/data/trade.h','static const struct InGameTrade sIngameTrades[] =\n{\n    [INGAME_TRADE_SEEL] =\n    {\n    }\n};\n');
 put('src/trade.c','/* Synthetic native trade slot anchors */\n'+OLD_TRADE_WIRED+'\n'+OLD_TRADE_NAME+'\n');
 for(const p of Object.keys(REVIEWED_CREATURE_SERVICE_PROFILE.pins))if(!files.has(p))put(p,'/* Synthetic reviewed '+p+' */\n');
 f.creatureProfile={...REVIEWED_CREATURE_SERVICE_PROFILE,pins:Object.fromEntries(Object.keys(REVIEWED_CREATURE_SERVICE_PROFILE.pins).map(p=>[p,sha256Small(files.get(p))])),tradeHeader:sha256Small(files.get('include/constants/trade.h')),tradeTable:sha256Small(files.get('src/data/trade.h'))};
 return f;
}
export function rewriteCreatureServiceFixture(n,text,f){
 text=rewriteTrainerPartyFixture(n,text,f);
 if(n==='source-trainer-learn-methods.js')text=text.replace(/const speciesConfigPin='[^']+'/,"const speciesConfigPin='"+sha256Small(f.files.get('include/config/species_enabled.h'))+"'");
 if(n==='source-trainer-teams.js')text=text.replace(/'include\/constants\/pokemon.h':'[a-f0-9]{64}'/,"'include/constants/pokemon.h':'"+sha256Small(f.files.get('include/constants/pokemon.h'))+"'");
 if(n==='source-creature-services.js')text=text.replace(/export const REVIEWED_CREATURE_SERVICE_PROFILE=Object\.freeze\(\{[^\n]+\}\);/,'export const REVIEWED_CREATURE_SERVICE_PROFILE=Object.freeze('+JSON.stringify(f.creatureProfile)+');');
 return text;
}
