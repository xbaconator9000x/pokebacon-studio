// Native decomp gameplay options. Require the original function structure and
// preserve original formatting/CRLF; custom implementations remain untouched.
import {sourceText,sourceBytes} from './source-archive.js';
import {crc32} from './zip.js';
import {hnsEconomyAnchor,HNS_WHITEOUT_ID} from './source-hns-economy.js';
const SAFARI='src/safari_zone.c',FISHING='src/field_player_avatar.c',BIKE='src/bike.c';
const MIRAGE='src/time_events.c',GAME_CLEAR='src/post_battle_event_funcs.c';
const MIRAGE_RATE=MIRAGE+'::POKEBACON_MIRAGE_DAILY_BONUS',MIRAGE_CLEAR=MIRAGE+'::POKEBACON_MIRAGE_AFTER_GAME_CLEAR';
const OVERWORLD='src/overworld.c',PARTY_MENU='src/party_menu.c',ITEM_USE='src/item_use.c';
const BIKE_INDOORS=OVERWORLD+'::POKEBACON_BIKE_INDOORS',FLY_EARLY=PARTY_MENU+'::POKEBACON_FLY_WITHOUT_BADGE';
const RUN_INDOORS=BIKE+'::POKEBACON_RUN_INDOORS',RUN_EARLY=FISHING+'::POKEBACON_RUN_WITHOUT_SHOES';
const IV_EV_PATH='include/config/summary_screen.h',IV_EV_ID=IV_EV_PATH+'::POKEBACON_IV_EV_SUMMARY';
const NATURE_GLOBAL_ID=IV_EV_PATH+'::P_SUMMARY_SCREEN_NATURE_COLORS';
const NATURE_SOURCE_ID='src/pokemon_summary_screen.c::POKEBACON_NATURE_STATS_ONLY';
const STOCK_SUMMARY='src/pokemon_summary_screen.c',STOCK_IV_EV_ID=STOCK_SUMMARY+'::POKEBACON_STOCK_IV_EV_SUMMARY';
const SAFARI_ID=SAFARI+'::POKEBACON_SAFARI_STEPS',FISHING_ID=FISHING+'::POKEBACON_SIMPLE_FISHING';
const SAFARI_BALLS_ID=SAFARI+'::POKEBACON_SAFARI_BALLS',SAFARI_FEE_ID=SAFARI+'::POKEBACON_SAFARI_FEE';
const FR_SAFARI_SCRIPTS='data/maps/FuchsiaCity_SafariZone_Entrance/scripts.inc',FR_SAFARI_TEXT='data/maps/FuchsiaCity_SafariZone_Entrance/text.inc';
const BATTLE_UTIL='src/battle_util.c',NEW_GAME='src/new_game.c';
const WALK_COUNTERS='src/field_control_avatar.c',FIELD_POISON='src/field_poison.c';
const POISON_INTERVAL=WALK_COUNTERS+'::POKEBACON_FIELD_POISON_INTERVAL',FRIENDSHIP_INTERVAL=WALK_COUNTERS+'::POKEBACON_WALK_FRIENDSHIP_INTERVAL';
const OBEDIENCE_LEVELS=[10,30,50,70],OBEDIENCE_IDS=OBEDIENCE_LEVELS.map((_,i)=>BATTLE_UTIL+'::POKEBACON_OBEDIENCE_BADGE_'+(i*2));
const START_MONEY=NEW_GAME+'::POKEBACON_STARTING_MONEY';
const DAYCARE='src/daycare.c',DAYCARE_CONSTANTS='include/constants/daycare.h';
const DAYCARE_OPTIONS=['EGG_PRODUCTION_INTERVAL','EGG_HATCH_INTERVAL','EGG_LOW_CHANCE','EGG_MEDIUM_CHANCE','EGG_HIGH_CHANCE'].map(n=>DAYCARE+'::POKEBACON_'+n);
const DAYCARE_DEFAULTS=[256,256,20,50,70];
const daycareLabels=['Egg production check interval (steps)','Egg hatch-cycle interval (steps)','Egg chance: low compatibility (%)','Egg chance: medium compatibility (%)','Egg chance: high compatibility (%)'];
const daycareDescriptions=[
 'Reviewed stock FireRed/Emerald source. Change how often a compatible Day Care pair is checked. The stock first check is at step 255, then every 256 steps. Existing pending eggs and incompatible pairs are unchanged.',
 'Reviewed stock FireRed/Emerald source. Change walking steps per egg cycle (1–256). 256 keeps the original 8-bit counter and first check at 255; shorter intervals reset the existing counter. Species egg cycles, Bad Egg checks and Emerald Flame Body/Magma Armor effects stay intact.',
 'Chance per production check for the low-compatibility tier. Parent compatibility, egg groups and dialogue remain native. 0 never; 100 always.',
 'Chance per production check for the medium-compatibility tier. Parent compatibility, egg groups and dialogue remain native. 0 never; 100 always.',
 'Chance per production check for the high-compatibility tier. Parent compatibility, egg groups and dialogue remain native. 0 never; 100 always.'
];
const RODS=['Old Rod','Good Rod','Super Rod'];
const ROD_OPTIONS=['OLD_ROD_BITE_CHANCE','GOOD_ROD_BITE_CHANCE','SUPER_ROD_BITE_CHANCE','OLD_ROD_REEL_FRAMES','GOOD_ROD_REEL_FRAMES','SUPER_ROD_REEL_FRAMES','FISHING_ABILITY_BONUS'].map(n=>FISHING+'::POKEBACON_'+n);
const ROD_DEFAULTS=[50,50,50,36,33,30,85];
const WILD='src/wild_encounter.c';
const REPEL_ITEMS=['ITEM_REPEL','ITEM_SUPER_REPEL','ITEM_MAX_REPEL'];
const REPEL_IDS=REPEL_ITEMS.map(n=>ITEM_USE+'::POKEBACON_'+n.slice(5)+'_STEPS');
const REPEL_ALL=WILD+'::POKEBACON_REPEL_ALL_LEVELS';
const BATTLE_COMMANDS='src/battle_script_commands.c',MONEY='src/money.c';
const PRIZE_MONEY=BATTLE_COMMANDS+'::POKEBACON_TRAINER_PRIZE_PERCENT';
const FR_WHITEOUT=OVERWORLD+'::POKEBACON_FR_WHITEOUT_PERCENT',EM_WHITEOUT=OVERWORLD+'::POKEBACON_EM_WHITEOUT_WALLET_PERCENT';
const POKEMON_CONSTANTS='include/constants/pokemon.h',POKEMON_SOURCE='src/pokemon.c',POKEMON_MAIN_HEADER='include/pokemon.h';
const SHINY_ODDS=POKEMON_CONSTANTS+'::SHINY_ODDS';
const EXP_OPTIONS=['WILD_EXP_PERCENT','TRAINER_EXP_PERCENT'].map(n=>BATTLE_COMMANDS+'::POKEBACON_'+n);
const CONTROLLER='src/battle_controllers.c',CONTROLLER_PLAYER='src/battle_controller_player.c',CONTROLLER_HEADER='include/battle_controllers.h';
const definitions={
 [SHINY_ODDS]:{id:SHINY_ODDS,path:POKEMON_CONSTANTS,name:'SHINY_ODDS',category:'Pokémon & growth',type:'number',min:0,max:32768,locked:false,label:'Shiny chance (out of 65,536)',description:'Reviewed stock FireRed/Emerald source. Native chance is this number divided by 65,536: 8 = 1 in 8,192, 16 = 1 in 4,096, 64 = 1 in 1,024. 0 disables shininess; maximum 32,768 keeps native non-shiny generation practical. This changes how ALL existing Pokémon are classified, including old saves. Use a fresh test save. Pokémon explicitly created non-shiny still use the native reroll.'},
 ...Object.fromEntries(EXP_OPTIONS.map((id,i)=>[id,{id,path:BATTLE_COMMANDS,name:id.split('::')[1],category:'Pokémon & growth',type:'number',min:1,max:500,locked:false,label:(i?'Trainer':'Wild')+' battle experience (%)',description:'Reviewed stock FireRed/Emerald source. 100 restores the original amount. Scales final per-Pokémon battle EXP once, after native participation, Exp. Share, Lucky Egg and traded bonuses. Positive amounts remain at least 1; edited reward is capped at 32,767 to fit the native signed EXP controller. Does not change EV yield, level caps, scripted rewards or excluded battle types.'}])),

 [PRIZE_MONEY]:{id:PRIZE_MONEY,path:BATTLE_COMMANDS,name:'POKEBACON_TRAINER_PRIZE_PERCENT',category:'Economy',type:'number',min:0,max:500,locked:false,label:'Trainer battle prize money (%)',description:'Reviewed stock FireRed/Emerald source. 100 restores the native prize exactly; 0 disables prize money; 200 doubles it. Includes native class, levels, double-battle and held-item multipliers first. Custom amounts are capped at 99,999 to fit the native five-digit message. Pay Day, wallet limit, shops and other rewards are unchanged.'},
 [HNS_WHITEOUT_ID]:{id:HNS_WHITEOUT_ID,path:BATTLE_COMMANDS,name:'POKEBACON_HNS_WHITEOUT_PERCENT',category:'Economy',type:'number',min:0,max:500,locked:false,label:'Money lost on blackout: native penalty scale (%)',description:'Reviewed Heart & Soul / Yellow source. 100 keeps the native highest-level and badge calculation; 0 loses nothing, 200 doubles it. The loss is capped by the wallet and the existing five-digit message. Healing, respawn, Nuzlocke and Mom savings are unchanged.'},
 [FR_WHITEOUT]:{id:FR_WHITEOUT,path:OVERWORLD,name:'POKEBACON_FR_WHITEOUT_PERCENT',category:'Economy',type:'number',min:0,max:500,locked:false,label:'Money lost on blackout: native penalty scale (%)',description:'Reviewed FireRed source. 100 keeps the native highest-level/badge penalty; 0 loses nothing; 200 doubles it. The same calculation is used for the loss message and actual wallet deduction. Cannot lose more than the wallet contains.'},
 [EM_WHITEOUT]:{id:EM_WHITEOUT,path:OVERWORLD,name:'POKEBACON_EM_WHITEOUT_WALLET_PERCENT',category:'Economy',type:'number',min:0,max:101,locked:false,label:'Money lost on blackout',description:'Native Emerald loses half the wallet. Set a different penalty without changing healing or respawn.',details:'FireRed-style is available with the verified stock Pokémon, badge and wallet functions. It uses the highest valid non-egg party level × 4 × badge multiplier (2, 4, 6, 9, 12, 16, 20, 25, 30). Losing never exceeds the wallet. Fixed percentages round the remaining balance down, preserving native Emerald rounding.'},

 ...Object.fromEntries(REPEL_IDS.map((id,i)=>[id,{id,path:ITEM_USE,name:id.split('::')[1],category:'Encounters & Repels',type:'number',min:0,max:65535,locked:false,label:['Repel','Super Repel','Max Repel'][i]+' duration override (steps)',description:'Reviewed stock FireRed/Emerald source. 0 uses this item’s existing game data (normally '+[100,200,250][i]+'); 1–65535 overrides the duration on its next use. Consumption, already-active refusal and existing saves remain native.'}])),
 [REPEL_ALL]:{id:REPEL_ALL,path:WILD,name:'POKEBACON_REPEL_ALL_LEVELS',category:'Encounters & Repels',type:'boolean',locked:false,label:'Repel blocks all wild levels',description:'While a Repel is active, blocks every level of encounter that already checks Repel, including roaming Pokémon where applicable. Does not add Repel to scripted or fishing encounters that bypass the native check. Original item duration and step countdown remain intact.'},
 ...Object.fromEntries(ROD_OPTIONS.map((id,i)=>[id,{id,path:FISHING,name:id.split('::')[1],category:'Fishing',type:'number',min:i>=3&&i<6?1:0,max:i>=3&&i<6?600:100,locked:false,
 label:i===6?'Fishing ability extra bite chance (%)':RODS[i%3]+(i<3?' base bite chance (%)':' reaction window (frames)'),
 description:i===6?'Reviewed stock Emerald source. Extra bite attempt for a non-egg lead with Suction Cups or Sticky Hold, before the rod’s normal bite chance. Stock 85%; 0 disables the extra chance, 100 guarantees a bite where fishing encounters exist.':i<3?'Reviewed stock FireRed/Emerald source. Chance of a bite where this map has fishing encounters, separate from species weights. Stock 50%; Emerald’s ability bonus is checked first. 0 means no regular bite, 100 always gets a regular bite.':'Reviewed stock FireRed/Emerald source. Frames to press A after a bite (60 frames ≈ one second). Includes normal timeout behavior and works with simplified fishing where supported. Stock '+ROD_DEFAULTS[i]+'.'}])),

 ...Object.fromEntries(DAYCARE_OPTIONS.map((id,i)=>[id,{id,path:DAYCARE,name:id.split("::")[1],label:daycareLabels[i],category:"Breeding & Day Care",type:"number",min:i<2?1:0,max:i===0?4096:i===1?256:100,locked:false,description:daycareDescriptions[i]}])),
 [POISON_INTERVAL]:{id:POISON_INTERVAL,path:WALK_COUNTERS,name:'POKEBACON_FIELD_POISON_INTERVAL',label:'Overworld poison damage interval (steps)',category:'World & travel',type:'number',min:0,max:255,locked:false,description:'Reviewed FireRed/Emerald source. 0 disables walking poison damage and its screen flash/whiteout trigger without curing the status or changing battles. 1–255 sets eligible steps between native poison ticks. Existing map and movement exclusions remain. Rebuild to apply.'},
 [FRIENDSHIP_INTERVAL]:{id:FRIENDSHIP_INTERVAL,path:WALK_COUNTERS,name:'POKEBACON_WALK_FRIENDSHIP_INTERVAL',label:'Walking friendship interval (steps)',category:'World & travel',type:'number',min:1,max:4096,locked:false,description:'Reviewed FireRed/Emerald source. Sets eligible steps between native party friendship checks; friendship gain, eligibility, held items and all other step-based events retain their native rules. Stock is 128. Rebuild to apply.'},
 ...Object.fromEntries(OBEDIENCE_IDS.map((id,i)=>[id,{id,path:BATTLE_UTIL,name:id.split('::')[1],label:'Traded Pokémon obedience level ('+(i===0?'before second Gym badge':'after Gym badge '+(i*2))+')',category:'Battle & progression',type:'number',min:1,max:100,locked:false,description:'Reviewed stock FireRed/Emerald source. Guaranteed obedience up to this level for traded Pokémon at this badge milestone; above it, native disobedience logic still applies. Set to 100 for unrestricted level. Original trainer, eighth badge, special encounter and battle type rules stay unchanged. Each milestone is independent; choose increasing levels for usual progression. Rebuild to apply.'}])),
 [START_MONEY]:{id:START_MONEY,path:NEW_GAME,name:'POKEBACON_STARTING_MONEY',label:'Starting money for new games',category:'Starting options',type:'number',min:0,max:999999,locked:false,description:'Reviewed stock FireRed/Emerald source. Set the initial wallet amount for new saves only. Existing saves, trainer rewards and shops are untouched. Rebuild to apply.'},
 [BIKE_INDOORS]:{id:BIKE_INDOORS,path:OVERWORLD,name:'POKEBACON_BIKE_INDOORS',label:'Ride bicycles indoors (override map setting)',category:'World & travel',type:'boolean',locked:false,description:'Reviewed stock FireRed/Emerald source. Allows using and retaining a bicycle on indoor maps. Water, blocked tiles, rails, other map restrictions and bicycle ownership stay unchanged. Rebuild to apply.'},
 [FLY_EARLY]:{id:FLY_EARLY,path:PARTY_MENU,name:'POKEBACON_FLY_WITHOUT_BADGE',label:'Use Fly before its Gym badge',category:'World & travel',type:'boolean',locked:false,description:'Reviewed stock FireRed/Emerald source. Removes only Fly’s field-use badge check, not other HM checks. Still requires a Pokémon knowing Fly, an allowed departure map and the native destination rules. Does not award badges. Rebuild to apply.'},
 [MIRAGE_RATE]:{id:MIRAGE_RATE,path:MIRAGE,name:'POKEBACON_MIRAGE_DAILY_BONUS',label:'Mirage Island extra daily chance (%)',category:'World & travel',type:'number',min:0,max:100,locked:false,description:'Reviewed stock Emerald source. 0 keeps normal party personality matching; 100 always appears. Extra chance uses the existing daily seed (no reroll on map entry), and original matching still works. Rebuild to apply.'},
 [MIRAGE_CLEAR]:{id:MIRAGE_CLEAR,path:MIRAGE,name:'POKEBACON_MIRAGE_AFTER_GAME_CLEAR',label:'Mirage Island always after Elite Four',category:'World & travel',type:'boolean',locked:false,description:'Reviewed stock Emerald source. Guarantees appearance after the game-clear/Hall of Fame flag; before completion the regular and extra daily chances apply. Does not change progression flags. Rebuild to apply.'},
 [RUN_INDOORS]:{id:RUN_INDOORS,path:BIKE,name:'POKEBACON_RUN_INDOORS',label:'Run indoors (override map setting)',category:'World & travel',type:'boolean',locked:false,description:'Reviewed FireRed/Emerald movement source. Allows running on indoor maps even when the map disallows it. Keeps blocked tiles, other map restrictions and the Running Shoes requirement. Rebuild to apply.'},
 [RUN_EARLY]:{id:RUN_EARLY,path:FISHING,name:'POKEBACON_RUN_WITHOUT_SHOES',label:'Run before receiving Running Shoes',category:'World & travel',type:'boolean',locked:false,description:'Reviewed FireRed/Emerald movement source. Hold B to run without waiting for the story unlock. Existing story flags and map/tile restrictions stay unchanged. Rebuild to apply.'},
 [SAFARI_BALLS_ID]:{id:SAFARI_BALLS_ID,path:SAFARI,name:'POKEBACON_SAFARI_BALLS',label:'Safari Zone balls per visit',category:'World & travel',type:'number',min:1,max:99,locked:false,description:'Reviewed FireRed source. Sets starting Safari Balls and the entrance receipt together. Rebuild to apply.'},
 [SAFARI_FEE_ID]:{id:SAFARI_FEE_ID,path:FR_SAFARI_SCRIPTS,name:'POKEBACON_SAFARI_FEE',label:'Safari Zone admission fee',category:'World & travel',type:'number',min:1,max:9999,locked:false,description:'Reviewed FireRed source. Sets both the admission affordability check and deduction, plus both price prompts. Rebuild to apply.'},
 [NATURE_GLOBAL_ID]:{id:NATURE_GLOBAL_ID,path:IV_EV_PATH,name:'P_SUMMARY_SCREEN_NATURE_COLORS',label:'Nature stat colours (Emerald Expansion source)',category:'Interface',type:'boolean',locked:false,description:'The imported engine’s built-in red/blue nature colours. Enabled by default in reviewed Emerald Expansion. Disable to remove all nature colours; enable the separate Stats-only restriction to keep IV/EV values neutral. Rebuild source.'},
 [NATURE_SOURCE_ID]:{id:NATURE_SOURCE_ID,path:STOCK_SUMMARY,name:'POKEBACON_NATURE_STATS_ONLY',label:'Restrict nature colours to Stats (native source)',category:'Interface',type:'boolean',locked:false,description:'Reviewed Emerald Expansion summary source. Enable to leave IV and EV numbers uncoloured; the original Nature Colors feature controls whether boosted/lowered actual Stats values are red/blue. Unchanged imported projects keep their original rendering. Rebuild to apply.'},
 [STOCK_IV_EV_ID]:{id:STOCK_IV_EV_ID,path:STOCK_SUMMARY,name:'POKEBACON_STOCK_IV_EV_SUMMARY',label:'Numeric IV/EV summary (stock source candidate)',category:'Interface',type:'boolean',locked:false,description:'Exact reviewed pret Emerald summary source only. Rebuild the source and press A on Skills to cycle Stats, IVs and EVs. No compiled ROM patch. Candidate, native gameplay testing pending.'},
 [IV_EV_ID]:{id:IV_EV_ID,path:IV_EV_PATH,name:'POKEBACON_IV_EV_SUMMARY',label:'Numeric IV/EV summary (native)',category:'Interface',type:'boolean',locked:false,description:'Emerald Expansion source. Open a Pokémon summary, go to Skills, then press A to cycle Stats, numeric IVs and EVs. Applies to party and PC Pokémon. Rebuild; does not edit Pokémon or saves.'},
 [SAFARI_ID]:{id:SAFARI_ID,path:SAFARI,name:'POKEBACON_SAFARI_STEPS',label:'Safari Zone step limit',category:'World & travel',type:'number',min:1,max:65535,locked:false,description:'Steps on a new Safari visit. Ball limit and entrance text are unchanged.'},
 [FISHING_ID]:{id:FISHING_ID,path:FISHING,name:'POKEBACON_SIMPLE_FISHING',label:'Simplified fishing',category:'World & travel',type:'boolean',locked:false,description:'One successful A press after a bite; timing, missed bites and rod encounters stay unchanged.'}
};
const normal=s=>s.replaceAll('\r\n','\n'),unique=(s,part)=>s.indexOf(part)>=0&&s.indexOf(part)===s.lastIndexOf(part);
// Match the actual stock-style movement predicate and its native caller, not
// similar text from arbitrary custom code. All other map/tile checks survive.
function runAnchor(files,engine,id){
 const fr=engine==='pokefirered';
 if((!fr&&engine!=='pokeemerald')||!files.has(BIKE)||!files.has(FISHING))return null;
 const bike=sourceText(files.get(BIKE)),avatar=sourceText(files.get(FISHING));
 const stockBike=fr?'bool32 IsRunningDisallowed(u8 metatileBehavior)\n{\n    if (!gMapHeader.allowRunning)\n        return TRUE;\n    if (MetatileBehaviorForbidsBiking(metatileBehavior) != TRUE)\n        return FALSE;\n    else\n        return TRUE;\n}':'bool32 IsRunningDisallowed(u8 metatile)\n{\n    if (!gMapHeader.allowRunning || IsRunningDisallowedByMetatile(metatile) == TRUE)\n        return TRUE;\n    else\n        return FALSE;\n}';
 const newBike=stockBike.replace('!gMapHeader.allowRunning','(!gMapHeader.allowRunning && gMapHeader.mapType != MAP_TYPE_INDOOR)');
 const stockAvatar=fr?'    if ((heldKeys & B_BUTTON) && FlagGet(FLAG_SYS_B_DASH)\n        && !IsRunningDisallowed(gObjectEvents[gPlayerAvatar.objectEventId].currentMetatileBehavior))\n    {\n        if (PlayerIsMovingOnRockStairs(direction))\n            PlayerRunSlow(direction);\n        else\n            PlayerRun(direction);':'    if (!(gPlayerAvatar.flags & PLAYER_AVATAR_FLAG_UNDERWATER) && (heldKeys & B_BUTTON) && FlagGet(FLAG_SYS_B_DASH)\n     && IsRunningDisallowed(gObjectEvents[gPlayerAvatar.objectEventId].currentMetatileBehavior) == 0)\n    {\n        PlayerRun(direction);';
 const newAvatar=stockAvatar.replace(' && FlagGet(FLAG_SYS_B_DASH)','');
 const b=normal(bike),a=normal(avatar);
 const matches=(text,old,next)=>(unique(text,old)&&!text.includes(next))||(unique(text,next)&&!text.includes(old));
 if(!b.includes('#include "constants/map_types.h"')||b.split('bool32 IsRunningDisallowed(').length!==2||!matches(b,stockBike,newBike)||!matches(a,stockAvatar,newAvatar))return null;
 const original=id===RUN_INDOORS?bike:avatar, text=normal(original),old=id===RUN_INDOORS?stockBike:stockAvatar,next=id===RUN_INDOORS?newBike:newAvatar,value=unique(text,next),fmt=x=>original.includes('\r\n')?x.replaceAll('\n','\r\n'):x;
 return {original,value,originalPart:fmt(value?next:old),replacement:v=>fmt(v?next:old)};
}
// Stock field travel. Verify the complete native function bodies (not just
// similarly named expressions), including each travel predicate's actual
// callers. Reverse our exact single edit before validation to permit undo;
// unrelated functions, other feature settings and line endings survive.
const TRAVEL_SIGNATURES={
 fly:['static void CursorCB_FieldMove(u8 taskId)','static void CursorCb_FieldMove(u8 taskId)'],
 flySetup:'static bool8 SetUpFieldMove_Fly(void)',
 flyMap:'bool8 Overworld_MapTypeAllowsTeleportAndFly(u8 mapType)',
 bike:'bool32 Overworld_IsBikingAllowed(void)',
 warp:'static u8 GetAdjustedInitialTransitionFlags(struct InitialPlayerAvatarState *playerStruct, u16 metatileBehavior, u8 mapType)',
 item:['void FieldUseFunc_Bike(u8 taskId)','void ItemUseOutOfBattle_Bike(u8 taskId)'],
 tile:'bool8 IsBikingDisallowedByPlayer(void)'
};
const bodyFingerprint=(body,length,crc)=>sourceBytes(body).length===length&&crc32(sourceBytes(body))===crc;
function travelBody(files,path,sig){
 if(!files.has(path))return null;
 const original=sourceText(files.get(path)),code=normal(original),start=sig+'\n{';
 if(!unique(code,start))return null;
 const at=code.indexOf(start),end=code.indexOf('\n}',at);
 if(end<0)return null;
 const body=code.slice(at,end+2);
 return unique(code,body)?{original,body}:null;
}
function travelAnchor(files,engine,id){
 if(!['pokefirered','pokeemerald'].includes(engine))return null;
 const em=engine==='pokeemerald',i=em?1:0,S=TRAVEL_SIGNATURES;
 const checked=(path,sig,len,crc)=>{const a=travelBody(files,path,sig);return !!a&&bodyFingerprint(a.body,len,crc);};
 let a,old,next,len,crc;
 if(id===BIKE_INDOORS){
  if(!checked(OVERWORLD,S.warp,em?846:956,em?0x2af91e92:0x2b139778)
   ||!checked(ITEM_USE,S.item[i],em?902:839,em?0xf2396dc5:0xa9153014)
   ||!checked(BIKE,S.tile,em?382:394,em?0x6a77ead9:0xeb264c94))return null;
  a=travelBody(files,OVERWORLD,S.bike);
  old='    if (!gMapHeader.'+(em?'allowCycling':'bikingAllowed')+')';
  next=old.slice(0,-1)+' && gMapHeader.mapType != MAP_TYPE_INDOOR)';
  len=em?128:129;crc=em?0x4c17f31e:0x8363e89f;
 }else{
  if(!checked(PARTY_MENU,S.flySetup,168,0xbccb3e46)
   ||!checked(OVERWORLD,S.flyMap,em?252:261,em?0x8f7b8680:0x2fdeee05))return null;
  a=travelBody(files,PARTY_MENU,S.fly[i]);
  old='        if (fieldMove <= FIELD_MOVE_WATERFALL && FlagGet(FLAG_BADGE01_GET + fieldMove) != TRUE)';
  next=old.replace('fieldMove <= FIELD_MOVE_WATERFALL &&','fieldMove <= FIELD_MOVE_WATERFALL && fieldMove != FIELD_MOVE_FLY &&');
  len=em?3206:3324;crc=em?0x66ca76fd:0xc0167082;
 }
 if(!a)return null;
 const value=unique(a.body,next);
 if(value===unique(a.body,old))return null;
 const stock=value?a.body.replace(next,old):a.body;
 if(!bodyFingerprint(stock,len,crc))return null;
 const fmt=x=>a.original.includes('\r\n')?x.replaceAll('\n','\r\n'):x;
 return {original:a.original,value,originalPart:fmt(a.body),replacement:v=>fmt(v?stock.replace(old,next):stock)};
}

// Native step counters: retain the stock caller and actual poison handler;
// only replace the interval or disable the poison-only map predicate.
// Zero is represented by an explicit disabled predicate, never modulo zero.
function walkCounterAnchor(files,engine,id){
 if(!['pokefirered','pokeemerald'].includes(engine))return null;
 const em=engine==='pokeemerald',poison=id===POISON_INTERVAL;
 const check=(path,sig,len,crc)=>{const a=travelBody(files,path,sig);return !!a&&bodyFingerprint(a.body,len,crc);};
 if(!check(WALK_COUNTERS,'static bool8 TryStartStepCountScript(u16 metatileBehavior)',em?2281:951,em?0x04e916ee:0xa3be001a))return null;
 if(poison&&(!check(WALK_COUNTERS,'void ClearPoisonStepCounter(void)',77,0x06eecc32)||!check(FIELD_POISON,'s32 DoPoisonFieldEffect(void)',em?848:762,em?0x350d0c3b:0x2abb236a)))return null;
 const a=travelBody(files,WALK_COUNTERS,poison?'static bool8 UpdatePoisonStepCounter(void)':'static void Update'+(em?'Friendship':'Happiness')+'StepCounter(void)');
 if(!a)return null;
 const stockValue=poison?(em?4:5):128,indent=poison?'        ':'    ';
 const pattern=new RegExp('^'+indent+'\\(\\*ptr\\) %= ([1-9][0-9]{0,3});$','gm'),hits=[...a.body.matchAll(pattern)];
 if(hits.length!==1)return null;
 const raw=Number(hits[0][1]),map='    if (gMapHeader.mapType != MAP_TYPE_SECRET_BASE)';
 const offLine='    if (FALSE && gMapHeader.mapType != MAP_TYPE_SECRET_BASE) // PokeBacon: walking poison disabled';
 const off=poison&&unique(a.body,offLine);
 if(raw>(poison?255:4096)||(off&&raw!==stockValue))return null;
 const literal=v=>indent+'(*ptr) %= '+v+';';
 let stock=a.body.replace(hits[0][0],literal(stockValue));
 if(off)stock=stock.replace(offLine,map);
 if(!bodyFingerprint(stock,poison?527:(em?369:367),poison?(em?0xa76de4b8:0xe7301ab0):(em?0x3a012fae:0x7f59ecb7)))return null;
 const fmt=x=>a.original.includes('\r\n')?x.replaceAll('\n','\r\n'):x;
 return {original:a.original,value:off?0:raw,originalPart:fmt(a.body),replacement:v=>fmt(poison&&v===0?stock.replace(map,offLine):stock.replace(literal(stockValue),literal(v)))};
}

// Source counterpart to verified compiled global game rules. Only the four
// badge milestone constants and new-save wallet literal are writable. Check
// complete native functions after restoring edited literals to stock, so our
// own prior changes are reversible but altered surrounding logic is refused.
function progressionAnchor(files,engine,id){
 if(!['pokefirered','pokeemerald'].includes(engine))return null;
 const em=engine==='pokeemerald',money=id===START_MONEY;
 const a=travelBody(files,money?NEW_GAME:BATTLE_UTIL,money?'void NewGameInitData(void)':'u8 IsMonDisobedient(void)');
 if(!a)return null;
 let stock,value,i=-1;
 if(money){
  const pattern=/^    SetMoney\(&gSaveBlock1Ptr->money, (0|[1-9][0-9]{0,5})\);$/gm;
  const matches=[...a.body.matchAll(pattern)];
  if(matches.length!==1)return null;
  value=Number(matches[0][1]);stock=a.body.replace(pattern,'    SetMoney(&gSaveBlock1Ptr->money, 3000);');
  // Recognize the existing Studio National Mode edit without overwriting it.
  const national='    EnableNationalPokedex(); // PokeBacon: new games start in National Mode\n';
  if(stock.endsWith(national+'}'))stock=stock.slice(0,-national.length-1)+'}';
  if(!bodyFingerprint(stock,em?1647:1364,em?0xa5f715e6:0x2545413e))return null;
 }else{
  i=OBEDIENCE_IDS.indexOf(id);if(i<0)return null;
  const helper=travelBody(files,BATTLE_UTIL,'static bool32 IsBattlerModernFatefulEncounter(u8 '+(em?'battler':'battlerId')+')');
  if(!helper||!bodyFingerprint(helper.body,em?484:494,em?0x6fb1c681:0xc16103c4))return null;
  const pattern=/^([ ]{8,12}obedienceLevel = )([1-9][0-9]?|100);$/gm;
  const matches=[...a.body.matchAll(pattern)];
  if(matches.length!==4)return null;
  value=Number(matches[i][2]);let j=0;stock=a.body.replace(pattern,(_,prefix)=>prefix+OBEDIENCE_LEVELS[j++]+';');
  if(!bodyFingerprint(stock,em?4745:4249,em?0xe502115a:0x687d31c4))return null;
 }
 const fmt=x=>a.original.includes('\r\n')?x.replaceAll('\n','\r\n'):x;
 return {original:a.original,value,originalPart:fmt(a.body),replacement:v=>{
  if(money)return fmt(a.body.replace(/(SetMoney\(&gSaveBlock1Ptr->money, )(0|[1-9][0-9]{0,5})(\);)/,(_,prefix,_old,suffix)=>prefix+v+suffix));
  let j=0;return fmt(a.body.replace(/^([ ]{8,12}obedienceLevel = )([1-9][0-9]?|100);$/gm,(all,prefix)=>j++===i?prefix+v+';':all));
 }};
}

// Use the existing persisted daily value, not Random() at each map entry.
// The low half provides an additional daily chance independent of party checks.
const MIRAGE_STOCK='bool8 IsMirageIslandPresent(void)\n{\n    u16 rnd = GetMirageRnd() >> 16;\n    int i;\n\n    for (i = 0; i < PARTY_SIZE; i++)\n        if (GetMonData(&gPlayerParty[i], MON_DATA_SPECIES) && (GetMonData(&gPlayerParty[i], MON_DATA_PERSONALITY) & 0xFFFF) == rnd)\n            return TRUE;\n\n    return FALSE;\n}';
const MIRAGE_GUARD='    if (FlagGet(FLAG_SYS_GAME_CLEAR))\n        return TRUE; // PokeBacon: Mirage Island after game clear\n';
const mirageBonus=v=>'    if ((GetMirageRnd() & 0xFFFF) < ((u32)65536 * '+v+' / 100))\n        return TRUE; // PokeBacon: Mirage Island daily bonus\n';
const mirageBody=(rate,clear)=>MIRAGE_STOCK.replace('    int i;\n\n','    int i;\n\n'+(clear?MIRAGE_GUARD:'')+(rate?mirageBonus(rate):''));
function mirageAnchor(files,engine,id){
 if(engine!=='pokeemerald'||!files.has(MIRAGE)||!files.has(GAME_CLEAR))return null;
 const original=sourceText(files.get(MIRAGE)),text=normal(original),hof=normal(sourceText(files.get(GAME_CLEAR)));
 if(!unique(text,'static u32 GetMirageRnd(void)\n{\n    u32 hi = VarGet(VAR_MIRAGE_RND_H);\n    u32 lo = VarGet(VAR_MIRAGE_RND_L);\n    return (hi << 16) | lo;\n}')||
    !unique(text,'void UpdateMirageRnd(u16 days)\n{\n    s32 rnd = GetMirageRnd();\n    while (days)\n    {\n        rnd = ISO_RANDOMIZE2(rnd);\n        days--;\n    }\n    SetMirageRnd(rnd);\n}')||
    !unique(text,'bool8 IsMirageIslandPresent(void)')||!unique(hof,'int GameClear(void)')||
    !unique(hof,'        gHasHallOfFameRecords = FALSE;\n        FlagSet(FLAG_SYS_GAME_CLEAR);'))return null;
 const start=text.indexOf('bool8 IsMirageIslandPresent(void)'),end=text.indexOf('\n}',start);
 if(end<0)return null;
 const body=text.slice(start,end+2),m=body.match(/\(\(u32\)65536 \* ([1-9][0-9]?|100) \/ 100\)/),rate=m?Number(m[1]):0,clear=body.includes(MIRAGE_GUARD);
 if(body!==mirageBody(rate,clear)||!unique(text,body))return null;
 const fmt=x=>original.includes('\r\n')?x.replaceAll('\n','\r\n'):x;
 return {original,value:id===MIRAGE_RATE?rate:clear,originalPart:fmt(body),replacement:v=>fmt(mirageBody(id===MIRAGE_RATE?v:rate,id===MIRAGE_CLEAR?v:clear))};
}
function safariAnchor(files,engine){
 const counter=engine==='pokefirered'?'gSafariZoneStepCounter':engine==='pokeemerald'?'sSafariZoneStepCounter':null;
 if(!counter||!files.has(SAFARI))return null;
 const original=sourceText(files.get(SAFARI)),text=normal(original),sig='void EnterSafariMode(void)\n{\n';
 if(!unique(text,sig)||!new RegExp('^EWRAM_DATA (?:static )?u16 '+counter+' = 0;$','m').test(text)||!text.includes(counter+'--;')||!text.includes('if ('+counter+' == 0)'))return null;
 const body=text.slice(text.indexOf(sig),text.indexOf('\n}',text.indexOf(sig))+2),re=new RegExp('^    '+counter+' = ([0-9]{1,5});$','m'),m=body.match(re);
 if(!m||!unique(text,m[0])||!body.includes('    IncrementGameStat(GAME_STAT_ENTERED_SAFARI_ZONE);\n    SetSafariZoneFlag();')||!/^    gNumSafariBalls = (?:[1-9]|[1-9][0-9]);$/m.test(body)||Number(m[1])<1||Number(m[1])>65535)return null;
 return {original,originalPart:m[0],value:Number(m[1]),replacement:v=>'    '+counter+' = '+v+';'};
}
// Exact stock-style FireRed entry ownership, with consistent dialogue and
// runtime values. Reject custom scripts/messages, mismatched prior edits and
// out-of-range values. Existing scoped step changes are independent.
function safariAdmissionAnchor(files,engine,kind){
 if(engine!=='pokefirered'||![SAFARI,FR_SAFARI_SCRIPTS,FR_SAFARI_TEXT].every(p=>files.has(p)))return null;
 const src=sourceText(files.get(SAFARI)),script=sourceText(files.get(FR_SAFARI_SCRIPTS)),words=sourceText(files.get(FR_SAFARI_TEXT)),prefix='FuchsiaCity_SafariZone_Entrance_';
 const c=normal(src),sc=normal(script),tx=normal(words);
 const entry=prefix+'EventScript_TryEnterSafariZone::\n';
 if(!unique(sc,entry)||!unique(sc,'\tspecial EnterSafariMode\n')||!unique(sc,'\tmessage '+prefix+'Text_PlayerReceived30SafariBalls\n')||!unique(sc,'\tmsgbox '+prefix+'Text_ThatllBe500WeOnlyUseSpecialBalls\n')||
    !unique(sc,'\tmsgbox '+prefix+'Text_PlaySafariGameFor500, MSGBOX_YESNO\n'))return null;
 const sub=sc.slice(sc.indexOf(entry));const body=sub.slice(0,sub.indexOf('\n\n'));
 if(!body.includes('\tspecial EnterSafariMode\n')||!body.includes('\tmessage '+prefix+'Text_PlayerReceived30SafariBalls\n'))return null;
 const format=(original,changed)=>original.includes('\r\n')?changed.replaceAll('\n','\r\n'):changed;
 const replace=(original,old,next)=>original.replace(format(original,old),format(original,next));
 if(kind==='balls'){
  const sig='void EnterSafariMode(void)\n{\n',tail='void ExitSafariMode(void)\n{\n';
  if(!unique(c,sig)||!unique(c,tail)||!c.includes('EWRAM_DATA u8 gNumSafariBalls = 0;')||!c.includes(tail+'    ResetSafariZoneFlag();\n    gNumSafariBalls = 0;')||!c.includes('if (gNumSafariBalls != 0)'))return null;
  const start=c.slice(c.indexOf(sig),c.indexOf('\n}',c.indexOf(sig))+2),m=start.match(/^    gNumSafariBalls = ([1-9][0-9]?);$/m);
  const label=prefix+'Text_PlayerReceived30SafariBalls::\n',receipt=tx.match(/    \.string "\{PLAYER\} received ([1-9][0-9]?) SAFARI BALLS\\n"\n    \.string "from the attendant\.\$"/);
  if(!m||!receipt||m[1]!==receipt[1]||!unique(c,m[0])||!unique(tx,label+receipt[0]))return null;
  return {original:src,value:Number(m[1]),apply:v=>replace(src,m[0],m[0].replace(m[1],String(v))),extra:v=>[FR_SAFARI_TEXT,sourceBytes(replace(words,label+receipt[0],label+receipt[0].replace('received '+m[1]+' ','received '+v+' ')))]};
 }
 const check=body.match(/^\tcheckmoney ([1-9][0-9]{0,3})$/m),charge=body.match(/^\tremovemoney ([1-9][0-9]{0,3})$/m);
 if(!check||!charge||check[1]!==charge[1]||!unique(sc,check[0]+'\n')||!unique(sc,charge[0]+'\n')||!body.includes(check[0]+'\n\tgoto_if_eq VAR_RESULT, FALSE, '+prefix+'EventScript_NotEnoughMoney\n'+charge[0]+'\n\tupdatemoneybox'))return null;
 const value=check[1],offer=prefix+'Text_PlaySafariGameFor500::\n    .string "For just ¥'+value+', you can play the\\n"',price=prefix+'Text_ThatllBe500WeOnlyUseSpecialBalls::\n    .string "That\'ll be ¥'+value+', please!\\p"';
 if(!unique(tx,offer)||!unique(tx,price))return null;
 return {original:script,value:Number(value),apply:v=>replace(replace(script,check[0]+'\n','\tcheckmoney '+v+'\n'),charge[0]+'\n','\tremovemoney '+v+'\n'),extra:v=>[FR_SAFARI_TEXT,sourceBytes(replace(replace(words,offer,offer.replace('¥'+value,'¥'+v)),price,price.replace('¥'+value,'¥'+v)))]};
}
const FISH_SIG='static bool8 Fishing_CheckMoreDots(struct Task *task)\n{\n';
const FISH_MARK='    return FALSE; // PokeBacon: one successful fishing hook\n';
function fishingAnchor(files,engine){
 if(engine!=='pokeemerald'||!files.has(FISHING))return null;
 const original=sourceText(files.get(FISHING)),text=normal(original);
 if(!unique(text,FISH_SIG)||!text.includes('    Fishing_WaitForA,\n    Fishing_CheckMoreDots,\n    Fishing_MonOnHook,'))return null;
 const at=text.indexOf(FISH_SIG),end=text.indexOf('\n}',at),body=text.slice(at,end+2),prefix='    AlignFishingAnimationFrames();\n    task->tStep++;\n',rest='    if (task->tRoundsPlayed < task->tMinRoundsRequired)\n';
 if(!body.includes('[OLD_ROD]   = {0, 0},\n        [GOOD_ROD]  = {40, 10},\n        [SUPER_ROD] = {70, 30}')||!body.includes('task->tStep = FISHING_START_ROUND;')||!body.includes('moreDotsChance[task->tFishingRod][task->tRoundsPlayed] > probability'))return null;
 const value=body.includes(prefix+FISH_MARK+rest),part=prefix+(value?FISH_MARK:'')+rest;
 if(!unique(text,part))return null;
 const eol=original.includes('\r\n')?'\r\n':'\n',fmt=s=>s.replaceAll('\n',eol);
 return {original,originalPart:fmt(part),value,replacement:v=>fmt(prefix+(v?FISH_MARK:'')+rest)};
}
// Expansion already implements the native summary viewer, including labels,
// numeric IVs and six-stat EV values. Toggle only verified literal directives
// in the regular include guard, never create a generic config macro.
const EXPANSION_PROMPT_OLD=String.raw`        if (ShouldShowIvEvPrompt())
        {
            if (mode == SUMMARY_SKILLS_MODE_STATS)
            {
                if (P_SUMMARY_SCREEN_EV_ONLY)
                    promptText = gText_SkillPageEvs;
                else
                    promptText = gText_SkillPageIvs;
            }
            else if (mode == SUMMARY_SKILLS_MODE_IVS)
            {
                if (P_SUMMARY_SCREEN_IV_ONLY)
                    promptText = gText_SkillPageStats;
                else
                    promptText = gText_SkillPageEvs;
            }
            else if (mode == SUMMARY_SKILLS_MODE_EVS)
            {
                promptText = gText_SkillPageStats;
            }
        }`;
const EXPANSION_PROMPT_NEW=String.raw`        if (ShouldShowIvEvPrompt())
        {
            // PokeBacon: explicit current heading and stable switch-view prompt.
            const u8 *heading = mode == SUMMARY_SKILLS_MODE_IVS ? gText_SkillPageIvs
                              : mode == SUMMARY_SKILLS_MODE_EVS ? gText_SkillPageEvs
                              : gText_SkillPageStats;
            const u8 *viewPrompt = COMPOUND_STRING("A: Switch view");
            FillWindowPixelBuffer(PSS_LABEL_WINDOW_POKEMON_SKILLS_TITLE, PIXEL_FILL(0));
            PrintTextOnWindow(PSS_LABEL_WINDOW_POKEMON_SKILLS_TITLE, heading, 2, 1, 0, 1);
            FillWindowPixelBuffer(PSS_LABEL_WINDOW_PROMPT_UTILITY, PIXEL_FILL(0));
            PutWindowTilemap(PSS_LABEL_WINDOW_PROMPT_UTILITY);
            PrintTextOnWindowWithFont(PSS_LABEL_WINDOW_PROMPT_UTILITY, viewPrompt,
                GetStringRightAlignXOffset(FONT_SMALL, viewPrompt, 78), 4, 0, 0, FONT_SMALL);
            return;
        }`;
const EXPANSION_PROMPT_TEMPLATE_OLD=String.raw`    [PSS_LABEL_WINDOW_PROMPT_UTILITY] = {
        .bg = 0,
        .tilemapLeft = 22,
        .tilemapTop = 0,
        .width = 8,
        .height = 2,
        .paletteNum = 7,
        .baseBlock = 89,
    },`;
const EXPANSION_PROMPT_TEMPLATE_NEW=String.raw`    [PSS_LABEL_WINDOW_PROMPT_UTILITY] = {
        .bg = 0,
        .tilemapLeft = 20,
        .tilemapTop = 0,
        .width = 10,
        .height = 2,
        .paletteNum = 7,
        .baseBlock = 704,
    },`;
const EXPANSION_PROMPT_ALIGN_OLD='GetStringRightAlignXOffset(FONT_NORMAL, promptText, 62)';
const EXPANSION_PROMPT_ALIGN_NEW='GetStringRightAlignXOffset(FONT_NORMAL, promptText, 78)';
const EXPANSION_PROMPT_SOURCE='src/pokemon_summary_screen.c';
const IV_EV_SETTINGS=['P_SUMMARY_SCREEN_IV_EV_INFO','P_SUMMARY_SCREEN_IV_EV_VALUES','P_SUMMARY_SCREEN_IV_EV_TILESET'];
const IV_EV_REQUIRED=['P_SUMMARY_SCREEN_IV_EV_BOX_ONLY','P_SUMMARY_SCREEN_IV_ONLY','P_SUMMARY_SCREEN_EV_ONLY'];
function ivEvAnchor(files,engine){
 if(engine!=='pokeemerald'||!files.has(IV_EV_PATH)||!files.has('src/pokemon_summary_screen.c')||!files.has('src/graphics.c')||!files.has('graphics/summary_screen/iv_ev_tiles.png'))return null;
 const summary=normal(sourceText(files.get('src/pokemon_summary_screen.c'))),graphics=normal(sourceText(files.get('src/graphics.c')));
 if(!['ShowMonSkillsInfo(taskId, IncrementSkillsStatsMode(sMonSummaryScreen->skillsPageMode));','void ExtractMonSkillIvData(struct Pokemon *mon, struct PokeSummary *sum)','void ExtractMonSkillEvData(struct Pokemon *mon, struct PokeSummary *sum)','GetMonData(mon, MON_DATA_HP_EV)','GetMonData(mon, MON_DATA_SPEED_EV)','P_SUMMARY_SCREEN_IV_EV_VALUES','P_SUMMARY_SCREEN_IV_EV_BOX_ONLY','P_SUMMARY_SCREEN_IV_ONLY','P_SUMMARY_SCREEN_EV_ONLY','ChangeStatLabel(mode);','P_FLAG_SUMMARY_SCREEN_IV_EV_INFO'].every(x=>summary.includes(x))||!graphics.includes('#if P_SUMMARY_SCREEN_IV_EV_TILESET')||!graphics.includes('graphics/summary_screen/iv_ev_tiles.png'))return null;
 const promptOriginal=sourceText(files.get(EXPANSION_PROMPT_SOURCE));
 const promptEdits=[[EXPANSION_PROMPT_OLD,EXPANSION_PROMPT_NEW],[EXPANSION_PROMPT_TEMPLATE_OLD,EXPANSION_PROMPT_TEMPLATE_NEW],[EXPANSION_PROMPT_ALIGN_OLD,EXPANSION_PROMPT_ALIGN_NEW]];
 const previousPrompt=promptEdits.every(([,next])=>unique(summary,next));
 let basePrompt=summary;if(previousPrompt)for(const [prior,next] of promptEdits)basePrompt=basePrompt.replace(next,prior);
 if(!promptEdits.every(([prior])=>unique(basePrompt,prior))||basePrompt.includes('PokeBacon: explicit current heading'))return null;
 const windowRanges=[...basePrompt.matchAll(/\.width\s*=\s*(\d+),\s*\.height\s*=\s*(\d+),\s*\.paletteNum\s*=\s*\d+,\s*\.baseBlock\s*=\s*(\d+)\s*,/g)];
 if(windowRanges.length!==[...basePrompt.matchAll(/\.baseBlock\s*=/g)].length)return null;
 for(const m of windowRanges){
  const [w,h,b]=m.slice(1).map(Number);if(b<724&&b+w*h>704)return null;
 }
 const original=sourceText(files.get(IV_EV_PATH)),lines=original.split('\n'),targets=new Set([...IV_EV_SETTINGS,...IV_EV_REQUIRED,'P_FLAG_SUMMARY_SCREEN_IV_EV_INFO']),found=new Map();
 // Strip comments solely for validation. The replacement uses the untouched
 // original line, so spacing, comments and CRLF remain exact.
 let block=false,depth=0,guard=false,guardElse=false;
 for(let i=0;i<lines.length;i++){
  const raw=lines[i];let clean='';
  for(let at=0;at<raw.length;){if(block){const e=raw.indexOf('*/',at);if(e<0)break;at=e+2;block=false;}else if(raw.startsWith('//',at)){break;}else if(raw.startsWith('/*',at)){at+=2;block=true;}else{clean+=raw[at++];}}
  clean=clean.replace(/\r$/,'');
  if(/^\s*#\s*(?:if|ifdef|ifndef)\b/.test(clean)){
   if(!depth&&/^\s*#\s*ifndef\s+GUARD_CONFIG_SUMMARY_SCREEN_H\s*$/.test(clean))guard=true;
   depth++;continue;
  }
  if(/^\s*#\s*(?:else|elif)\b/.test(clean)){if(depth===1)guardElse=true;continue;}
  if(/^\s*#\s*endif\b/.test(clean)){depth--;if(depth<0)return null;if(!depth)guard=false;continue;}
  const m=clean.match(/^\s*#\s*(define|undef)\s+(\w+)\b(.*)$/);
  if(!m||!targets.has(m[2]))continue;
  const literal=m[3].trim(),name=m[2];
  if(m[1]!=='define'||!guard||depth!==1||guardElse||found.has(name)||!(name.startsWith('P_FLAG_')?literal==='0':['TRUE','FALSE'].includes(literal)))return null;
  found.set(name,{i,value:literal});
 }
 if(depth!==0||found.size!==targets.size||IV_EV_REQUIRED.some(n=>found.get(n).value!=='FALSE'))return null;
 const value=IV_EV_SETTINGS.every(n=>found.get(n).value==='TRUE');
 return {original,value,extra:v=>{const revised=v?promptEdits.reduce((text,[prior,next])=>text.replace(prior,next),basePrompt):basePrompt;return [EXPANSION_PROMPT_SOURCE,sourceBytes(promptOriginal.includes('\r\n')?revised.replaceAll('\n','\r\n'):revised)];},apply:v=>{
  const replaced=lines.slice();
  for(const n of IV_EV_SETTINGS){
   const {i}=found.get(n),regex=/^([ \t]*#[ \t]*define[ \t]+)(\w+)([ \t]+)(TRUE|FALSE)(?=[ \t]*(?:\/\/|\/\*|\r?$))/;
   if(replaced[i].match(regex)?.[2]!==n)throw Error('The native IV/EV directive changed.');
   replaced[i]=replaced[i].replace(regex,(_,prefix,name,space)=>prefix+name+space+(v?'TRUE':'FALSE'));
  }
  return replaced.join('\n');
 }};
}
// Exact reviewed stock pret/pokeemerald summary file (Git blob
// 96407787b2dcd50d2943f3b63d7b20379db97b97); no generic ROM writes.
// Use the existing two stats windows and original GetMonData accessors.
// The spare filler byte already belongs to the allocated screen structure.
// No saved data, base stats, party records, or battle rules are modified.
const STOCK_IV_EV_MARK='    u8 pokebaconIvEvMode; // PokeBacon: read-only stat display mode';
const STOCK_HELPERS=String.raw`
// PokeBacon stock summary viewer. No writes to Pokémon or save data.
static bool8 PokeBaconCanViewIvEv(void)
{
    return !gMain.inBattle
        && !sMonSummaryScreen->summary.isEgg
        && !sMonSummaryScreen->lockMovesFlag
        && (sMonSummaryScreen->mode == SUMMARY_MODE_BOX
            || (sMonSummaryScreen->mode == SUMMARY_MODE_NORMAL
                && sMonSummaryScreen->monList.mons == gPlayerParty));
}

static void PokeBaconPrintSkillsTitle(void)
{
    static const u8 sStats[] = _("STATS");
    static const u8 sIvs[] = _("IVs");
    static const u8 sEvs[] = _("EVs");
    static const u8 sPrompt[] = _("A: Switch view");
    const u8 *title = gText_PkmnSkills;

    if (PokeBaconCanViewIvEv())
    {
        if (sMonSummaryScreen->pokebaconIvEvMode == 1)
            title = sIvs;
        else if (sMonSummaryScreen->pokebaconIvEvMode == 2)
            title = sEvs;
        else
            title = sStats;
    }
    FillWindowPixelBuffer(PSS_LABEL_WINDOW_POKEMON_SKILLS_TITLE, PIXEL_FILL(0));
    PrintTextOnWindow(PSS_LABEL_WINDOW_POKEMON_SKILLS_TITLE, title, 2, 1, 0, 1);
    CopyWindowToVram(PSS_LABEL_WINDOW_POKEMON_SKILLS_TITLE, COPYWIN_GFX);
    if (PokeBaconCanViewIvEv())
    {
        FillWindowPixelBuffer(PSS_LABEL_WINDOW_PROMPT_SWITCH, PIXEL_FILL(0));
        AddTextPrinterParameterized4(PSS_LABEL_WINDOW_PROMPT_SWITCH, FONT_SMALL, 2, 4, 0, 0, sTextColors[0], 0, sPrompt);
        PutWindowTilemap(PSS_LABEL_WINDOW_PROMPT_SWITCH);
        ScheduleBgCopyTilemapToVram(0);
    }
}

static void PokeBaconPrintTrainingColumn(u8 windowId, bool8 right)
{
    static const u16 sIvData[] = {
        MON_DATA_HP_IV, MON_DATA_ATK_IV, MON_DATA_DEF_IV,
        MON_DATA_SPATK_IV, MON_DATA_SPDEF_IV, MON_DATA_SPEED_IV
    };
    static const u16 sEvData[] = {
        MON_DATA_HP_EV, MON_DATA_ATK_EV, MON_DATA_DEF_EV,
        MON_DATA_SPATK_EV, MON_DATA_SPDEF_EV, MON_DATA_SPEED_EV
    };
    const u16 *fields = sMonSummaryScreen->pokebaconIvEvMode == 1 ? sIvData : sEvData;
    u8 row;
    u8 buffer[8];

    for (row = 0; row < 3; row++)
    {
        ConvertIntToDecimalStringN(buffer,
            GetMonData(&sMonSummaryScreen->currentMon, fields[row + (right ? 3 : 0)]),
            STR_CONV_MODE_RIGHT_ALIGN, 3);
        PrintTextOnWindow(windowId, buffer, right ? 2 : 28, 1 + row * 16, 0, 0);
    }
}

static void PokeBaconCycleSkills(void)
{
    u8 left = AddWindowFromTemplateList(sPageSkillsTemplate, PSS_DATA_WINDOW_SKILLS_STATS_LEFT);
    u8 right = AddWindowFromTemplateList(sPageSkillsTemplate, PSS_DATA_WINDOW_SKILLS_STATS_RIGHT);

    sMonSummaryScreen->pokebaconIvEvMode = (sMonSummaryScreen->pokebaconIvEvMode + 1) % 3;
    FillWindowPixelBuffer(left, PIXEL_FILL(0));
    FillWindowPixelBuffer(right, PIXEL_FILL(0));
    BufferLeftColumnStats();
    PrintLeftColumnStats();
    BufferRightColumnStats();
    PrintRightColumnStats();
    CopyWindowToVram(left, COPYWIN_GFX);
    CopyWindowToVram(right, COPYWIN_GFX);
    PokeBaconPrintSkillsTitle();
    PlaySE(SE_SELECT);
}
`;
const STOCK_EDITS=[
 ['stringXPos = GetStringRightAlignXOffset(FONT_NORMAL, gText_Switch, 62);','stringXPos = GetStringRightAlignXOffset(FONT_NORMAL, gText_Switch, 78);'],
 [String.raw`    case PSS_PAGE_SKILLS:
        ClearWindowTilemap(PSS_LABEL_WINDOW_POKEMON_SKILLS_STATS_LEFT);`,String.raw`    case PSS_PAGE_SKILLS:
        ClearWindowTilemap(PSS_LABEL_WINDOW_PROMPT_SWITCH);
        if (PokeBaconCanViewIvEv())
        {
            int xpos = GetStringRightAlignXOffset(FONT_NORMAL, gText_Switch, 78);
            FillWindowPixelBuffer(PSS_LABEL_WINDOW_PROMPT_SWITCH, PIXEL_FILL(0));
            PrintAOrBButtonIcon(PSS_LABEL_WINDOW_PROMPT_SWITCH, FALSE, xpos > 16 ? xpos - 16 : 0);
            PrintTextOnWindow(PSS_LABEL_WINDOW_PROMPT_SWITCH, gText_Switch, xpos, 1, 0, 0);
        }
        ClearWindowTilemap(PSS_LABEL_WINDOW_POKEMON_SKILLS_STATS_LEFT);`],
 [String.raw`    [PSS_LABEL_WINDOW_PROMPT_SWITCH] = {
        .bg = 0,
        .tilemapLeft = 22,
        .tilemapTop = 0,
        .width = 8,
        .height = 2,
        .paletteNum = 7,
        .baseBlock = 121,
    },`,String.raw`    [PSS_LABEL_WINDOW_PROMPT_SWITCH] = {
        .bg = 0,
        .tilemapLeft = 20,
        .tilemapTop = 0,
        .width = 10,
        .height = 2,
        .paletteNum = 7,
        .baseBlock = 704,
    },`],
 ['    u8 filler40CA;',STOCK_IV_EV_MARK],
 ['static void Task_HandleInput(u8);','static void Task_HandleInput(u8);\nstatic bool8 PokeBaconCanViewIvEv(void);\nstatic void PokeBaconPrintSkillsTitle(void);\nstatic void PokeBaconPrintTrainingColumn(u8, bool8);\nstatic void PokeBaconCycleSkills(void);'],
 ['                    SwitchToMoveSelection(taskId);\n                }\n            }\n        }\n        else if (JOY_NEW(B_BUTTON))','                    SwitchToMoveSelection(taskId);\n                }\n            }\n            else if (PokeBaconCanViewIvEv())\n            {\n                PokeBaconCycleSkills();\n            }\n        }\n        else if (JOY_NEW(B_BUTTON))'],
 ['    PrintTextOnWindow(PSS_LABEL_WINDOW_POKEMON_SKILLS_TITLE, gText_PkmnSkills, 2, 1, 0, 1);','    PokeBaconPrintSkillsTitle();'],
 ['static void PrintSkillsPageText(void)\n{\n    PrintHeldItemName();','static void PrintSkillsPageText(void)\n{\n    PokeBaconPrintSkillsTitle();\n    PrintHeldItemName();'],
 ['    case 3:\n        BufferLeftColumnStats();\n        break;','    case 3:\n        PokeBaconPrintSkillsTitle();\n        BufferLeftColumnStats();\n        break;'],
 ['static void PrintLeftColumnStats(void)\n{\n    PrintTextOnWindow(AddWindowFromTemplateList(sPageSkillsTemplate, PSS_DATA_WINDOW_SKILLS_STATS_LEFT), gStringVar4, 4, 1, 0, 0);\n}',String.raw`static void PrintLeftColumnStats(void)
{
    u8 windowId = AddWindowFromTemplateList(sPageSkillsTemplate, PSS_DATA_WINDOW_SKILLS_STATS_LEFT);
    if (sMonSummaryScreen->pokebaconIvEvMode != 0 && PokeBaconCanViewIvEv())
        PokeBaconPrintTrainingColumn(windowId, FALSE);
    else
        PrintTextOnWindow(windowId, gStringVar4, 4, 1, 0, 0);
}`],
 ['static void PrintRightColumnStats(void)\n{\n    PrintTextOnWindow(AddWindowFromTemplateList(sPageSkillsTemplate, PSS_DATA_WINDOW_SKILLS_STATS_RIGHT), gStringVar4, 2, 1, 0, 0);\n}',String.raw`static void PrintRightColumnStats(void)
{
    u8 windowId = AddWindowFromTemplateList(sPageSkillsTemplate, PSS_DATA_WINDOW_SKILLS_STATS_RIGHT);
    if (sMonSummaryScreen->pokebaconIvEvMode != 0 && PokeBaconCanViewIvEv())
        PokeBaconPrintTrainingColumn(windowId, TRUE);
    else
        PrintTextOnWindow(windowId, gStringVar4, 2, 1, 0, 0);
}`],
 ['static void PrintExpPointsNextLevel(void)\n{',STOCK_HELPERS+'\nstatic void PrintExpPointsNextLevel(void)\n{']
];
function stockIvEvAnchor(files,engine){
 if(engine!=='pokeemerald'||files.has(IV_EV_PATH)||!files.has(STOCK_SUMMARY)||!files.has('include/pokemon.h'))return null;
 const original=sourceText(files.get(STOCK_SUMMARY)),code=normal(original),value=code.includes(STOCK_IV_EV_MARK);
 const header=sourceText(files.get('include/pokemon.h'));
 if(!['HP','ATK','DEF','SPATK','SPDEF','SPEED'].every(stat=>['IV','EV'].every(kind=>header.includes('MON_DATA_'+stat+'_'+kind))))return null;
 // Invert all generated replacements before verifying the original source.
 // A partial edit or unrelated source drift is intentionally unsupported.
 let base=code;
 if(value){
  for(const [old,newText] of [...STOCK_EDITS].reverse()){
   if(!unique(base,newText))return null;base=base.replace(newText,old);
  }
 }
 const raw=sourceBytes(base);
 if(raw.length!==136663||crc32(raw)!==0x05d8c437||!STOCK_EDITS.every(([old])=>unique(base,old)))return null;
 return {original,value,apply:v=>{
   let out=base;
   if(v)for(const [old,newText] of STOCK_EDITS)out=out.replace(old,newText);
   return original.includes('\r\n')?out.replaceAll('\n','\r\n'):out;
 }};
}
// Preserve the imported engine's default; this optional restriction is
// independent of the existing native P_SUMMARY_SCREEN_NATURE_COLORS checkbox.
const NATURE_GUARD_OLD='    if (statIndex == 0 || !P_SUMMARY_SCREEN_NATURE_COLORS || gNaturesInfo[sMonSummaryScreen->summary.mintNature].statUp == gNaturesInfo[sMonSummaryScreen->summary.mintNature].statDown)';
const NATURE_GUARD_NEW='    if (statIndex == 0 || sMonSummaryScreen->skillsPageMode != SUMMARY_SKILLS_MODE_STATS || !P_SUMMARY_SCREEN_NATURE_COLORS || gNaturesInfo[sMonSummaryScreen->summary.mintNature].statUp == gNaturesInfo[sMonSummaryScreen->summary.mintNature].statDown)';
function natureSourceAnchor(files,engine){
 if(engine!=='pokeemerald'||!files.has(IV_EV_PATH)||!files.has(STOCK_SUMMARY))return null;
 const original=sourceText(files.get(STOCK_SUMMARY)),code=normal(original),header=normal(sourceText(files.get(IV_EV_PATH)));
 if(!/^#define[ \t]+P_SUMMARY_SCREEN_NATURE_COLORS[ \t]+(?:TRUE|FALSE)[ \t]*(?:\/\/.*)?$/m.test(header))return null;
 const value=unique(code,NATURE_GUARD_NEW);
 if(value===unique(code,NATURE_GUARD_OLD))return null;
 if(!['static void BufferStat(u8 *dst, enum Stat statIndex, u32 stat, u32 strId, u32 n)','static const u8 sTextNatureDown[] = _("{COLOR}{08}");','static const u8 sTextNatureUp[] = _("{COLOR}{05}");','static const u8 sTextNatureNeutral[] = _("{COLOR}{01}");','else if (statIndex == gNaturesInfo[sMonSummaryScreen->summary.mintNature].statUp)','else if (statIndex == gNaturesInfo[sMonSummaryScreen->summary.mintNature].statDown)','void ExtractMonSkillIvData(struct Pokemon *mon, struct PokeSummary *sum)','void ExtractMonSkillEvData(struct Pokemon *mon, struct PokeSummary *sum)'].every(x=>code.includes(x)))return null;
 return {original,value,originalPart:value?NATURE_GUARD_NEW:NATURE_GUARD_OLD,replacement:v=>v?NATURE_GUARD_NEW:NATURE_GUARD_OLD};
}
function natureGlobalAnchor(files,engine){
 if(!natureSourceAnchor(files,engine))return null;
 const original=sourceText(files.get(IV_EV_PATH)),lines=original.split('\n');
 let depth=0,at=-1,value=null;
 for(let i=0;i<lines.length;i++){
  const raw=lines[i],clean=raw.replace(/\/\/.*$/,'').replace(/\r$/,'');
  if(/^\s*#\s*(?:if|ifdef|ifndef)\b/.test(clean))depth++;
  if(/^\s*#\s*endif\b/.test(clean))depth--;
  if(!/\bP_SUMMARY_SCREEN_NATURE_COLORS\b/.test(clean))continue;
  const m=clean.match(/^\s*#\s*define\s+P_SUMMARY_SCREEN_NATURE_COLORS\s+(TRUE|FALSE)\s*$/);
  if(depth!==1||at>=0||!m)return null;at=i;value=m[1]==='TRUE';
 }
 if(depth!==0||at<0)return null;
 return {original,value,apply:v=>{const out=lines.slice();out[at]=out[at].replace(/(P_SUMMARY_SCREEN_NATURE_COLORS[ \t]+)(TRUE|FALSE)/,(_,prefix)=>prefix+(v?'TRUE':'FALSE'));return out.join('\n');}};
}
// Only the reviewed stock functions, compatibility constants and save-layout
// field are accepted. Reverse all five own changes before fingerprinting so
// every setting composes independently and resets byte-for-byte.
function daycareAnchor(files,engine,id){
 const em=engine==='pokeemerald';if(!em&&engine!=='pokefirered')return null;
 if(!files.has(DAYCARE_CONSTANTS)||!files.has('include/global.h'))return null;
 const constants=normal(sourceText(files.get(DAYCARE_CONSTANTS))),global=normal(sourceText(files.get('include/global.h')));
 if(!/^#ifndef GUARD_DAYCARE_CONSTANTS_H\n#define GUARD_DAYCARE_CONSTANTS_H\n/.test(constants)||!/^#endif \/\/GUARD_DAYCARE_CONSTANTS_H\s*$/m.test(constants)||[...constants.matchAll(/^\s*#\s*(?:if|ifdef|ifndef|elif|else|endif|undef)\b/gm)].length!==2)return null;
 const constantPins={PARENTS_INCOMPATIBLE:0,PARENTS_LOW_COMPATIBILITY:20,PARENTS_MED_COMPATIBILITY:50,PARENTS_MAX_COMPATIBILITY:70};
 for(const [name,value] of Object.entries(constantPins)){
  const rows=[...constants.matchAll(new RegExp('^#define +'+name+' +([0-9]+)[ \t]*$','gm'))];
  if(rows.length!==1||Number(rows[0][1])!==value||[...constants.matchAll(new RegExp('^[ \t]*#[ \t]*define[ \t]+'+name+'\\b','gm'))].length!==1)return null;
 }
 const structures='struct DaycareMon\n{\n    struct BoxPokemon mon;\n    struct '+(em?'DaycareMail':'DayCareMail')+' mail;\n    u32 steps;\n};\n\nstruct DayCare\n{\n    struct DaycareMon mons[DAYCARE_MON_COUNT];\n    '+(em?'u32':'u16')+' offspringPersonality;\n    u8 stepCounter;\n'+(em?'    //u8 padding[3];\n':'')+'};';
 if(!unique(global,structures))return null;
 const check=(sig,len,crc)=>{const f=travelBody(files,DAYCARE,sig);return !!f&&bodyFingerprint(f.body,len,crc);};
 if(!check('static u8 GetDaycareCompatibilityScore(struct DayCare *daycare)',em?2233:2221,em?0x45c56a9c:0x3b5a5add)
  ||!check('void SetDaycareCompatibilityString(void)',562,0x4476b2ec)
  ||!check('bool8 ShouldEggHatch(void)',em?89:230,em?0x7d8700d4:0xbff397d5))return null;
 const a=travelBody(files,DAYCARE,'static bool8 TryProduceOrHatchEgg(struct DayCare *daycare)');if(!a)return null;
 let stock=a.body,values=[...DAYCARE_DEFAULTS];
 const oldProduction='(daycare->mons[1].steps & 0xFF) == 0xFF';
 const production=v=>'(daycare->mons[1].steps % '+v+'u) == ('+v+'u - 1u)';
 const productionHits=[...stock.matchAll(/\(daycare->mons\[1\]\.steps % ([1-9][0-9]{0,3})u\) == \(([1-9][0-9]{0,3})u - 1u\)/g)];
 if(productionHits.length){const m=productionHits[0];if(productionHits.length!==1||m[1]!==m[2]||+m[1]>4096||unique(stock,oldProduction))return null;values[0]=+m[1];stock=stock.replace(m[0],oldProduction);}
 const oldRate='        if (compatibility > (Random() * 100u) / USHRT_MAX)';
 const rates=vs=>'        u8 chance = compatibility == PARENTS_LOW_COMPATIBILITY ? '+vs[2]+'\n'
  +'                  : compatibility == PARENTS_MED_COMPATIBILITY ? '+vs[3]+'\n'
  +'                  : compatibility == PARENTS_MAX_COMPATIBILITY ? '+vs[4]+' : 0;\n'
  +'        if ((Random() * 100u) / USHRT_MAX < chance || chance == 100)';
 const rateHits=[...stock.matchAll(/        u8 chance = compatibility == PARENTS_LOW_COMPATIBILITY \? (0|[1-9][0-9]{0,2})\n                  : compatibility == PARENTS_MED_COMPATIBILITY \? (0|[1-9][0-9]{0,2})\n                  : compatibility == PARENTS_MAX_COMPATIBILITY \? (0|[1-9][0-9]{0,2}) : 0;\n        if \(\(Random\(\) \* 100u\) \/ USHRT_MAX < chance \|\| chance == 100\)/g)];
 if(rateHits.length){const m=rateHits[0];if(rateHits.length!==1||m.slice(1).some(v=>+v>100)||unique(stock,oldRate))return null;values.splice(2,3,...m.slice(1).map(Number));stock=stock.replace(m[0],oldRate);}
 const oldHatch='    if (++daycare->stepCounter == 255)\n    {';
 const hatch=v=>'    if ((u16)daycare->stepCounter + 1 >= '+v+')\n    {\n        daycare->stepCounter = 0; // PokeBacon: custom hatch interval';
 const tail='    }\n\n    return FALSE;'+(em?'':' // no hatching');
 const customTail='    }\n    else\n        daycare->stepCounter++; // PokeBacon: count each walking step\n\n    return FALSE;'+(em?'':' // no hatching');
 const hatchHits=[...stock.matchAll(/    if \(\(u16\)daycare->stepCounter \+ 1 >= ([1-9][0-9]{0,2})\)\n    \{\n        daycare->stepCounter = 0; \/\/ PokeBacon: custom hatch interval/g)];
 if(hatchHits.length){const m=hatchHits[0];if(hatchHits.length!==1||+m[1]>255||!unique(stock,customTail)||unique(stock,oldHatch))return null;values[1]=+m[1];stock=stock.replace(m[0],oldHatch).replace(customTail,tail);}
 if(!bodyFingerprint(stock,em?1505:1359,em?0xc0952112:0xc017b4bf)||![oldProduction,oldRate,oldHatch,tail].every(x=>unique(stock,x)))return null;
 const ix=DAYCARE_OPTIONS.indexOf(id),fmt=x=>a.original.includes('\r\n')?x.replaceAll('\n','\r\n'):x;
 return {original:a.original,value:values[ix],originalPart:fmt(a.body),replacement:v=>{
  const next=values.slice();next[ix]=v;let code=stock;
  if(next[0]!==256)code=code.replace(oldProduction,production(next[0]));
  if(next[1]!==256)code=code.replace(oldHatch,hatch(next[1])).replace(tail,customTail);
  if(next.slice(2).some((n,i)=>n!==DAYCARE_DEFAULTS[i+2]))code=code.replace(oldRate,rates(next));
  return fmt(code);
 }};
}
// Preserve the exact native fishing state machine and independent settings.
// Per-rod base odds are consulted only on maps with native fishing encounters;
// Emerald's separate lead-ability roll retains its original order and RNG.
function rodAnchor(files,engine,id){
 if(!['pokefirered','pokeemerald'].includes(engine)||!files.has(FISHING))return null;
 const em=engine==='pokeemerald',ix=ROD_OPTIONS.indexOf(id);
 if(ix===6&&!em)return null;
 const original=sourceText(files.get(FISHING)),code=normal(original);
 const fingerprintBetween=(start,end,extra,len,crc)=>{
  if(!unique(code,start)||!unique(code,end))return false;
  const a=code.indexOf(start),z=code.indexOf(end,a);
  return z>=a&&bodyFingerprint(code.slice(a,z+extra),len,crc);
 };
 if(!fingerprintBetween('static bool8 (*const sFishingStateFuncs[])(struct Task *) =','    '+(em?'Fishing_EndNoMon,':'Fishing16,')+'\n};',('    '+(em?'Fishing_EndNoMon,':'Fishing16,')+'\n};').length,em?596:295,em?0x93fc71e8:0x70e247b2)
  ||!fingerprintBetween('#define tStep              data[0]','#define FISHING_SHOW_RESULT 13','#define FISHING_SHOW_RESULT 13'.length,em?506:453,em?0x55320f98:0x73a0177a))return null;
 const checked=(sig,len,crc)=>{const a=travelBody(files,FISHING,sig);return !!a&&bodyFingerprint(a.body,len,crc);};
 if(!checked('void StartFishing(u8 rod)',em?142:268,em?0x632d9c7b:0xdb878e2f)||!checked('static void Task_Fishing(u8 taskId)',119,0x3a7d7cee)
 ||!checked('static bool8 '+(em?'Fishing_MonOnHook':'Fishing10')+'(struct Task *task)',em?339:364,em?0xa10febc3:0x17a2d6c8)
 ||!checked('static bool8 '+(em?'Fishing_StartEncounter':'Fishing11')+'(struct Task *task)',em?1193:1168,em?0x2c81863e:0xd977d5d2))return null;
 const a=travelBody(files,FISHING,'static bool8 '+(em?'Fishing_CheckForBite':'Fishing6')+'(struct Task *task)');
 const r=travelBody(files,FISHING,'static bool8 '+(em?'Fishing_WaitForA':'Fishing8')+'(struct Task *task)');
 if(!a||!r)return null;
 const values=[...ROD_DEFAULTS],decl='    bool8 bite;',odds=vs=>decl+'\n    const u8 pbBiteRates[3] = {'+vs.slice(0,3).join(', ')+'}; // PokeBacon: per-rod bite odds';
 const nativeRoll='Random() & 1',newRoll='(pbBiteRates[task->tFishingRod] == 50 ? (Random() & 1) : (Random() % 100 >= pbBiteRates[task->tFishingRod]))';
 let stock=a.body;
 const m=[...stock.matchAll(/    const u8 pbBiteRates\[3\] = \{(0|[1-9][0-9]{0,2}), (0|[1-9][0-9]{0,2}), (0|[1-9][0-9]{0,2})\}; \/\/ PokeBacon: per-rod bite odds/g)];
 if(m.length){
  if(m.length!==1||m[0].slice(1).some(v=>+v>100)||!unique(stock,newRoll)||!unique(stock,decl+'\n'+m[0][0]))return null;
  values.splice(0,3,...m[0].slice(1).map(Number));stock=stock.replace(decl+'\n'+m[0][0],decl).replace(newRoll,nativeRoll);
 }
 const bonusNative='Random() % 100 > 14',bonus=v=>'Random() % 100 < '+v+' /* PokeBacon: extra bite */';
 const bh=[...stock.matchAll(/Random\(\) % 100 < (0|[1-9][0-9]{0,2}) \/\* PokeBacon: extra bite \*\//g)];
 if(bh.length){if(!em||bh.length!==1||+bh[0][1]>100)return null;values[6]=+bh[0][1];stock=stock.replace(bh[0][0],bonusNative);}
 if(!bodyFingerprint(stock,em?922:434,em?0x64584a77:0x3afd7759)||!unique(stock,nativeRoll)||!unique(stock,decl))return null;
 const timeout=vs=>em?'    const s16 reelTimeouts[3] = {\n        [OLD_ROD]   = '+vs[3]+',\n        [GOOD_ROD]  = '+vs[4]+',\n        [SUPER_ROD] = '+vs[5]+'\n    };':'    const s16 reelTimeouts[3] = {'+vs.slice(3,6).join(', ')+'};';
 const pattern=em?/    const s16 reelTimeouts\[3\] = \{\n        \[OLD_ROD\]   = ([1-9][0-9]{0,2}),\n        \[GOOD_ROD\]  = ([1-9][0-9]{0,2}),\n        \[SUPER_ROD\] = ([1-9][0-9]{0,2})\n    \};/g:/    const s16 reelTimeouts\[3\] = \{([1-9][0-9]{0,2}), ([1-9][0-9]{0,2}), ([1-9][0-9]{0,2})\};/g;
 const hits=[...r.body.matchAll(pattern)];if(hits.length!==1||hits[0].slice(1).some(v=>+v>600))return null;
 values.splice(3,3,...hits[0].slice(1).map(Number));
 const stockReel=r.body.replace(hits[0][0],timeout(ROD_DEFAULTS));
 if(!bodyFingerprint(stockReel,em?410:370,em?0xa15372cd:0xa12b4163))return null;
 const fmt=x=>original.includes('\r\n')?x.replaceAll('\n','\r\n'):x;
 return {original,value:values[ix],originalPart:fmt(ix>=3&&ix<6?r.body:a.body),replacement:v=>{
  const next=values.slice();next[ix]=v;
  if(ix>=3&&ix<6)return fmt(stockReel.replace(timeout(ROD_DEFAULTS),timeout(next)));
  let result=stock;
  if(next.slice(0,3).some(n=>n!==50))result=result.replace(decl,odds(next)).replace(nativeRoll,newRoll);
  if(em&&next[6]!==85)result=result.replace(bonusNative,bonus(next[6]));
  return fmt(result);
 }};
}
// Repel uses an existing 16-bit step variable. Override only the three
// stock item IDs; zero deliberately delegates to the native item parameter.
function repelAnchor(files,engine,id){
 if(!['pokefirered','pokeemerald'].includes(engine))return null;
 const em=engine==='pokeemerald',check=(path,sig,len,crc)=>{
  const a=travelBody(files,path,sig);return !!a&&bodyFingerprint(a.body,len,crc);
 };
 if(!check(WILD,'bool8 UpdateRepelCounter(void)',em?498:461,em?0x603219e2:0x994dacfa))return null;
 const level=travelBody(files,WILD,'static bool8 IsWildLevelAllowedByRepel(u8 wildLevel)');
 if(!level)return null;
 const mark='    if (VarGet(VAR_REPEL_STEP_COUNT))\n        return FALSE; // PokeBacon: repel all wild levels\n\n';
 const key='    if (!VarGet(VAR_REPEL_STEP_COUNT))';
 const all=unique(level.body,mark),nativeLevel=all?level.body.replace(mark,''):level.body;
 if(!bodyFingerprint(nativeLevel,508,0xd9595a92)||!unique(nativeLevel,key))return null;
 if(id===REPEL_ALL){
  const fmt=x=>level.original.includes('\r\n')?x.replaceAll('\n','\r\n'):x;
  return {original:level.original,value:all,originalPart:fmt(level.body),replacement:v=>fmt(v?nativeLevel.replace(key,mark+key):nativeLevel)};
 }
 if(!check(ITEM_USE,'void '+(em?'ItemUseOutOfBattle_Repel':'FieldUseFunc_Repel')+'(u8 taskId)',em?425:335,em?0xb2d0608d:0x5b8c71b5)
 ||(em&&!check(ITEM_USE,'static void Task_StartUseRepel(u8 taskId)',210,0xe5c7598c)))return null;
 const a=travelBody(files,ITEM_USE,'static void Task_UseRepel(u8 taskId)');
 if(!a||!normal(a.original).includes('#include "constants/items.h"'))return null;
 const get=em?'GetItemHoldEffectParam':'ItemId_GetHoldEffectParam';
 const native='        VarSet(VAR_REPEL_STEP_COUNT, '+get+'(gSpecialVar_ItemId));';
 const code=vs=>{
  let expr=get+'(gSpecialVar_ItemId)';
  for(let i=2;i>=0;i--)if(vs[i])expr='gSpecialVar_ItemId == '+REPEL_ITEMS[i]+' ? '+vs[i]+' : ('+expr+')';
  return '        VarSet(VAR_REPEL_STEP_COUNT, '+expr+');'+(vs.some(Boolean)?' // PokeBacon: repel durations':'');
 };
 const matches=[...a.body.matchAll(/^        VarSet\(VAR_REPEL_STEP_COUNT, .*\);(?: \/\/ PokeBacon: repel durations)?$/gm)];
 if(matches.length!==1)return null;
 const current=matches[0][0],vs=REPEL_ITEMS.map(n=>{
  const m=current.match(new RegExp('gSpecialVar_ItemId == '+n+' \\? ([1-9][0-9]{0,4}) :'));
  return m?+m[1]:0;
 });
 if(vs.some(v=>v>65535)||code(vs)!==current)return null;
 const orig=a.body.replace(current,native);
 if(!bodyFingerprint(orig,em?453:375,em?0x2f2f2fcf:0xdbe0eb64))return null;
 const ix=REPEL_IDS.indexOf(id),fmt=x=>a.original.includes('\r\n')?x.replaceAll('\n','\r\n'):x;
 return {original:a.original,value:vs[ix],originalPart:fmt(a.body),replacement:v=>{
  const next=vs.slice();next[ix]=v;return fmt(orig.replace(native,code(next)));
 }};
}
// Guard the actual wallet primitives, the two distinct reward calculators
// and whiteout paths. The generated percentage is reversible exactly;
// changes to native calculation or adjacent caller code refuse admission.
const BLACKOUT_FORMULA=101;
const formulaSourceReady=files=>{
 const verified=[['include/pokemon.h',20366,0xe5c529dc],['include/constants/flags.h',114673,0x0c07eca0],['src/event_data.c',5663,0x08a89459],['src/pokemon.c',249763,0x24cc0517]];
 return verified.every(([p,len,hash])=>files.has(p)&&bodyFingerprint(normal(sourceText(files.get(p))),len,hash));
};
const blackoutFormulaSource=`    // PokeBacon: wallet loss percent 101
    {
        static const u8 badgeMultipliers[] = {2, 4, 6, 9, 12, 16, 20, 25, 30};
        static const u16 badgeFlags[] = {FLAG_BADGE01_GET, FLAG_BADGE02_GET, FLAG_BADGE03_GET, FLAG_BADGE04_GET, FLAG_BADGE05_GET, FLAG_BADGE06_GET, FLAG_BADGE07_GET, FLAG_BADGE08_GET};
        u8 badges = 0, highest = 1;
        u32 money = GetMoney(&gSaveBlock1Ptr->money), loss;
        s32 i;
        for (i = 0; i < NELEMS(badgeFlags); i++)
            if (FlagGet(badgeFlags[i]))
                badges++;
        for (i = 0; i < PARTY_SIZE; i++)
        {
            if (GetMonData(&gPlayerParty[i], MON_DATA_SANITY_HAS_SPECIES, NULL) == 1 && !GetMonData(&gPlayerParty[i], MON_DATA_SANITY_IS_EGG, NULL))
            {
                u8 level = GetMonData(&gPlayerParty[i], MON_DATA_LEVEL, NULL);
                if (level > highest)
                    highest = level;
            }
        }
        loss = highest * 4 * badgeMultipliers[badges];
        SetMoney(&gSaveBlock1Ptr->money, loss >= money ? 0 : money - loss);
    }`;
function economyAnchor(files,engine,id){
 const hns=hnsEconomyAnchor(files,engine,id);if(hns)return hns;
 if(id===HNS_WHITEOUT_ID)return null;
 if(!['pokefirered','pokeemerald'].includes(engine)||!files.has(MONEY))return null;
 const em=engine==='pokeemerald',prize=id===PRIZE_MONEY;
 if(!prize&&(em?id!==EM_WHITEOUT:id!==FR_WHITEOUT))return null;
 const checked=(path,sig,len,crc)=>{const a=travelBody(files,path,sig);return !!a&&bodyFingerprint(a.body,len,crc);};
 if(!checked(MONEY,'u32 GetMoney(u32 *moneyPtr)',85,0xf4c388a7)||!checked(MONEY,'void SetMoney(u32 *moneyPtr, u32 newValue)',104,0xb47908df))return null;
 const src=normal(sourceText(files.get(MONEY)));
 if(!unique(src,'#define MAX_MONEY 999999'))return null;
 let path,sig,base,limit,marker,transform,stockLen,stockCrc,old;
 if(prize){
  if(!checked(MONEY,'void AddMoney(u32 *moneyPtr, u32 toAdd)',412,0xbeac5aa8)||
     (em&&!checked(BATTLE_COMMANDS,'static u32 GetTrainerMoneyToGive(u16 trainerId)',2148,0x6e8be837)))return null;
  path=BATTLE_COMMANDS;sig='static void Cmd_getmoneyreward(void)';base=100;limit=500;marker='trainer prize percent';
  stockLen=em?386:2771;stockCrc=em?0x54c314a9:0xb535bc88;
  const indent=em?'    ':'        ';
  old=indent+'AddMoney(&gSaveBlock1Ptr->money, moneyReward);';
  transform=v=>v===base?old:indent+'// PokeBacon: '+marker+' '+v+'\n'+
   (v===0?indent+'moneyReward = 0;\n':indent+'if (moneyReward > '+Math.floor(9999900/v)+')\n'+indent+'    moneyReward = 99999;\n'+indent+'else\n'+indent+'    moneyReward = moneyReward * '+v+' / 100;\n')+old;
 }else if(em){
  path=OVERWORLD;sig='void DoWhiteOut(void)';base=50;limit=formulaSourceReady(files)?101:100;marker='wallet loss percent';stockLen=276;stockCrc=0x4189f478;
  old='    SetMoney(&gSaveBlock1Ptr->money, GetMoney(&gSaveBlock1Ptr->money) / 2);';
  transform=v=>v===base?old:v===BLACKOUT_FORMULA?blackoutFormulaSource:'    // PokeBacon: '+marker+' '+v+'\n    SetMoney(&gSaveBlock1Ptr->money, GetMoney(&gSaveBlock1Ptr->money) * '+(100-v)+' / 100);';
 }else{
  if(!checked(MONEY,'void RemoveMoney(u32 *moneyPtr, u32 toSub)',239,0x354d50dc)||
     !checked(OVERWORLD,'static void DoWhiteOut(void)',284,0x655b172e)||
     !checked(OVERWORLD,'void OverworldWhiteOutGetMoneyLoss(void)',192,0x78595266)||
     !checked(OVERWORLD,'static u8 CountBadgesForOverworldWhiteOutLossCalculation(void)',273,0x36084fdf))return null;
  const source=normal(sourceText(files.get(OVERWORLD)));
  for(const [prefix,len,crc] of [['static const u8 sWhiteOutMoneyLossMultipliers[] = {',125,0x1051c710],['static const u16 sWhiteOutMoneyLossBadgeFlagIDs[] = {',231,0x773747d8]]){
   const start=source.indexOf(prefix);if(!unique(source,prefix)||!bodyFingerprint(source.slice(start,source.indexOf('\n};',start)+3),len,crc))return null;
  }
  path=OVERWORLD;sig='u32 ComputeWhiteOutMoneyLoss(void)';base=100;limit=500;marker='whiteout penalty percent';stockLen=346;stockCrc=0xa241fa67;
  old='    if (losings > money)';
  transform=v=>v===base?old:'    // PokeBacon: '+marker+' '+v+'\n    losings = losings * '+v+' / 100;\n'+old;
 }
 const a=travelBody(files,path,sig);if(!a)return null;
 const matches=[...a.body.matchAll(new RegExp('^ +// PokeBacon: '+marker+' (0|[1-9]\\d{0,2})$','gm'))];
 if(matches.length>1)return null;
 const value=matches.length?+matches[0][1]:base;
 if(value>limit||(matches.length&&value===base))return null;
 const current=transform(value);
 if(!unique(a.body,current))return null;
 const stock=a.body.replace(current,old);
 if(!bodyFingerprint(stock,stockLen,stockCrc))return null;
 const fmt=x=>a.original.includes('\r\n')?x.replaceAll('\n','\r\n'):x;
 return {original:a.original,value,originalPart:fmt(a.body),replacement:v=>{if(v>limit)throw Error('This source lacks the verified stock badge and party functions for the FireRed formula.');return fmt(stock.replace(old,transform(v)));}};
}
// The shiny predicate also drives palette selection and native no-shiny
// creation. Guard all four sites before changing the shared threshold.
function shinyAnchor(files,engine){
 if(!['pokefirered','pokeemerald'].includes(engine)||!files.has(POKEMON_CONSTANTS)||!files.has(POKEMON_MAIN_HEADER))return null;
 const em=engine==='pokeemerald';
 const checked=(sig,len,crc)=>{const a=travelBody(files,POKEMON_SOURCE,sig);return !!a&&bodyFingerprint(a.body,len,crc);};
 const macro='#define GET_SHINY_VALUE(otId, personality) (HIHALF(otId) ^ LOHALF(otId) ^ HIHALF(personality) ^ LOHALF(personality))';
 const main=normal(sourceText(files.get(POKEMON_MAIN_HEADER)));
 if(!unique(main,macro)||[...main.matchAll(/^\s*#\s*(?:define|undef)\s+GET_SHINY_VALUE\b/gm)].length!==1||
  !checked('void CreateBoxMon(struct BoxPokemon *boxMon, u16 species, u8 level, u8 fixedIV, u8 hasFixedPersonality, u32 fixedPersonality, u8 otIdType, u32 fixedOtId)',em?3475:3445,em?0xbee7f8f2:0xc303bee0)||
  !checked('const u32 *GetMonSpritePalFromSpeciesAndPersonality(u16 species, u32 otId, u32 personality)',em?394:383,em?0xcc9f6e0f:0x16654bfd)||
  !checked('const struct CompressedSpritePalette *GetMonSpritePalStructFromOtIdPersonality(u16 species, u32 otId , u32 personality)',330,0x68a76086)||
  !checked((em?'':'static ')+'bool8 IsShinyOtIdPersonality(u32 otId, u32 personality)',em?217:224,em?0x0edd1755:0x1ff0c2b0))return null;
 const original=sourceText(files.get(POKEMON_CONSTANTS)),s=normal(original);
 const matches=[...s.matchAll(/^#define SHINY_ODDS (0|[1-9][0-9]{0,4}) \/\/ Actual probability is SHINY_ODDS\/65536$/gm)];
 if(matches.length!==1||schemasShinyDuplicate(s))return null;
 const value=+matches[0][1];if(value>32768)return null;
 const base='#define SHINY_ODDS 8 // Actual probability is SHINY_ODDS/65536';
 if(!bodyFingerprint(s.replace(matches[0][0],base),em?9667:10894,em?0x60272848:0x9585017f))return null;
 return {original,value,originalPart:matches[0][0],replacement:v=>base.replace('ODDS 8','ODDS '+v)};
}
const schemasShinyDuplicate=s=>[...s.matchAll(/^\s*#\s*(?:define|undef)\s+SHINY_ODDS\b/gm)].length!==1;

// Both native controllers store the amount in signed 16-bit task data.
// Scale one time before the existing text and distribution, not at each
// level-up iteration. The stock path stays byte-exact at 100/100.
function experienceAnchor(files,engine,id){
 if(!['pokefirered','pokeemerald'].includes(engine)||!files.has(CONTROLLER_HEADER))return null;
 const em=engine==='pokeemerald';
 const checked=(p,sig,len,crc)=>{const a=travelBody(files,p,sig);return !!a&&bodyFingerprint(a.body,len,crc);};
 if(!unique(normal(sourceText(files.get(CONTROLLER_HEADER))),'void BtlController_EmitExpUpdate(u8 bufferId, u8 partyId, u16 expPoints);')||
 !checked(CONTROLLER,'void BtlController_EmitExpUpdate(u8 bufferId, u8 partyId, u16 expPoints)',371,0x0c8a4842)||
 !checked(CONTROLLER_PLAYER,'static void PlayerHandleExpUpdate(void)',763,0xfe7ed2d2)||
 !checked(CONTROLLER_PLAYER,'static void Task_GiveExpToMon(u8 taskId)',em?1760:1752,em?0xd1d8745b:0xf6944246)||
 !checked(CONTROLLER_PLAYER,'static void Task_GiveExpWithExpBar(u8 taskId)',em?1956:1952,em?0x463293f9:0x30cf8a18))return null;
 const a=travelBody(files,BATTLE_COMMANDS,'static void Cmd_getexp(void)');if(!a)return null;
 const old='                    PREPARE_WORD_NUMBER_BUFFER(gBattleTextBuff3, 5, gBattleMoveDamage);';
 const code=vs=>vs.every(v=>v===100)?old:[
  '                    // PokeBacon: experience percent '+vs[0]+' '+vs[1],
  '                    {',
  '                        u16 pbExpScale = (gBattleTypeFlags & BATTLE_TYPE_TRAINER) ? '+vs[1]+' : '+vs[0]+';',
  '                        if (pbExpScale != 100 && gBattleMoveDamage > 0)',
  '                        {',
  '                            if (gBattleMoveDamage > 3276700 / pbExpScale)',
  '                                gBattleMoveDamage = 32767;',
  '                            else',
  '                                gBattleMoveDamage = gBattleMoveDamage * pbExpScale / 100;',
  '                            if (gBattleMoveDamage == 0)',
  '                                gBattleMoveDamage = 1;',
  '                        }',
  '                    }',old].join('\n');
 const m=[...a.body.matchAll(/^                    \/\/ PokeBacon: experience percent (0|[1-9][0-9]{0,2}) (0|[1-9][0-9]{0,2})$/gm)];
 if(m.length>1)return null;
 const vs=m.length?[+m[0][1],+m[0][2]]:[100,100];
 if(vs.some(v=>v<1||v>500)||(m.length&&vs.every(v=>v===100)))return null;
 const current=code(vs);
 if(!unique(a.body,current))return null;
 const stock=a.body.replace(current,old);
 if(!bodyFingerprint(stock,em?13508:13257,em?0xbf4fe723:0xc0c0a399))return null;
 const ix=EXP_OPTIONS.indexOf(id),fmt=x=>a.original.includes('\r\n')?x.replaceAll('\n','\r\n'):x;
 return {original:a.original,value:vs[ix],originalPart:fmt(a.body),replacement:v=>{const next=vs.slice();next[ix]=v;return fmt(stock.replace(old,code(next)));}};
}
const anchor=(id,files,engine)=>id===SHINY_ODDS?shinyAnchor(files,engine):EXP_OPTIONS.includes(id)?experienceAnchor(files,engine,id):[PRIZE_MONEY,FR_WHITEOUT,EM_WHITEOUT,HNS_WHITEOUT_ID].includes(id)?economyAnchor(files,engine,id):REPEL_IDS.includes(id)||id===REPEL_ALL?repelAnchor(files,engine,id):ROD_OPTIONS.includes(id)?rodAnchor(files,engine,id):DAYCARE_OPTIONS.includes(id)?daycareAnchor(files,engine,id):id===POISON_INTERVAL||id===FRIENDSHIP_INTERVAL?walkCounterAnchor(files,engine,id):id===START_MONEY||OBEDIENCE_IDS.includes(id)?progressionAnchor(files,engine,id):id===BIKE_INDOORS||id===FLY_EARLY?travelAnchor(files,engine,id):id===MIRAGE_RATE||id===MIRAGE_CLEAR?mirageAnchor(files,engine,id):id===RUN_INDOORS||id===RUN_EARLY?runAnchor(files,engine,id):id===NATURE_GLOBAL_ID?natureGlobalAnchor(files,engine):id===NATURE_SOURCE_ID?natureSourceAnchor(files,engine):id===SAFARI_ID?safariAnchor(files,engine):id===SAFARI_BALLS_ID?safariAdmissionAnchor(files,engine,'balls'):id===SAFARI_FEE_ID?safariAdmissionAnchor(files,engine,'fee'):id===FISHING_ID?fishingAnchor(files,engine):id===IV_EV_ID?ivEvAnchor(files,engine):id===STOCK_IV_EV_ID?stockIvEvAnchor(files,engine):null;
export const isSourceGameplayOption=id=>Object.hasOwn(definitions,id);
export function sourceGameplayOptions(files,engine,rows=[]){
 return Object.keys(definitions).flatMap(id=>{
  if(id===POISON_INTERVAL&&rows.some(r=>r.name==='NO_POISON_IN_OW'))return [];
  if(id===RUN_INDOORS&&rows.some(r=>r.name==='CAN_RUN_IN_BUILDINGS'))return [];
  if(id===SAFARI_ID&&rows.some(r=>r.name==='SAFARI_ZONE_MAX_STEPS'))return [];
  if(id===SAFARI_BALLS_ID&&rows.some(r=>['SAFARI_ZONE_BALL_START','MAX_SAFARI_BALLS'].includes(r.name)))return [];
  const a=anchor(id,files,engine);return a?[{...definitions[id],value:a.value,...(id===EM_WHITEOUT?{max:formulaSourceReady(files)?101:100,blackoutMode:true}: {}),...(id===PRIZE_MONEY&&hnsEconomyAnchor(files,engine,id)?{description:'Reviewed Heart & Soul / Yellow source. 100 keeps the native reward, 0 disables prize money, 200 doubles it. Native trainer calculation and held item bonus happen first; edited awards capped at 99,999, with the same amount used for the message, wallet and native Mom savings.'}:{})}]:[];
 });
}
export function applySourceGameplayOptions(files,engine,changes){
 const out=new Map(files);
 for(const [id,v] of Object.entries(changes))if(isSourceGameplayOption(id)){
  const r=definitions[id];if(r.type==='boolean'?typeof v!=='boolean':!Number.isInteger(v)||v<r.min||v>r.max)throw Error('Invalid setting: '+r.label);
  const a=anchor(id,out,engine);if(!a)throw Error('The source gameplay implementation changed.');
  if(v!==a.value)out.set(definitions[id].path,sourceBytes(a.apply?a.apply(v):a.original.replace(a.originalPart,a.replacement(v))));
  if(a.extra){const [path,content]=a.extra(v);out.set(path,content);}
 }
 return out;
}
