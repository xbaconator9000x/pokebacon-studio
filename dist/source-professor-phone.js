// Reviewed Yellow/H&S professor contacts. App-authored, source-only; no save layout changes.
import {sourceText,sourceBytes} from './source-archive.js';
import {sha256Small} from './sha256.js';
import {validateDialogueText} from './source-map-dialogue.js';
import {readFieldDialogueMetrics,fitFieldDialogue,assertFieldDialogueLayout} from './native-dialogue-composer.js';
const DATA='src/pokenav_match_call_data.c',LIST='src/pokenav_match_call_list.c',NAV='include/pokenav.h',BIRCH='src/birch_pc.c',BIRCH_H='include/birch_pc.h',CAMPAIGN='include/constants/pikayellow_campaign.h',LAB='data/pikayellow/maps/PalletTown_ProfessorOaksLab_Frlg/scripts.inc',RATINGS='data/text/pokedex_rating.inc',CALL_GFX='src/pokenav_match_call_gfx.c',NATIVE='src/data/pb_professor_phone.inc',LAB_NATIVE='data/pikayellow/maps/PalletTown_ProfessorOaksLab_Frlg/pb_professor_phone.inc',REGISTRY='studio/professor-phone.json';
export const PROFESSOR_PHONE_PROFILE={id:'yellow-hns-professors-v1',flag:0xF73,files:{
 [DATA]:'842aedbea3f0f757e5fd4a5ba352bb502418c1c041a63149c976993e84ad1a3b',
 [LIST]:'4a4eceda55a4773f47bdd816051bf7e133d0e250787e39c97da67331f5a34d8d',
 'src/match_call.c':'5d031020c149a1c7b2d6d0fe3a01b347a4f0de33f448d02be701124bc878723f',
 [BIRCH]:'6b7b84228d912d6c3b84b7f511f03f4447d24ba783ad8533f6d03e96044012e9',
 [BIRCH_H]:'485275f454339d617686f69f5dd35730950a5b1ccf2895672219adbe6876e9de',
 [NAV]:'96b75b7bcc2874ba27b9223a38f9d3d4d0f86cfa9f340cc990f76301a1c67c16',
 [CAMPAIGN]:'a99efaaadcaf7c661d4f1bdf2e1509079f2e72d28bc4f30498bcd2fd82da5988',
 'include/constants/flags_hns.h':'53c63eccfa78ed1f9b98426015e9298cd6f91d565d6eb21e41505b075a8a9b0c',
 [LAB]:'aa032a3a1f11dc86ed88e0e45f487abcdc57b6de1668a8786864001e5158f770',
 'data/pikayellow/maps/ViridianCity_Mart_Frlg/scripts.inc':'c5ab271e95d493cd051be66d1741c3b4756f70feeeb144fcaae30e5bb49ba604',
 'data/maps/NewBarkTown_Lab_hns/scripts.inc':'737c4eb6df4f6b5694196a18193de39583426e5cb60fe5cf21d2f0ee877d6c04',
 'src/pokedex.c':'c36ae1110ab89d6741c2b52e42d716b86ec70ae50b26c2671a6f4b973dff93c3',
 'include/pokedex.h':'d627b1316f71cfee176e9035bfca5e48c8ded34125f351b075aea05e01fb56ed',
 'include/pikayellow_map_gate.h':'37d6babb591f782cf2b661fe4c877178cc2003e8c954e50351b6b2e411626f86',
 'src/event_data.c':'c759a32c8537dbbf563e26bf55726d62804763ef4c4b7ab3afabc76a8eddf525',
 [RATINGS]:'8f3c35e773e45fde847939642f93114ba0fe1a5368341e44cd5ee4cb7903b79a', [CALL_GFX]:'2088e97a001a9f3dd67342424893dece4d19601c5847894f83af966b6ed59853'
}};
const err=s=>{throw Error('Professor phone: '+s);};
const get=(f,p)=>{if(!f.has(p))err('Missing source '+p);return sourceText(f.get(p));};
const bytes=sourceBytes, same=(a,b)=>JSON.stringify(a)===JSON.stringify(b), hash=b=>sha256Small(b);
export const PROFESSOR_PHONE_FIELDS=[
 ['oakOffer','Oak registration dialogue','Oak gives you his number after the Pokédex handoff.','OAK: You have a Pokégear! Let me register my number.\\pCall me if you want to know how your Pokédex is coming along.'],
 ['oakRegistered','Registration popup','One-time native registration fanfare.','Registered PROF. OAK in the POKéGEAR.'],
 ['kantoStart','Elm: early Kanto','Before Brock.','ELM: How is Kanto treating you? I am back in New Bark Town.\\pIf you discover anything unusual, let me know!'],
 ['brock','Elm: after Brock','After the mapped Boulder Badge.','ELM: I heard about your Pewter win! Researchers in Johto are curious about fossils, too.'],
 ['fossil','Elm: Mt. Moon fossil','After the original Mt. Moon fossil choice.','ELM: You found a fossil? I wonder what we can learn from it!\\pHere in Johto, I am studying how Pokémon hatch.'],
 ['silph','Elm: after Silph','After the original Silph reward.','ELM: The news of trouble at Silph reached us in Johto.\\pI am glad the company is safe.'],
 ['champion','Elm: Kanto Champion','After the mapped first League victory.','ELM: Congratulations, CHAMPION! Professor Oak must be proud.\\pI hope you will visit Johto someday.'],
 ['laterStart','Elm: Johto arrival','Only a later native Johto map after the warehouse quest.','ELM: Welcome to Johto! Keep an eye out for Pokémon you did not see in Kanto.'],
 ['violet','Elm: after Falkner','After the native Violet Gym milestone.','ELM: A Flying-type Gym can teach you quite a lot about your team.'],
 ['egg','Elm: after the Togepi Egg','After the native Egg receipt, until shown.','ELM: Keep that Egg with your party. I will be interested in anything you discover!'],
 ['togepi','Elm: after showing Togepi','After the native shown-Togepi milestone.','ELM: Seeing your Togepi reminded me how much we still have to learn about Pokémon Eggs.'],
 ['azalea','Elm: after Azalea Gym','After the native Azalea Gym milestone.','ELM: Kurt knows an awful lot about Apricorns. You might want to talk to him in Azalea.'],
 ['mumKanto','Mum: early Kanto','Your existing Pallet contact, before the later era.','MOM: Hi, sweetie! I am doing well back home in Pallet Town.\\pTake care of yourself and your Pokémon!'],
 ['mumLaterKanto','Mum: later Kanto','Your Pallet contact, on a later native Kanto map.','MOM: Lovely to hear from you! Pallet Town is still home, you know.\\pCome and see me when you have time.'],
 ['mumJohto','Mum: Johto trip','Your Pallet contact, on a later native Johto map.','MOM: How is your trip to Johto? I am thinking of you back in Pallet Town.\\pDo not forget to rest!'],
 ['elmLaterKanto','Elm: later Kanto','Only a later native map outside Johto after the warehouse quest.','ELM: I hear there have been quite a few changes in Kanto!\\pI hope you will visit me in Johto when you have the chance.']
];
const fieldNames=PROFESSOR_PHONE_FIELDS.map(x=>x[0]),v2Names=fieldNames.filter(k=>k!=='elmLaterKanto'),v1Names=v2Names.filter(k=>!k.startsWith('mum'));
const namesFor=s=>s.version===1?v1Names:s.version===2?v2Names:fieldNames;
function phoneMetrics(files){const field=readFieldDialogueMetrics(files);if(!field)err('Native dialogue font metrics are unavailable.');const gfx=get(files,CALL_GFX);if(!/sCallMsgBoxWindowTemplate\s*=\s*\{[^}]+\.width\s*=\s*28\b/s.test(gfx)||!gfx.includes('AddTextPrinterParameterized(gfx->msgBoxWindowId, FONT_NORMAL, str, 32, 1, speed, NULL)'))err('Native phone window does not match the reviewed geometry.');return{field,phone:{...field,width:184}};}
function checkDialogue(f,settings){if(!settings||![1,2,3].includes(settings.version)||!settings.dialogue||Object.keys(settings.dialogue).length!==namesFor(settings).length)err('Invalid saved phone settings.');const m=phoneMetrics(f),charmap=get(f,'charmap.txt');for(const k of namesFor(settings)){let v=settings.dialogue[k];if(typeof v!=='string'||v.length>480||!v.trim()||/[\r\n\t]/.test(v)||/\\(?![nlp"'$])|\{[^}]*\}|(^|[^\\])\$/.test(v))err('Unsupported character or effect in '+k+'. Keep this phone text plain.');validateDialogueText(v,charmap);assertFieldDialogueLayout(v,m.phone);}return settings;}
export function validateProfessorPhoneSettings(s){if(s===undefined)return;if(!s||![1,2,3].includes(s.version)||!s.dialogue||Object.keys(s.dialogue).length!==namesFor(s).length||namesFor(s).some(k=>typeof s.dialogue[k]!=='string'||s.dialogue[k].length>480))err('Invalid phone project settings.');}
export function defaultProfessorPhoneDialogue(files){const m=phoneMetrics(files);return Object.fromEntries(PROFESSOR_PHONE_FIELDS.map(([k,,,v])=>[k,fitFieldDialogue(v,m.phone)]));}
// Each deterministic fixed-source insertion is reversible for exact attachment validation.
const transforms=[
 [DATA,'#if IS_HNS\n#include "constants/flags_hns.h"\n#endif','#if IS_HNS\n#include "constants/flags_hns.h"\n#endif\n#if IS_PIKAYELLOW\n#include "birch_pc.h"\n#include "pokedex.h"\n#include "constants/pikayellow_campaign.h"\n#include "constants/vars.h"\n#include "pikayellow_map_gate.h"\n#endif'],
 [DATA,'    .name = COMPOUND_STRING("PROF. ELM")\n};','    .name = COMPOUND_STRING("PROF. ELM")\n};\n\n#if IS_PIKAYELLOW\n#include "data/pb_professor_phone.inc"\n#endif'],
 [DATA,'    [MC_HEADER_WALLACE]    = {.leader = &sWallaceMatchCallHeader}\n};\n\n#else // Emerald','    [MC_HEADER_WALLACE]    = {.leader = &sWallaceMatchCallHeader},\n#if IS_PIKAYELLOW\n    [MC_HEADER_PROF_OAK]   = {.birch = &sPBOakMatchCallHeader},\n#endif\n};\n\n#else // Emerald'],
 [DATA,'static void MatchCall_GetMessage_Birch(match_call_t matchCall, u8 *dest)\n{\n    BufferPokedexRatingForMatchCall(dest);\n}','static void MatchCall_GetMessage_Birch(match_call_t matchCall, u8 *dest)\n{\n#if IS_PIKAYELLOW\n    if (matchCall.birch == &sPBOakMatchCallHeader)\n        PBBuildOakPhoneRating(dest);\n    else\n        PBBuildElmPhoneNews(dest);\n#else\n    BufferPokedexRatingForMatchCall(dest);\n#endif\n}'],
 [LIST,'    struct PokenavMatchCallEntry matchCallEntries[MAX_REMATCH_ENTRIES - 1];','    // Transient list capacity, not saved registration state. Allow every reviewed slot.\n#if IS_PIKAYELLOW\n    struct PokenavMatchCallEntry matchCallEntries[MC_HEADER_COUNT + REMATCH_TABLE_ENTRIES];\n#else\n    struct PokenavMatchCallEntry matchCallEntries[MAX_REMATCH_ENTRIES - 1];\n#endif'],
 [NAV,'    MC_HEADER_WALLACE,\n    MC_HEADER_COUNT\n};\n#else\nenum','    MC_HEADER_WALLACE,\n#if IS_PIKAYELLOW\n    MC_HEADER_PROF_OAK,\n#endif\n    MC_HEADER_COUNT\n};\n#else\nenum'],
 [BIRCH,'static const u8 *GetProfOaksRatingMessageByCount(u16 count)','const u8 *GetProfOaksRatingMessageByCount(u16 count)'],
 [BIRCH_H,'const u8 *GetPokedexRatingText(u32 count);','const u8 *GetPokedexRatingText(u32 count);\nconst u8 *GetProfOaksRatingMessageByCount(u16 count);'],
 [CAMPAIGN,'#define PY_FRLG_HIDDEN_COLLECTION_END 0xF3E','#define PY_FRLG_HIDDEN_COLLECTION_END 0xF3E\n// Studio professor phone registration, independent of Elm and trainer rematches.\n#define FLAG_PY_STUDIO_PHONE_OAK 0xF73'],
 [LAB,'\tgoto_if_eq VAR_RESULT, 1, PikaYellow_CounterpartPastureReminder\n\tgoto_if_set SHOWED_OAK_COMPLETE_DEX,','\tgoto_if_eq VAR_RESULT, 1, PikaYellow_CounterpartPastureReminder\n\tcall_if_set FLAG_SYS_POKEDEX_GET, PBRegisterOakPhone\n\tgoto_if_set SHOWED_OAK_COMPLETE_DEX,'],
 [LAB,'\tspecial SetUnlockedPokedexFlags\n\tsetvar VAR_PY_FRLG_MAP_SCENE_POKEMON_CENTER_TEALA, 1','\tspecial SetUnlockedPokedexFlags\n\tcall PBRegisterOakPhone\n\tsetvar VAR_PY_FRLG_MAP_SCENE_POKEMON_CENTER_TEALA, 1'],
 [LAB,'PikaYellow_DexRefusalText::','\t.include "data/pikayellow/maps/PalletTown_ProfessorOaksLab_Frlg/pb_professor_phone.inc"\n\nPikaYellow_DexRefusalText::']
];
const mumProfileFiles={
 'include/regions.h':'bc715d17b6a51c726294449060d2f34b910c47a384e2c63e7043559342c40546',
 'include/constants/regions.h':'bd7bce6011562f5c29214d0e78890a5fd79d2782008a6e0101eb3b8ba0328699',
 'include/constants/region_map_sections.h':'56a5331e2408dbe0203c1bead1fa5424b5d70e0fe895e41dd14cb99a114f32a3',
 'include/overworld.h':'8e98ecd7a4ab7cef71ac7fb8b99f33fc40ba6fd540ab59de9b60a47d3c4cf659'
};
export const PROFESSOR_PHONE_MUM_PROFILE_FILES=mumProfileFiles;
const mumTransforms=[
 [DATA,'#include "pikayellow_map_gate.h"\n#endif','#include "pikayellow_map_gate.h"\n#include "overworld.h"\n#include "regions.h"\n#endif'],
 [DATA,'static const struct MatchCallStructNPC sMomMatchCallHeader =\n{\n    .type = MC_TYPE_NPC,\n    .mapSec = MAPSEC_NEW_BARK_TOWN,\n    .flag = ALWAYS_AVAILABLE,','static const struct MatchCallStructNPC sMomMatchCallHeader =\n{\n    .type = MC_TYPE_NPC,\n#if IS_PIKAYELLOW\n    .mapSec = MAPSEC_PALLET_TOWN,\n#else\n    .mapSec = MAPSEC_NEW_BARK_TOWN,\n#endif\n    .flag = ALWAYS_AVAILABLE,'],
 [DATA,'static void MatchCall_GetMessage_NPC(match_call_t matchCall, u8 *dest)\n{\n    MatchCall_BufferCallMessageText(matchCall.npc->textData, dest);\n}','static void MatchCall_GetMessage_NPC(match_call_t matchCall, u8 *dest)\n{\n#if IS_PIKAYELLOW\n    if (matchCall.npc == &sMomMatchCallHeader)\n    {\n        PBBuildMumPhoneNews(dest);\n        return;\n    }\n#endif\n    MatchCall_BufferCallMessageText(matchCall.npc->textData, dest);\n}']
];
// The relevant exact source functions/flags/registration scripts must match the reviewed profile.
function once(s,a,b,p){const i=s.indexOf(a);if(i<0||s.indexOf(a,i+a.length)>=0)err('Expected one reviewed anchor in '+p);return s.slice(0,i)+b+s.slice(i+a.length);}
function fixedSources(files,installed,selected=transforms){const out=new Map();const paths=new Set(selected.map(t=>t[0]));for(const p of paths){let s=get(files,p);for(const [q,a,b] of (installed?[...selected].reverse():selected))if(p===q)s=installed?once(s,b,a,p):once(s,a,b,p);out.set(p,bytes(s));}return out;}
const ratingLabels=Array.from({length:15},(_,i)=>'LessThan'+(i+1)*10).concat('Complete');
function fittedRatings(f){const source=get(f,RATINGS),m=phoneMetrics(f).phone;return ratingLabels.map(k=>{const marker='PokedexRating_Text_'+k+'::';const i=source.indexOf(marker);if(i<0)err('Missing Oak rating '+k);const rest=source.slice(i+marker.length).split(/\n[^\s][^\n]*::/)[0];const text=[...rest.matchAll(/\.string\s+"([^"\n]*)"/g)].map(x=>x[1]).join('').replace(/\$$/,'');if(!text)err('Missing Oak rating text '+k);return [k,fitFieldDialogue(text,m)];});}
const cstr=s=>'_("'+s+'")';
function generatedC(files,s){const d=s.dialogue;const ratings=fittedRatings(files);return `// Generated by PokéBacon Professor Phone workshop. Source-only.
static const struct MatchCallBirch sPBOakMatchCallHeader =
{
    .type = MC_TYPE_BIRCH,
    .mapSec = MAPSEC_PALLET_TOWN,
    .flag = FLAG_PY_STUDIO_PHONE_OAK,
    .desc = COMPOUND_STRING("{PKMN} PROF."),
    .name = COMPOUND_STRING("PROF. OAK")
};
${ratings.map(([k,v])=>`extern const u8 PokedexRating_Text_${k}[];\nstatic const u8 sPBOakPhone_${k}[] = ${cstr(v)};`).join('\n')}
${PROFESSOR_PHONE_FIELDS.filter(x=>!x[0].startsWith('oak')&&!x[0].startsWith('mum')&&namesFor(s).includes(x[0])).map(([k])=>`static const u8 sPBElmNews_${k}[] = ${cstr(d[k])};`).join('\n')}
static bool32 PBProfessorLaterEra(void)
{
    unsigned map = (u8)gSaveBlock1Ptr->location.mapNum | ((unsigned)(u8)gSaveBlock1Ptr->location.mapGroup << 8);
    return FlagGet(FLAG_PY_FRLG_DEFEATED_ROCKETS_IN_WAREHOUSE) && PikaYellowLaterMap(map);
}
static const u8 *PBReflowOakRating(const u8 *rating)
{
${ratings.map(([k])=>`    if (rating == PokedexRating_Text_${k}) return sPBOakPhone_${k};`).join('\n')}
    return rating;
}
static const u8 sPBOakNoDex[] = _("OAK: Come see me when you have\\nyour POKéDEX.");
static const u8 sPBOakNational[] = _("OAK: NATIONAL POKéDEX.\\p");
static const u8 sPBOakJohto[] = _("OAK: JOHTO POKéDEX.\\p");
static const u8 sPBOakKanto[] = _("OAK: KANTO POKéDEX.\\p");
static const u8 sPBOakCounts[] = _("Seen: {STR_VAR_1}\\nCaught: {STR_VAR_2}\\p");
static void PBBuildOakPhoneRating(u8 *dest)
{
    u16 seen, caught, oldResult = gSpecialVar_Result;
    const u8 *heading, *rating;
    u8 *end;
    if (!FlagGet(FLAG_SYS_POKEDEX_GET))
    {
        StringCopy(dest, sPBOakNoDex);
        return;
    }
    if (IsNationalPokedexEnabled())
    {
        seen = GetNationalPokedexCount(FLAG_GET_SEEN);
        caught = GetNationalPokedexCount(FLAG_GET_CAUGHT);
        heading = sPBOakNational;
        rating = GetNationalPokedexRatingText(caught);
    }
    else if (PBProfessorLaterEra())
    {
        seen = GetJohtoPokedexCount(FLAG_GET_SEEN);
        caught = GetJohtoPokedexCount(FLAG_GET_CAUGHT);
        heading = sPBOakJohto;
        rating = GetPokedexRatingText(caught);
    }
    else
    {
        seen = GetKantoPokedexCount(FLAG_GET_SEEN);
        caught = GetKantoPokedexCount(FLAG_GET_CAUGHT);
        heading = sPBOakKanto;
        rating = PBReflowOakRating(GetProfOaksRatingMessageByCount(caught));
    }
    ConvertIntToDecimalStringN(gStringVar1, seen, STR_CONV_MODE_LEFT_ALIGN, 4);
    ConvertIntToDecimalStringN(gStringVar2, caught, STR_CONV_MODE_LEFT_ALIGN, 4);
    end = StringCopy(dest, heading);
    end = StringExpandPlaceholders(end, sPBOakCounts);
    StringExpandPlaceholders(end, rating);
    // A phone call reports progress, not an in-person completion acknowledgement.
    gSpecialVar_Result = oldResult;
}
static void PBBuildElmPhoneNews(u8 *dest)
{
    const u8 *text;
    if (PBProfessorLaterEra())
    {${s.version===3?`
        // A later-era Kanto map is not Johto; do not reveal Johto lab prompts early.
        if (GetCurrentRegion() != REGION_JOHTO)
        {
            StringExpandPlaceholders(dest, sPBElmNews_elmLaterKanto);
            return;
        }`:''}
        // Keep the original required lab/Mr. Pokémon and robbery prompts.
        if (VarGet(VAR_NEWBARKTOWN_LABSTATE) == 3 || VarGet(VAR_NEWBARKTOWN_LABSTATE) == 4)
        {
            BufferPokedexRatingForMatchCall(dest);
            return;
        }
        if (FlagGet(FLAG_DEFEATED_AZALEA_TOWN_GYM)) text = sPBElmNews_azalea;
        else if (FlagGet(FLAG_SHOWN_ELM_TOGEPI)) text = sPBElmNews_togepi;
        else if (FlagGet(FLAG_RECEIVED_TOGEPI_EGG)) text = sPBElmNews_egg;
        else if (FlagGet(FLAG_DEFEATED_VIOLET_GYM)) text = sPBElmNews_violet;
        else text = sPBElmNews_laterStart;
    }
    else if (FlagGet(FLAG_PY_FRLG_DEFEATED_CHAMP)) text = sPBElmNews_champion;
    else if (FlagGet(FLAG_PY_FRLG_GOT_MASTER_BALL_FROM_SILPH)) text = sPBElmNews_silph;
    else if (FlagGet(FLAG_PY_FRLG_GOT_FOSSIL_FROM_MT_MOON)) text = sPBElmNews_fossil;
    else if (FlagGet(FLAG_PY_FRLG_BADGE01_GET)) text = sPBElmNews_brock;
    else text = sPBElmNews_kantoStart;
    StringExpandPlaceholders(dest, text);
}
${s.version>=2?`${PROFESSOR_PHONE_FIELDS.filter(x=>x[0].startsWith('mum')).map(([k])=>`static const u8 sPBMum_${k}[] = ${cstr(d[k])};`).join('\n')}
static void PBBuildMumPhoneNews(u8 *dest)
{
    const u8 *text = sPBMum_mumKanto;
    if (PBProfessorLaterEra())
        text = GetCurrentRegion() == REGION_JOHTO ? sPBMum_mumJohto : sPBMum_mumLaterKanto;
    StringExpandPlaceholders(dest, text);
}
`:''}`;}
function generatedLab(s){const d=s.dialogue;return `@ Generated by PokéBacon Professor Phone workshop. Native registration.
PBRegisterOakPhone::
\tgoto_if_unset FLAG_SYS_POKEDEX_GET, PBRegisterOakPhoneReturn
\tgoto_if_unset FLAG_SYS_POKENAV_GET, PBRegisterOakPhoneReturn
\tgoto_if_set FLAG_PY_STUDIO_PHONE_OAK, PBRegisterOakPhoneReturn
\tmsgbox PBOakPhone_Offer
\tclosemessage
\ttextcolor NPC_TEXT_COLOR_NEUTRAL
\tplayfanfare MUS_REGISTER_MATCH_CALL
\tmsgbox PBOakPhone_Registered
\twaitfanfare
\tsetflag FLAG_PY_STUDIO_PHONE_OAK
\tclosemessage
\ttextcolor NPC_TEXT_COLOR_MALE
PBRegisterOakPhoneReturn::
\treturn

PBOakPhone_Offer::
\t.string "${d.oakOffer}$"
PBOakPhone_Registered::
\t.string "${d.oakRegistered}$"
`;}
function reservePhoneFlag(files,installed){
 for(const [p,b]of files){if(!/^(?:include|src|data)\/.*\.(?:h|c|inc|s)$/.test(p)||installed&&[CAMPAIGN,LAB,NATIVE,LAB_NATIVE].includes(p))continue;const text=sourceText(b);if(/\b0x0?f73\b|\bFLAG_PY_STUDIO_PHONE_OAK\b/i.test(text)||/\b(?:FlagSet|FlagGet|FlagClear|setflag|clearflag|checkflag)\s*\(?\s*3955\b/.test(text))err('Oak phone flag already referenced by '+p);}
 if(files.has('studio/native-gift-registry.json')){const r=JSON.parse(get(files,'studio/native-gift-registry.json'));if(!Array.isArray(r.entries)||r.entries.some(e=>!Number.isInteger(e.slot)||e.slot<0||e.slot>2))err('Gift registration may overlap the reviewed phone flag.');}
}
const inspections=new WeakMap();
function withMum(files,settings){return settings.version===3?settings:{version:3,dialogue:{...defaultProfessorPhoneDialogue(files),...settings.dialogue}};}
function inspectStrict(files,engine){if(engine!=='pokeemerald'||!(files instanceof Map))err('Use the reviewed Yellow H&S source attachment.');const installed=files.has(REGISTRY);if(installed!==files.has(NATIVE)||installed!==files.has(LAB_NATIVE))err('Incomplete phone installation.');reservePhoneFlag(files,installed);let reg;if(installed){try{reg=JSON.parse(get(files,REGISTRY));}catch{err('Invalid installed phone registry.');}if(reg.profile!==PROFESSOR_PHONE_PROFILE.id)err('Unreviewed phone registry.');validateProfessorPhoneSettings(reg.settings);}const selected=installed&&reg.settings.version>=2?[...transforms,...mumTransforms]:transforms;const reverse=installed?fixedSources(files,true,selected):new Map();for(const [p,h] of Object.entries({...PROFESSOR_PHONE_PROFILE.files,...mumProfileFiles})){const b=reverse.get(p)||files.get(p);if(!b||hash(b)!==h)err('Unreviewed native phone source: '+p);}if(installed){const s=checkDialogue(files,reg.settings);if(get(files,NATIVE)!==generatedC(files,s)||get(files,LAB_NATIVE)!==generatedLab(s))err('Installed phone source does not match its recorded settings.');return{installed,installedVersion:s.version,settings:withMum(files,s)};}return{installed,settings:{version:3,dialogue:defaultProfessorPhoneDialogue(files)}};}
export function inspectProfessorPhone(files,engine){if(!(files instanceof Map)||engine!=='pokeemerald')return null;if(inspections.has(files))return inspections.get(files);let result=null;try{result=inspectStrict(files,engine);}catch{}inspections.set(files,result);return result;}
export function applyProfessorPhone(original,files,engine,settings){if(!settings.sourceProfessorPhone)return files;const profile=inspectStrict(original,engine),s=withMum(original,checkDialogue(original,settings.sourceProfessorPhone));checkDialogue(original,s);const fixed=profile.installed?(profile.installedVersion===1?fixedSources(original,false,mumTransforms):new Map()):fixedSources(original,false,[...transforms,...mumTransforms]);for(const p of new Set([...transforms.map(t=>t[0]),...mumTransforms.map(t=>t[0]),NATIVE,LAB_NATIVE,REGISTRY])){const old=original.get(p),current=files.get(p);if((old===undefined)!==(current===undefined)||(old&&hash(old)!==hash(current)))err('Another queued tool already changed '+p+'. Export it first and reattach reviewed source.');}const out=new Map(files);for(const [p,b]of fixed)out.set(p,b);out.set(NATIVE,bytes(generatedC(original,s)));out.set(LAB_NATIVE,bytes(generatedLab(s)));out.set(REGISTRY,bytes(JSON.stringify({profile:PROFESSOR_PHONE_PROFILE.id,settings:s},null,2)+'\n'));return out;}
