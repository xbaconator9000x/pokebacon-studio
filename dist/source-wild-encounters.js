import{yellowWildProfile,yellowWildCatalogue,YELLOW_WILD_PROFILE_FILES}from'./source-wild-yellow.js';
// Fixed-table source encounter authoring for the reviewed Emerald Expansion
// compiler/runtime profile. Existing binary wild encounter editor is separate.
import{readSourceJSONTokens,editSourceJSONTokens}from'./decomp-project.js';
import{sourceText}from'./source-archive.js';
import{crc32}from'./zip.js';
import{DEFAULT_WILD_WEIGHTS,WILD_WEIGHT_RODS,wildWeightSourceState,validateWildWeights,applyWildWeightPolicy}from'./source-wild-weights.js';
export const WILD_SOURCE_PATH='src/data/wild_encounters.json';
export const WILD_PROFILE_PIN='79dd436920845ebc145577649de624f65298c209';
export const WILD_PROFILE_FILES=Object.freeze({
 'tools/wild_encounters/wild_encounters_to_header.py':[12164,0xcc1bbe72],
 'src/wild_encounter.c':[44525,0xfbb2af0d], 'include/wild_encounter.h':[2503,0x5539b8ee],
 'include/config/overworld.h':[17566,0xa72824fa], 'include/constants/rtc.h':[2862,0x7cd2c2b8],
 'include/constants/species.h':[55257,0x1d38bd4f], 'include/constants/wild_encounter.h':[786,0x595a2d31],
 'include/config/species_enabled.h':[34092,0x6ad2a0e6],
 'src/data/pokemon/species_info/gen_1_families.h':[785373,0xa264e586],
 'src/data/pokemon/species_info/gen_2_families.h':[331777,0x039d0354],
 'src/data/pokemon/species_info/gen_3_families.h':[503657,0x35d23468],
 'src/data/pokemon/species_info/gen_4_families.h':[287478,0x247c7ca8],
 'src/data/pokemon/species_info/gen_5_families.h':[505490,0x08de4633],
 'src/data/pokemon/species_info/gen_6_families.h':[295871,0x48c05cf3],
 'src/data/pokemon/species_info/gen_7_families.h':[303686,0x7b435366],
 'src/data/pokemon/species_info/gen_8_families.h':[323141,0xec5ef393],
 'src/data/pokemon/species_info/gen_9_families.h':[317262,0xb8213c7f],
});
export const WILD_FIELDS=Object.freeze({land_mons:'Grass / land',water_mons:'Surf / water',rock_smash_mons:'Rock Smash',fishing_mons:'Fishing'});
const EXPECTED=DEFAULT_WILD_WEIGHTS,RODS=WILD_WEIGHT_RODS;
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),int=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const mapId=v=>typeof v==='string'&&/^MAP_[A-Z0-9_]{1,120}$/.test(v),labelId=v=>typeof v==='string'&&/^[A-Za-z_][A-Za-z0-9_]{0,120}$/.test(v),speciesId=v=>typeof v==='string'&&/^SPECIES_[A-Z0-9_]{1,100}$/.test(v)&&v!=='SPECIES_NONE';
const check=(ok,message)=>{if(!ok)throw Error('Source encounters: '+message);};
const own=(o,k)=>Object.hasOwn(o,k),fields=Object.keys(WILD_FIELDS);
const identity=(map,label,field)=>[map,label,field].join(':');
const row=(field,rate,slots)=>({encounter_rate:rate,mons:slots.map(x=>({min_level:x.min_level,max_level:x.max_level,species:x.species}))});
function verifyProfile(files){check(files instanceof Map,'Attach the original reviewed source.');const state=wildWeightSourceState(files);for(const [p,[len,crc]]of Object.entries(WILD_PROFILE_FILES)){const b=state.originals.get(p)||files.get(p);check(b?.length===len&&crc32(b)===crc,'Reviewed engine/species file differs: '+p+'. No encounter writes.');}return state;}
export function sourceWildSupported(files){if(yellowWildProfile(files))return files.has(WILD_SOURCE_PATH);if(inspectPalletLand(files))return true;try{verifyProfile(files);return files.has(WILD_SOURCE_PATH);}catch{return false;}}
export function normalizeWildSpecies(value){const s=String(value??'').trim().toUpperCase().replace(/\s+/g,'_');return s.startsWith('SPECIES_')?s:'SPECIES_'+s;}
function validateTable(t,field,{source=false}={}){check(t&&typeof t==='object'&&!Array.isArray(t)&&Object.keys(t).length===2&&own(t,'encounter_rate')&&own(t,'mons')&&int(t.encounter_rate,0,255)&&Array.isArray(t.mons)&&t.mons.length===EXPECTED[field].length,'Invalid or unsupported '+field+' table.');for(const m of t.mons){check(m&&typeof m==='object'&&!Array.isArray(m)&&Object.keys(m).length===3&&own(m,'min_level')&&own(m,'max_level')&&own(m,'species')&&int(m.min_level,1,100)&&int(m.max_level,m.min_level,100)&&speciesId(m.species),'Invalid species or level range in '+field+'.');}return t;}
export function sourceWildCatalogue(files){
 if(yellowWildProfile(files))return yellowWildCatalogue(files,readSourceJSONTokens(files,WILD_SOURCE_PATH),{path:WILD_SOURCE_PATH,fields,expected:EXPECTED,rods:RODS,validateTable,identity,row,check});
 const weightState=verifyProfile(files);const doc=readSourceJSONTokens(files,WILD_SOURCE_PATH),root=doc.parsed,groups=root?.wild_encounter_groups;
 check(Array.isArray(groups),'Missing native encounter groups.');const groupIndex=groups.findIndex(g=>g.label==='gWildMonHeaders');check(groupIndex>=0&&groups.filter(g=>g.label==='gWildMonHeaders').length===1,'Map encounter group is ambiguous.');const g=groups[groupIndex];
 check(g.for_maps===true&&Array.isArray(g.fields)&&g.fields.length===fields.length&&Array.isArray(g.encounters)&&g.encounters.length<=4096,'Unsupported map encounter schema.');
 for(const f of fields){const items=g.fields.filter(x=>x.type===f);check(items.length===1&&same(items[0].encounter_rates,EXPECTED[f])&&(f==='fishing_mons'?same(items[0].groups,RODS):items[0].groups===undefined),'Encounter slot weights/rod group changed: '+f);}
 const symbols=new Set([...sourceText(files.get('include/constants/species.h')).matchAll(/^\s*(SPECIES_[A-Z0-9_]+)\s*=/gm)].map(m=>m[1])),species=new Map();
 // Verified enabled source configuration, plus canonical explicitly populated species.
 // Battle-only/noncanonical forms are available only if already present in map encounters.
 for(let i=1;i<=9;i++){const s=sourceText(files.get(`src/data/pokemon/species_info/gen_${i}_families.h`));const a=s.split(/^\s*\[SPECIES_([A-Z0-9_]+)\]\s*=\s*\{/m);for(let k=1;k<a.length;k+=2){const id='SPECIES_'+a[k],block=a[k+1].split(/^    \},/m)[0],name=/\.speciesName\s*=\s*_\("([^"\n]+)"\)/.exec(block),dex=/\.natDexNum\s*=\s*NATIONAL_DEX_([A-Z0-9_]+)/.exec(block);if(symbols.has(id)&&name&&dex?.[1]===a[k]&&/\.baseHP\s*=\s*[1-9]\d*/.test(block))species.set(id,name[1]);}}
 const overrides=new Map(weightState.entries.map(r=>[identity(r.map,r.label,r.field),r.weights])),symbolsByLabel=new Map();for(const group of groups)for(const row of group.encounters||[])for(const f of fields)if(own(row,f)){const key=row.base_label+':'+f;symbolsByLabel.set(key,(symbolsByLabel.get(key)||0)+1);}
 const maps=[],labels=new Set(),records=new Map();for(const [i,e]of g.encounters.entries()){
  check(e&&mapId(e.map)&&labelId(e.base_label)&&!labels.has(e.base_label),'Ambiguous encounter variant identity.');labels.add(e.base_label);const methods=[];
  for(const field of fields)if(own(e,field)){const t=validateTable(e[field],field,{source:true});for(const m of t.mons){check(symbols.has(m.species),'Unknown original species '+m.species);if(!species.has(m.species))species.set(m.species,m.species.slice(8).replaceAll('_',' '));}const key=identity(e.map,e.base_label,field);records.set(key,{key,map:e.map,label:e.base_label,field,index:i,path:['wild_encounter_groups',groupIndex,'encounters',i,field],table:row(field,t.encounter_rate,t.mons),weights:[...(overrides.get(key)||EXPECTED[field])],nativeWeights:[...EXPECTED[field]],weightsAvailable:weightState.available&&symbolsByLabel.get(e.base_label+':'+field)===1,rodGroups:field==='fishing_mons'?RODS:null});methods.push(field);}
  if(methods.length)maps.push({map:e.map,label:e.base_label,methods});
 }
 for(const [key]of overrides)check(records.get(key)?.weightsAvailable,'Custom weight table is missing or has ambiguous native labels: '+key);
 return{doc,crc:crc32(files.get(WILD_SOURCE_PATH)),weightState,maps,records,species:[...species].map(([id,name])=>({id,name})).sort((a,b)=>a.name.localeCompare(b.name))};
}
export function validateSourceWildEdits(settings){if(settings?.palletLandEncounter!==undefined)validatePalletLandEdit(settings.palletLandEncounter);const rows=settings?.sourceWildEdits;if(rows===undefined)return;check(Array.isArray(rows)&&rows.length<=1024,'Too many saved encounter edits.');const seen=new Set();for(const r of rows){check(r&&typeof r==='object'&&[6,9].includes(Object.keys(r).length)&&['map','label','field','sourceCrc','before','after'].every(k=>own(r,k))&&mapId(r.map)&&labelId(r.label)&&fields.includes(r.field)&&int(r.sourceCrc,0,0xffffffff),'Invalid saved encounter edit.');const key=identity(r.map,r.label,r.field);check(!seen.has(key),'Duplicate encounter edit.');seen.add(key);validateTable(r.before,r.field);validateTable(r.after,r.field);if(Object.keys(r).length===9){check(['weightsBefore','weightsAfter','weightsCrc'].every(k=>own(r,k))&&int(r.weightsCrc,0,0xffffffff),'Invalid saved percentage binding.');validateWildWeights(r.field,r.weightsBefore);validateWildWeights(r.field,r.weightsAfter);check(!same(r.weightsBefore,r.weightsAfter),'Empty percentage override.');}else check(!own(r,'weightsBefore')&&!own(r,'weightsAfter')&&!own(r,'weightsCrc'),'Incomplete saved percentage binding.');}}
export function snapshotSourceWildEdit(catalog,map,label,field,table,weights){const record=catalog.records.get(identity(map,label,field));check(record,'Choose an existing encounter table.');validateTable(table,field);if(record.palletSpecial)check(int(table.encounter_rate,1,100)&&table.mons[0].species==='SPECIES_PIKACHU'&&table.mons.every(m=>same(m,table.mons[0])),'Special Pallet land encounters require 1–100% frequency and mirrored Pikachu slots.');const allowed=new Set(catalog.species.map(x=>x.id));check(table.mons.every(m=>allowed.has(m.species)),'Choose an enabled canonical species or one already present in the original wild encounters.');const next=weights??record.weights;validateWildWeights(field,next);const edit={map,label,field,sourceCrc:catalog.crc,before:structuredClone(record.table),after:row(field,table.encounter_rate,table.mons)};if(!same(next,record.weights)){check(record.weightsAvailable,'Attach the complete reviewed engine for custom percentages.');Object.assign(edit,{weightsBefore:[...record.weights],weightsAfter:[...next],weightsCrc:catalog.weightState.crc});}return edit;}
export function applySourceWildEdits(original,files,settings){validateSourceWildEdits(settings);const queued=settings.sourceWildEdits||[];if(settings.palletLandEncounter){check(!queued.length,'Export reviewed campaign land creation separately from fixed-table edits.');return applyPalletLand(original,files,settings.palletLandEncounter);}if(!queued.length)return{files,encounters:[]};const catalog=sourceWildCatalogue(original),current=files.get(WILD_SOURCE_PATH),before=original.get(WILD_SOURCE_PATH);check(current?.length===before.length&&current.every((b,i)=>b===before[i]),'Wild source already changed by another writer. Reattach and review.');for(const [p,[len,crc]]of Object.entries(catalog.profile==='yellow'?YELLOW_WILD_PROFILE_FILES:WILD_PROFILE_FILES)){const b=files.get(p);if(catalog.profile==='yellow'){const prior=original.get(p);check(b?.length===prior.length&&b.every((n,i)=>n===prior[i]),'Another source edit changed the reviewed Yellow encounter runtime or configuration: '+p+'. Export separately.');continue;}if(p==='include/constants/species.h'&&settings.nativeSpecies){const after=sourceText(b),prior=sourceText(original.get(p));check(after.replace(/(?:^    SPECIES_PB_[A-Z0-9_]+,\n)+(?=    SPECIES_CUSTOM_END,)/gm,'')===prior,'Species constants changed outside the reviewed appended native IDs.');continue;}if(catalog.weightState.originals.has(p)){const prior=original.get(p);check(b?.length===prior.length&&b.every((n,i)=>n===prior[i]),'Another source edit changed the reviewed encounter runtime: '+p);continue;}check(b?.length===len&&crc32(b)===crc,'Another source edit changed the reviewed encounter engine or species configuration: '+p+'. Export separately.');}
 const changes=[],report=[],entries=new Map(catalog.weightState.entries.map(r=>[identity(r.map,r.label,r.field),r]));let weightChanged=false;
 for(const edit of queued){const key=identity(edit.map,edit.label,edit.field),r=catalog.records.get(key);check(r&&catalog.crc===edit.sourceCrc&&same(r.table,edit.before),'Original encounter table changed; reattach and review.');snapshotSourceWildEdit(catalog,edit.map,edit.label,edit.field,edit.after,edit.weightsAfter);if(edit.weightsAfter){check(r.weightsAvailable&&catalog.weightState.crc===edit.weightsCrc&&same(r.weights,edit.weightsBefore),'Original encounter percentage policy changed; reattach and review.');if(same(edit.weightsAfter,r.nativeWeights))entries.delete(key);else entries.set(key,{map:edit.map,label:edit.label,field:edit.field,weights:[...edit.weightsAfter]});weightChanged=true;}if(same(edit.before,edit.after)&&!edit.weightsAfter)continue;
 if(!same(edit.before,edit.after)){changes.push({path:[...r.path,'encounter_rate'],before:edit.before.encounter_rate,after:edit.after.encounter_rate});}
 let changedSlots=0;for(let i=0;i<r.table.mons.length;i++){const a=edit.before.mons[i],b=edit.after.mons[i];if(!same(a,b)){changedSlots++;for(const key of ['min_level','max_level','species'])changes.push({path:[...r.path,'mons',i,key],before:a[key],after:b[key]});}}
 report.push({map:edit.map,variant:edit.label,method:edit.field,rateBefore:edit.before.encounter_rate,rateAfter:edit.after.encounter_rate,changedSlots,...(edit.weightsAfter?{weightsBefore:edit.weightsBefore,weightsAfter:edit.weightsAfter,customWeights:!same(edit.weightsAfter,r.nativeWeights)}:{})});}
 let out=files;if(changes.length){out=new Map(out);out.set(WILD_SOURCE_PATH,editSourceJSONTokens(catalog.doc,changes));}if(weightChanged)out=applyWildWeightPolicy(original,out,[...entries.values()]);return{files:out,encounters:report};}

// Reviewed PikaYellow land-table creation and exact per-eligible-step frequency.
// This profile has its own campaign flags and a different native generator/schema.
const PALLET_RUNTIME='src/wild_encounter.c',PALLET_LABELS=['sPalletTown_FireRed','sPalletTown_LeafGreen'];
const PALLET_RUNTIME_LEN=50279,PALLET_RUNTIME_CRC=0x2cf8a983,PALLET_JSON_LEN=2083111,PALLET_JSON_CRC=0xa846a907;
const PALLET_GEN='tools/wild_encounters/wild_encounters_to_header.py';
const PALLET_GEN_OLD='self.WriteLine(f"#ifdef {version}")';
const PALLET_GEN_NEW='self.WriteLine("#if defined(FIRERED) || defined(PIKAYELLOW)" if version == "FIRERED" else f"#ifdef {version}")';
function palletGeneratorInstall(s){
 check(s.split(PALLET_GEN_OLD).length===3&&!s.includes(PALLET_GEN_NEW),'Reviewed encounter generator anchors differ.');
 return s.split(PALLET_GEN_OLD).join(PALLET_GEN_NEW);
}
function palletGeneratorOriginal(s){
 if(!s.includes(PALLET_GEN_NEW))return s;
 check(s.split(PALLET_GEN_NEW).length===3&&!s.includes(PALLET_GEN_OLD),'Reviewed upgraded encounter generator anchors differ.');
 return s.split(PALLET_GEN_NEW).join(PALLET_GEN_OLD);
}
const PALLET_ANCHOR='bool8 StandardWildEncounter(u16 curMetatileBehavior, u16 prevMetatileBehavior)\n';
const PALLET_GATE='    if (sWildEncountersDisabled == TRUE)\n        return FALSE;\n';
const PALLET_SWEET='    PlayerGetDestCoords(&x, &y);\n    headerId = GetCurrentMapWildMonHeaderId();\n';
const PALLET_HELPER=`#if IS_PIKAYELLOW
// PB_PALLET_LAND_BEGIN: reviewed, map-local random encounters.
static bool8 PB_PalletLandMap(void)
{
    return gSaveBlock1Ptr->location.mapGroup == MAP_GROUP(MAP_PALLET_TOWN)
        && gSaveBlock1Ptr->location.mapNum == MAP_NUM(MAP_PALLET_TOWN);
}

static bool8 PB_PalletStarterReady(void)
{
    return FlagGet(FLAG_PY_FRLG_SYS_POKEMON_GET)
        && VarGet(VAR_PY_FRLG_MAP_SCENE_PALLET_TOWN_OAK) >= 1
        && CalculatePlayerPartyCount() > 0
        && !ScriptContext_IsEnabled();
}

static bool8 PB_PalletLandCell(void)
{
    s16 x, y;
    PlayerGetDestCoords(&x, &y);
    return y == MAP_OFFSET && (x == MAP_OFFSET + 12 || x == MAP_OFFSET + 13);
}

static bool8 PB_PalletLandBattle(void)
{
    u16 headerId, roll;
    enum TimeOfDay timeOfDay;
    const struct WildPokemonInfo *info;
    const struct WildPokemon *mon;
    u8 level;

    if (!PB_PalletStarterReady() || !PB_PalletLandCell())
        return FALSE;

    headerId = GetCurrentMapWildMonHeaderId();
    if (headerId == HEADER_NONE)
        return FALSE;
    timeOfDay = GetTimeOfDayForEncounters(headerId, WILD_AREA_LAND);
    info = gWildMonHeaders[headerId].encounterTypes[timeOfDay].landMonsInfo;
    if (info == NULL)
        return FALSE;
    mon = &info->wildPokemon[0];

    {
        // Rejection sampling removes the modulo bias: 65500 equally sized outcomes.
        do { roll = Random(); } while (roll >= 65500);
        if (roll % 100 >= info->encounterRate)
            return FALSE;
    }

    level = mon->minLevel + Random() % (mon->maxLevel - mon->minLevel + 1);
    if (!IsWildLevelAllowedByRepel(level) || !IsAbilityAllowingEncounter(level))
        return FALSE;
    CreateWildMon(mon->species, level);
    BattleSetup_StartWildBattle();
    return TRUE;
}
// PB_PALLET_LAND_END
#endif

`;
const PALLET_STANDARD=`
#if IS_PIKAYELLOW
    if (PB_PalletLandMap())
    {
        if (!PB_PalletStarterReady())
            return FALSE;
        if (MetatileBehavior_IsLandWildEncounter(curMetatileBehavior))
            return PB_PalletLandBattle();
    }
#endif
`;
const PALLET_SCENT=`    #if IS_PIKAYELLOW
    if (PB_PalletLandMap() && MetatileBehavior_IsLandWildEncounter(MapGridGetMetatileBehaviorAt(x, y)))
        return FALSE;
    #endif
`;
function uniqueReplace(s,a,b){check(s.split(a).length===2,'Reviewed Pallet anchor differs.');return s.replace(a,b);}
function palletRuntimeInstall(s){return uniqueReplace(uniqueReplace(uniqueReplace(s,PALLET_ANCHOR,PALLET_HELPER+PALLET_ANCHOR),PALLET_GATE,PALLET_GATE+PALLET_STANDARD),PALLET_SWEET,PALLET_SWEET.replace('    headerId',PALLET_SCENT+'    headerId'));}
function palletRuntimeOriginal(s){if(!s.includes('PB_PALLET_LAND_BEGIN'))return s;return uniqueReplace(uniqueReplace(uniqueReplace(s,PALLET_HELPER,''),PALLET_GATE+PALLET_STANDARD,PALLET_GATE),PALLET_SWEET.replace('    headerId',PALLET_SCENT+'    headerId'),PALLET_SWEET);}
const encoder=new TextEncoder();
const bytesEqual=(a,b)=>a?.length===b?.length&&a.every((v,i)=>v===b[i]);
const pinText=(s,len,crc)=>{const b=encoder.encode(s);return b.length===len&&crc32(b)===crc;};
const palletNeedle=label=>'          "base_label": "'+label+'",\n';
function palletLandBlock(edit){const table={encounter_rate:edit.rate,mons:Array.from({length:12},()=>({min_level:edit.min,max_level:edit.max,species:edit.species}))};return '          "land_mons": '+JSON.stringify(table,null,2).replace(/\n/g,'\n          ')+',\n';}
export function validatePalletLandEdit(edit){check(edit&&Object.keys(edit).length===4&&int(edit.rate,1,100)&&int(edit.min,1,100)&&int(edit.max,edit.min,100)&&speciesId(edit.species),'Invalid Pallet land encounter settings.');return edit;}
export function inspectPalletLand(files){
 try{
  const runtime=sourceText(files.get(PALLET_RUNTIME)),originalRuntime=palletRuntimeOriginal(runtime),raw=sourceText(files.get(WILD_SOURCE_PATH));
  check(pinText(originalRuntime,PALLET_RUNTIME_LEN,PALLET_RUNTIME_CRC),'Unreviewed Pallet runtime.');
  const runtimeGenerator=sourceText(files.get(PALLET_GEN)),originalGenerator=palletGeneratorOriginal(runtimeGenerator),gen=encoder.encode(originalGenerator);check(gen?.length===12374&&crc32(gen)===0x9d204de4,'Unreviewed encounter generator.');
  const defs=sourceText(files.get('include/constants/pikayellow_campaign.h'));
  check(/^#define FLAG_PY_FRLG_SYS_POKEMON_GET 0xBFB$/m.test(defs)&&/^#define VAR_PY_FRLG_MAP_SCENE_PALLET_TOWN_OAK 0x4130$/m.test(defs),'Reviewed campaign flags missing.');
  const map=JSON.parse(sourceText(files.get('data/maps/PalletTown_Frlg/map.json')));
  check(map.id==='MAP_PALLET_TOWN'&&map.layout==='LAYOUT_PALLET_TOWN','Reviewed Pallet identity missing.');
  const rows=JSON.parse(raw).wild_encounter_groups.find(g=>g.label==='gWildMonHeaders').encounters.filter(r=>r.map==='MAP_PALLET_TOWN'&&PALLET_LABELS.includes(r.base_label));
  check(rows.length===2&&new Set(rows.map(r=>r.base_label)).size===2,'Pallet variants missing.');
  let originalJSON=raw,installed=null;
  if(rows.some(r=>r.land_mons)){
   check(rows.every(r=>r.land_mons),'Incomplete paired Pallet tables.');
   const t=rows[0].land_mons,m=t.mons[0];installed=validatePalletLandEdit({rate:t.encounter_rate,min:m.min_level,max:m.max_level,species:m.species});
   const block=palletLandBlock(installed);for(const label of PALLET_LABELS){const needle=palletNeedle(label);originalJSON=uniqueReplace(originalJSON,needle+block,needle);}
   check(runtime===palletRuntimeInstall(originalRuntime),'Missing matching Pallet runtime.');
  }else check(runtime===originalRuntime,'Unexpected installed Pallet runtime.');
  check(pinText(originalJSON,PALLET_JSON_LEN,PALLET_JSON_CRC),'Unreviewed surrounding encounter tables.');if(installed)check(installed.species==='SPECIES_PIKACHU','Unreviewed installed species.');
  const symbols=sourceText(files.get('include/constants/species.h')),gen1=sourceText(files.get('src/data/pokemon/species_info/gen_1_families.h'));
  check(/\bSPECIES_PIKACHU\b/.test(symbols)&&/\[SPECIES_PIKACHU\]\s*=\s*\{/.test(gen1),'Reviewed Pikachu species missing.');
  const species=[{id:'SPECIES_PIKACHU',name:'Pikachu'}];
  return {originalRuntime,originalJSON,originalGenerator,generatorUpgradeRequired:runtimeGenerator===originalGenerator,installed,species:species.sort((a,b)=>a.name.localeCompare(b.name))};
 }catch{return null;}
}
export function applyPalletLand(original,files,edit){
 const profile=inspectPalletLand(original);check(profile,'Attach the reviewed PikaYellow source.');
 validatePalletLandEdit(edit);check(profile.species.some(s=>s.id===edit.species),'Choose an enabled reviewed species.');
 check(bytesEqual(original.get(PALLET_RUNTIME),files.get(PALLET_RUNTIME))&&bytesEqual(original.get(WILD_SOURCE_PATH),files.get(WILD_SOURCE_PATH))&&bytesEqual(original.get(PALLET_GEN),files.get(PALLET_GEN)),'Another source writer changed the encounter engine/tables.');
 let json=profile.originalJSON;const block=palletLandBlock(edit);
 for(const label of PALLET_LABELS){const needle=palletNeedle(label);json=uniqueReplace(json,needle,needle+block);}
 const out=new Map(files);out.set(WILD_SOURCE_PATH,encoder.encode(json));out.set(PALLET_RUNTIME,encoder.encode(palletRuntimeInstall(profile.originalRuntime)));out.set(PALLET_GEN,encoder.encode(palletGeneratorInstall(profile.originalGenerator)));
 check(inspectPalletLand(out),'Generated Pallet source could not be reopened.');
 return {files:out,encounters:[{map:'MAP_PALLET_TOWN',method:'land_mons',variants:PALLET_LABELS,ratePercent:edit.rate,minimumLevel:edit.min,maximumLevel:edit.max,species:edit.species,cells:[[12,0],[13,0]],starterGuard:true,modifiers:'Repel and lead ability may suppress; no transition penalty, lure or roaming substitution for these two cells. Sweet Scent is not enabled for this new land table.',runtimeStatus:'source candidate; native external rebuild required'}]};
}
