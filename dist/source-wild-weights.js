// Sparse source-only encounter weights for the reviewed EE engine. The
// generated ordinary Porymap JSON/structs and all default selectors stay intact.
import{sourceText,sourceBytes}from'./source-archive.js';
import{crc32}from'./zip.js';
export const WILD_WEIGHT_JSON='src/data/pokebacon_wild_weights.json';
export const WILD_WEIGHT_HEADER='src/data/pokebacon_wild_weights.h';
export const DEFAULT_WILD_WEIGHTS=Object.freeze({land_mons:[20,20,10,10,10,10,5,5,4,4,1,1],water_mons:[60,30,5,4,1],rock_smash_mons:[60,30,5,4,1],fishing_mons:[70,30,60,20,20,40,40,15,4,1]});
export const WILD_WEIGHT_RODS=Object.freeze({old_rod:[0,1],good_rod:[2,3,4],super_rod:[5,6,7,8,9]});
const METHODS={land_mons:['LandMons','WILD_AREA_LAND'],water_mons:['WaterMons','WILD_AREA_WATER'],rock_smash_mons:['RockSmashMons','WILD_AREA_ROCKS'],fishing_mons:['FishingMons','WILD_AREA_FISHING']};
const check=(v,msg)=>{if(!v)throw Error('Source encounter weights: '+msg);},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const identity=r=>[r.map,r.label,r.field].join(':');
const mapId=v=>typeof v==='string'&&/^MAP_[A-Z0-9_]{1,120}$/.test(v),labelId=v=>typeof v==='string'&&/^[A-Za-z_][A-Za-z0-9_]{0,120}$/.test(v);
export function wildWeightTotals(field,weights){return Object.entries(field==='fishing_mons'?WILD_WEIGHT_RODS:{[field]:DEFAULT_WILD_WEIGHTS[field]?.map((_,i)=>i)||[]}).map(([group,indices])=>({group,indices,total:indices.reduce((n,i)=>n+Number(weights[i]),0)}));}
export function validateWildWeights(field,weights){check(Object.hasOwn(DEFAULT_WILD_WEIGHTS,field)&&Array.isArray(weights)&&weights.length===DEFAULT_WILD_WEIGHTS[field].length&&weights.every(n=>Number.isInteger(n)&&n>=0&&n<=100),'Use whole percentages from 0 to 100 for every native slot.');check(wildWeightTotals(field,weights).every(g=>g.total===100),'Each encounter method or fishing rod must total exactly 100%.');return weights;}
export function validateWildWeightEntries(entries){check(Array.isArray(entries)&&entries.length<=1024,'Invalid or oversized override registry.');const seen=new Set();for(const r of entries){check(r&&Object.keys(r).length===4&&mapId(r.map)&&labelId(r.label)&&Object.hasOwn(METHODS,r.field)&&!seen.has(identity(r)),'Invalid or duplicate encounter table identity.');validateWildWeights(r.field,r.weights);check(!same(r.weights,DEFAULT_WILD_WEIGHTS[r.field]),'Store only custom weights, not native defaults.');seen.add(identity(r));}return entries;}
const sorted=rows=>rows.slice().sort((a,b)=>identity(a)<identity(b)?-1:identity(a)>identity(b)?1:0);
export const WILD_WEIGHT_HOOK_PROFILE=Object.freeze({'src/wild_encounter.c':[44525,0xfbb2af0d],'include/wild_encounter.h':[2503,0x5539b8ee],'src/dexnav.c':[87152,0x9c4bd1a0],'src/match_call.c':[80773,0xadaab4ec]});
const WRAPPER=`// PB table-aware base slot choice. An unmodified table takes the exact
// original selector and RNG path, including its existing lure behaviour.
u32 PB_ChooseWildMonIndex(const struct WildPokemonInfo *info, enum WildPokemonArea area, u8 rod, bool8 applyLure)
{
    const u8 *weights = PB_GetWildWeights(info, area);
    u8 first = 0, count = 0;
    u8 roll;
    bool8 swap = FALSE;
    if (weights == NULL)
    {
        switch (area)
        {
        case WILD_AREA_LAND: return applyLure ? ChooseWildMonIndex_Land() : GetLandEncounterSlotForMatchCall();
        case WILD_AREA_WATER: return applyLure ? ChooseWildMonIndex_Water() : GetWaterEncounterSlotForMatchCall();
        case WILD_AREA_ROCKS: return ChooseWildMonIndex_Rocks();
        case WILD_AREA_FISHING: return ChooseWildMonIndex_Fishing(rod);
        default: return 0;
        }
    }
    switch (area)
    {
    case WILD_AREA_LAND: count = NUM_LAND_MONS_ENCOUNTER_SLOTS; break;
    case WILD_AREA_WATER: count = NUM_WATER_MONS_ENCOUNTER_SLOTS; break;
    case WILD_AREA_ROCKS: count = NUM_ROCK_SMASH_MONS_ENCOUNTER_SLOTS; break;
    case WILD_AREA_FISHING:
        switch (rod)
        {
        case OLD_ROD: count = 2; break;
        case GOOD_ROD: first = 2; count = 3; break;
        case SUPER_ROD: first = 5; count = 5; break;
        default: return ChooseWildMonIndex_Fishing(rod);
        }
        break;
    default: return 0;
    }
    roll = Random() % 100;
    if (applyLure && LURE_STEP_COUNT != 0 && Random() % 10 < 2)
        swap = TRUE;
    return PB_SelectWeightedSlot(weights, first, count, roll, swap);
}

`;
const PROTOTYPE='u32 PB_ChooseWildMonIndex(const struct WildPokemonInfo *info, enum WildPokemonArea area, u8 rod, bool8 applyLure);\n';
const HOOKS={
 'src/wild_encounter.c':[
  ['#include "data/wild_encounters.h"','#include "data/wild_encounters.h"\n#include "data/pokebacon_wild_weights.h"',1],
  ['u8 ChooseWildMonLevel(const struct WildPokemon *wildPokemon, u8 wildMonIndex, enum WildPokemonArea area)\n{',WRAPPER+'u8 ChooseWildMonLevel(const struct WildPokemon *wildPokemon, u8 wildMonIndex, enum WildPokemonArea area)\n{',1],
  ['wildMonIndex = ChooseWildMonIndex_Land();','wildMonIndex = PB_ChooseWildMonIndex(wildMonInfo, WILD_AREA_LAND, 0, TRUE);',1],
  ['wildMonIndex = ChooseWildMonIndex_Water();','wildMonIndex = PB_ChooseWildMonIndex(wildMonInfo, WILD_AREA_WATER, 0, TRUE);',1],
  ['wildMonIndex = ChooseWildMonIndex_Rocks();','wildMonIndex = PB_ChooseWildMonIndex(wildMonInfo, WILD_AREA_ROCKS, 0, TRUE);',1],
  ['u8 wildMonIndex = ChooseWildMonIndex_Fishing(rod);','u8 wildMonIndex = PB_ChooseWildMonIndex(wildMonInfo, WILD_AREA_FISHING, rod, TRUE);',1],
  ['    level = ChooseWildMonLevel(wildMonInfo->wildPokemon, wildMonIndex, area);',`    // A native lead-ability override may prefer a slot, but a zero base
    // weight explicitly excludes it in a customized ordinary table.
    if (area == WILD_AREA_LAND || area == WILD_AREA_WATER || area == WILD_AREA_ROCKS)
    {
        const u8 *pbWeights = PB_GetWildWeights(wildMonInfo, area);
        u8 pbCount = area == WILD_AREA_LAND ? NUM_LAND_MONS_ENCOUNTER_SLOTS :
                     area == WILD_AREA_WATER ? NUM_WATER_MONS_ENCOUNTER_SLOTS : NUM_ROCK_SMASH_MONS_ENCOUNTER_SLOTS;
        if (pbWeights != NULL && (wildMonIndex >= pbCount || pbWeights[wildMonIndex] == 0))
            wildMonIndex = PB_ChooseWildMonIndex(wildMonInfo, area, 0, TRUE);
    }
    level = ChooseWildMonLevel(wildMonInfo->wildPokemon, wildMonIndex, area);`,1],
  ['landMonsInfo->wildPokemon[ChooseWildMonIndex_Land()]','landMonsInfo->wildPokemon[PB_ChooseWildMonIndex(landMonsInfo, WILD_AREA_LAND, 0, TRUE)]',2],
  ['waterMonsInfo->wildPokemon[ChooseWildMonIndex_Water()]','waterMonsInfo->wildPokemon[PB_ChooseWildMonIndex(waterMonsInfo, WILD_AREA_WATER, 0, TRUE)]',3],
 ],
 'include/wild_encounter.h':[['u32 ChooseWildMonIndex_Land(void);',PROTOTYPE+'u32 ChooseWildMonIndex_Land(void);',1]],
 'src/dexnav.c':[
  ['landMonsInfo->wildPokemon[ChooseWildMonIndex_Land()]','landMonsInfo->wildPokemon[PB_ChooseWildMonIndex(gWildMonHeaders[headerId].encounterTypes[timeOfDay].landMonsInfo, WILD_AREA_LAND, 0, TRUE)]',1],
  ['waterMonsInfo->wildPokemon[ChooseWildMonIndex_Water()]','waterMonsInfo->wildPokemon[PB_ChooseWildMonIndex(gWildMonHeaders[headerId].encounterTypes[timeOfDay].waterMonsInfo, WILD_AREA_WATER, 0, TRUE)]',1],
 ],
 'src/match_call.c':[
  ['slot = GetLandEncounterSlotForMatchCall();','slot = PB_ChooseWildMonIndex(gWildMonHeaders[i].encounterTypes[timeOfDay].landMonsInfo, WILD_AREA_LAND, 0, FALSE);',1],
  ['slot = GetWaterEncounterSlotForMatchCall();','slot = PB_ChooseWildMonIndex(gWildMonHeaders[i].encounterTypes[timeOfDay].waterMonsInfo, WILD_AREA_WATER, 0, FALSE);',1],
 ],
};
function transform(path,b,reverse=false){check(b instanceof Uint8Array,'Missing reviewed runtime file '+path+'.');let s=sourceText(b);for(const [a,z,n] of (reverse?[...HOOKS[path]].reverse():HOOKS[path])){const from=reverse?z:a,to=reverse?a:z;check(s.split(from).length-1===n,'Reviewed hook differs: '+path+'.');s=s.split(from).join(to);}return sourceBytes(s);}
const nativeMatches=(p,b)=>b?.length===WILD_WEIGHT_HOOK_PROFILE[p][0]&&crc32(b)===WILD_WEIGHT_HOOK_PROFILE[p][1];
export function wildWeightHeader(entries){validateWildWeightEntries(entries);return `// Generated by PokéBacon Studio. Edit through the source encounter editor.
struct PBWildWeightEntry
{
    const struct WildPokemonInfo *info;
    u8 area;
    u8 weights[12];
};

static const struct PBWildWeightEntry sPBWildWeights[] =
{
`+sorted(entries).map(r=>{
 const [suffix,area]=METHODS[r.field],version=r.label.includes('FireRed')?'FIRERED':r.label.includes('LeafGreen')?'LEAFGREEN':'EMERALD';
 return '#ifdef '+version+'\n    { &'+r.label+'_'+suffix+'Info, '+area+', { '+r.weights.join(', ')+' } },\n#endif\n';
 }).join('')+`    { NULL, 0, { 0 } }
};

static const u8 *PB_GetWildWeights(const struct WildPokemonInfo *info, enum WildPokemonArea area)
{
    u32 i;
    for (i = 0; sPBWildWeights[i].info != NULL; i++)
        if (sPBWildWeights[i].info == info && sPBWildWeights[i].area == area)
            return sPBWildWeights[i].weights;
    return NULL;
}

// Roll is 0..99. Every rod/method subtotal is 100; a zero slot is
// never selected. Preserve the native 20% lure reversal only when
// the corresponding reversed slot is enabled in the customized table.
static u8 PB_SelectWeightedSlot(const u8 *weights, u8 first, u8 count, u8 roll, bool8 swap)
{
    u8 i, selected = first;
    for (i = first; i < first + count; i++)
    {
        if (roll < weights[i])
        {
            selected = i;
            break;
        }
        roll -= weights[i];
    }
    if (swap)
    {
        u8 reversed = first + count - 1 - (selected - first);
        if (weights[reversed] != 0)
            selected = reversed;
    }
    return selected;
}
`;}
export function wildWeightSourceState(files){const json=files.get(WILD_WEIGHT_JSON),header=files.get(WILD_WEIGHT_HEADER);if(!json&&!header){return{installed:false,available:Object.keys(WILD_WEIGHT_HOOK_PROFILE).every(p=>nativeMatches(p,files.get(p))),entries:[],crc:0,originals:new Map()};}
 check(json&&header,'Incomplete custom weights source policy. Reattach the complete project.');let parsed;try{parsed=JSON.parse(sourceText(json));}catch{throw Error('Source encounter weights: Invalid policy JSON.');}check(parsed&&Object.keys(parsed).length===3&&parsed.format==='pokebacon-source-wild-weights'&&parsed.version===1,'Unsupported source weights policy.');validateWildWeightEntries(parsed.entries);check(sourceText(header)===wildWeightHeader(parsed.entries),'Generated encounter weight registry differs from policy.');const originals=new Map();for(const p of Object.keys(WILD_WEIGHT_HOOK_PROFILE)){const original=transform(p,files.get(p),true);check(nativeMatches(p,original),'Installed runtime changed outside reviewed hooks: '+p);originals.set(p,original);}return{installed:true,available:true,entries:parsed.entries,crc:crc32(json),originals};}
export function applyWildWeightPolicy(original,files,entries){const state=wildWeightSourceState(original);validateWildWeightEntries(entries);check(state.available,'The exact native runtime is not attached for custom weights.');const out=new Map(files);for(const p of [...Object.keys(WILD_WEIGHT_HOOK_PROFILE),WILD_WEIGHT_HEADER,WILD_WEIGHT_JSON]){const a=original.get(p),b=files.get(p);check(a===b||a&&b&&a.length===b.length&&a.every((n,i)=>n===b[i]),'Another source edit changed '+p+'. Export separately.');}
 for(const p of Object.keys(WILD_WEIGHT_HOOK_PROFILE))out.set(p,state.installed?original.get(p):transform(p,original.get(p)));
 out.set(WILD_WEIGHT_HEADER,sourceBytes(wildWeightHeader(entries)));out.set(WILD_WEIGHT_JSON,sourceBytes(JSON.stringify({format:'pokebacon-source-wild-weights',version:1,entries:sorted(entries)},null,2)+'\n'));return out;}
