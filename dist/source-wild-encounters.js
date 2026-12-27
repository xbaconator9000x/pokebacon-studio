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
export function sourceWildSupported(files){try{verifyProfile(files);return files.has(WILD_SOURCE_PATH);}catch{return false;}}
export function normalizeWildSpecies(value){const s=String(value??'').trim().toUpperCase().replace(/\s+/g,'_');return s.startsWith('SPECIES_')?s:'SPECIES_'+s;}
function validateTable(t,field,{source=false}={}){check(t&&typeof t==='object'&&!Array.isArray(t)&&Object.keys(t).length===2&&own(t,'encounter_rate')&&own(t,'mons')&&int(t.encounter_rate,0,255)&&Array.isArray(t.mons)&&t.mons.length===EXPECTED[field].length,'Invalid or unsupported '+field+' table.');for(const m of t.mons){check(m&&typeof m==='object'&&!Array.isArray(m)&&Object.keys(m).length===3&&own(m,'min_level')&&own(m,'max_level')&&own(m,'species')&&int(m.min_level,1,100)&&int(m.max_level,m.min_level,100)&&speciesId(m.species),'Invalid species or level range in '+field+'.');}return t;}
export function sourceWildCatalogue(files){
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
export function validateSourceWildEdits(settings){const rows=settings?.sourceWildEdits;if(rows===undefined)return;check(Array.isArray(rows)&&rows.length<=1024,'Too many saved encounter edits.');const seen=new Set();for(const r of rows){check(r&&typeof r==='object'&&[6,9].includes(Object.keys(r).length)&&['map','label','field','sourceCrc','before','after'].every(k=>own(r,k))&&mapId(r.map)&&labelId(r.label)&&fields.includes(r.field)&&int(r.sourceCrc,0,0xffffffff),'Invalid saved encounter edit.');const key=identity(r.map,r.label,r.field);check(!seen.has(key),'Duplicate encounter edit.');seen.add(key);validateTable(r.before,r.field);validateTable(r.after,r.field);if(Object.keys(r).length===9){check(['weightsBefore','weightsAfter','weightsCrc'].every(k=>own(r,k))&&int(r.weightsCrc,0,0xffffffff),'Invalid saved percentage binding.');validateWildWeights(r.field,r.weightsBefore);validateWildWeights(r.field,r.weightsAfter);check(!same(r.weightsBefore,r.weightsAfter),'Empty percentage override.');}else check(!own(r,'weightsBefore')&&!own(r,'weightsAfter')&&!own(r,'weightsCrc'),'Incomplete saved percentage binding.');}}
export function snapshotSourceWildEdit(catalog,map,label,field,table,weights){const record=catalog.records.get(identity(map,label,field));check(record,'Choose an existing encounter table.');validateTable(table,field);const allowed=new Set(catalog.species.map(x=>x.id));check(table.mons.every(m=>allowed.has(m.species)),'Choose an enabled canonical species or one already present in the original wild encounters.');const next=weights??record.weights;validateWildWeights(field,next);const edit={map,label,field,sourceCrc:catalog.crc,before:structuredClone(record.table),after:row(field,table.encounter_rate,table.mons)};if(!same(next,record.weights)){check(record.weightsAvailable,'Attach the complete reviewed engine for custom percentages.');Object.assign(edit,{weightsBefore:[...record.weights],weightsAfter:[...next],weightsCrc:catalog.weightState.crc});}return edit;}
export function applySourceWildEdits(original,files,settings){validateSourceWildEdits(settings);const queued=settings.sourceWildEdits||[];if(!queued.length)return{files,encounters:[]};const catalog=sourceWildCatalogue(original),current=files.get(WILD_SOURCE_PATH),before=original.get(WILD_SOURCE_PATH);check(current?.length===before.length&&current.every((b,i)=>b===before[i]),'Wild source already changed by another writer. Reattach and review.');for(const [p,[len,crc]]of Object.entries(WILD_PROFILE_FILES)){const b=files.get(p);if(p==='include/constants/species.h'&&settings.nativeSpecies){const after=sourceText(b),prior=sourceText(original.get(p));check(after.replace(/(?:^    SPECIES_PB_[A-Z0-9_]+,\n)+(?=    SPECIES_CUSTOM_END,)/gm,'')===prior,'Species constants changed outside the reviewed appended native IDs.');continue;}if(catalog.weightState.originals.has(p)){const prior=original.get(p);check(b?.length===prior.length&&b.every((n,i)=>n===prior[i]),'Another source edit changed the reviewed encounter runtime: '+p);continue;}check(b?.length===len&&crc32(b)===crc,'Another source edit changed the reviewed encounter engine or species configuration: '+p+'. Export separately.');}
 const changes=[],report=[],entries=new Map(catalog.weightState.entries.map(r=>[identity(r.map,r.label,r.field),r]));let weightChanged=false;
 for(const edit of queued){const key=identity(edit.map,edit.label,edit.field),r=catalog.records.get(key);check(r&&catalog.crc===edit.sourceCrc&&same(r.table,edit.before),'Original encounter table changed; reattach and review.');snapshotSourceWildEdit(catalog,edit.map,edit.label,edit.field,edit.after,edit.weightsAfter);if(edit.weightsAfter){check(r.weightsAvailable&&catalog.weightState.crc===edit.weightsCrc&&same(r.weights,edit.weightsBefore),'Original encounter percentage policy changed; reattach and review.');if(same(edit.weightsAfter,r.nativeWeights))entries.delete(key);else entries.set(key,{map:edit.map,label:edit.label,field:edit.field,weights:[...edit.weightsAfter]});weightChanged=true;}if(same(edit.before,edit.after)&&!edit.weightsAfter)continue;
 if(!same(edit.before,edit.after)){changes.push({path:[...r.path,'encounter_rate'],before:edit.before.encounter_rate,after:edit.after.encounter_rate});}
 let changedSlots=0;for(let i=0;i<r.table.mons.length;i++){const a=edit.before.mons[i],b=edit.after.mons[i];if(!same(a,b)){changedSlots++;for(const key of ['min_level','max_level','species'])changes.push({path:[...r.path,'mons',i,key],before:a[key],after:b[key]});}}
 report.push({map:edit.map,variant:edit.label,method:edit.field,rateBefore:edit.before.encounter_rate,rateAfter:edit.after.encounter_rate,changedSlots,...(edit.weightsAfter?{weightsBefore:edit.weightsBefore,weightsAfter:edit.weightsAfter,customWeights:!same(edit.weightsAfter,r.nativeWeights)}:{})});}
 let out=files;if(changes.length){out=new Map(out);out.set(WILD_SOURCE_PATH,editSourceJSONTokens(catalog.doc,changes));}if(weightChanged)out=applyWildWeightPolicy(original,out,[...entries.values()]);return{files:out,encounters:report};}
