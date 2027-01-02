// Exact reviewed PikaYellow encounter runtime and curated-Dex adapter.
// Fixed slot tables only. No runtime hooks, no rewriting inactive donors.
import{sourceText}from'./source-archive.js';
import{crc32}from'./zip.js';
export const YELLOW_WILD_PROFILE_PIN='5b300d54f83b8f21b15c5b509a2d9a99f20ecd71';
export const YELLOW_WILD_PROFILE_FILES=Object.freeze({
 'tools/wild_encounters/wild_encounters_to_header.py':[12524,0xbc198679],
 'src/wild_encounter.c':[52973,0xda246e9e],
 'include/wild_encounter.h':[1865,0x20592eee],
 'include/config/overworld.h':[16657,0x99507b64],
 'include/constants/rtc.h':[3049,0x9cc74d40],
 'include/constants/species.h':[103925,0x3ca0d4f2],
 'include/constants/wild_encounter.h':[315,0x5ea3e266],
 'include/config/species_enabled.h':[55771,0xb1c72479],
 'src/data/pokemon/species_info/gen_1_families.h':[802344,0x71ddd5a5],
 'src/data/pokemon/species_info/gen_2_families.h':[335536,0x78cdfaff],
 'src/data/pokemon/species_info/gen_3_families.h':[506290,0x419d6d69],
 'src/data/pokemon/species_info/gen_4_families.h':[292900,0x6cb16889],
 'src/data/pokemon/species_info/gen_5_families.h':[509820,0xd2adc139],
 'src/data/pokemon/species_info/gen_6_families.h':[300590,0xf0918993],
 'src/data/pokemon/species_info/gen_7_families.h':[299235,0xf43ed8b2],
 'src/data/pokemon/species_info/gen_8_families.h':[326199,0x9f2bac95],
 'src/data/pokemon/species_info/gen_9_families.h':[318232,0x23a2f529],
 'Makefile':[23439,0xae50540c],
 'data/maps/map_groups.json':[54362,0xdad278c9]
});
export function yellowWildProfile(files){return files instanceof Map&&!files.has('src/data/pokebacon_wild_weights.json')&&!files.has('src/data/pokebacon_wild_weights.h')&&Object.entries(YELLOW_WILD_PROFILE_FILES).every(([p,[n,c]])=>{const b=files.get(p);return b?.length===n&&crc32(b)===c;});}
function yellowSpecies(files){
 const macro=new Map();let curated=true;
 const conf=sourceText(files.get('include/config/species_enabled.h'));
 for(const raw of conf.split('\n')){
  const l=raw.trim().replace(/\s*\/\/.*$/,'');
  if(l==='#ifdef PIKAYELLOW_CURATED_DEX'){curated=true;continue;}
  if(l==='#else'){curated=false;continue;}
  if(l==='#endif'){curated=true;continue;}
  const m=/^#define\s+(P_[A-Z0-9_]+)\s+([A-Z0-9_]+)$/.exec(l);
  if(curated&&m)macro.set(m[1],m[2]);
 }
 const enabled=(name,seen=new Set())=>{if(name==='TRUE')return true;if(name==='FALSE'||seen.has(name))return false;seen.add(name);return enabled(macro.get(name)||'FALSE',seen);};
 const symbols=new Set([...sourceText(files.get('include/constants/species.h')).matchAll(/^\s*#define\s+(SPECIES_[A-Z0-9_]+)\s+[1-9]\d*\s*(?:\/\/.*)?$/gm)].map(m=>m[1]));
 const ordinary=new Map(),populated=new Map(),dexById=new Map();
 for(let g=1;g<=9;g++){
  const header=sourceText(files.get('src/data/pokemon/species_info/gen_'+g+'_families.h')),lines=header.split('\n'),stack=[];
  for(let i=0;i<lines.length;i++){
   const l=lines[i].trim().replace(/\s*\/\/.*$/,'');
   if(/^#if(?:def|ndef)?\s+/.test(l)){stack.push(l);continue;}
   if(/^#endif\b/.test(l)){stack.pop();continue;}
   if(/^#(?:elif|else)\b/.test(l)){stack[stack.length-1]=l;continue;}
   const match=/^\[SPECIES_([A-Z0-9_]+)\]\s*=\s*(.*)$/.exec(l);
   if(!match||!stack.every(x=>/^#if P_[A-Z0-9_]+$/.test(x)&&enabled(x.slice(4))))continue;
   const id='SPECIES_'+match[1];if(!symbols.has(id))continue;
   if(match[2]){if(/^UNOWN_MISC_INFO\(/.test(match[2])&&/^SPECIES_UNOWN(?:_[A-Z0-9_]+)?$/.test(id)){populated.set(id,'UNOWN');if(id==='SPECIES_UNOWN')ordinary.set(id,'UNOWN');}continue;}
   let j=i+1;while(j<lines.length&&!/^    \},/.test(lines[j])&&!/^\s*\[SPECIES_[A-Z0-9_]+\]\s*=/.test(lines[j]))j++;
   const block=lines.slice(i+1,j).join('\n'),name=/\.speciesName\s*=\s*_\("([^"\n]+)"\)/.exec(block),dex=/\.natDexNum\s*=\s*NATIONAL_DEX_([A-Z0-9_]+)/.exec(block);
   if(!name||!dex||!/\.baseHP\s*=\s*(?:[1-9]\d*|P_UPDATED_STATS\s*>=\s*GEN_\d\s*\?\s*[1-9]\d*\s*:\s*[1-9]\d*)\s*,/.test(block))continue;
   populated.set(id,name[1]);dexById.set(id,dex[1]);
   if(dex[1]===match[1]||stack.some(x=>/^#if P_(ALOLAN|GALARIAN|HISUIAN|PALDEAN)_FORMS$/.test(x))&&!/_(TOTEM|MEGA|GMAX|TERA|PRIMAL)(?:_|$)/.test(match[1]))ordinary.set(id,name[1]);
  }
 }
 for(const m of sourceText(files.get('include/constants/species.h')).matchAll(/^\s*#define\s+(SPECIES_[A-Z0-9_]+)\s+(SPECIES_[A-Z0-9_]+)\s*(?:\/\/.*)?$/gm)){const [,id,target]=m;if(!populated.has(target))continue;populated.set(id,populated.get(target));if(ordinary.has(target)||dexById.get(target)===id.slice(8))ordinary.set(id,populated.get(target));}
 return{ordinary,populated};
}
// Mirrors the reviewed Python generator's shared-label and time grouping.
// PikaYellow's build defines both PIKAYELLOW and POKEMON_HNS; it does not
// define FIRERED, LEAFGREEN or EMERALD. The reviewed generator additionally
// activates its FireRed conditional when PIKAYELLOW is defined.
export function yellowEncounterVariant(label){
 let shared=label,time='Day';for(const t of ['Morning','Day','Night'])if(label.includes(t)){time=t;shared=shared.replaceAll('_'+t,'');}
 const version=shared.includes('FireRed')?'FireRed':shared.includes('LeafGreen')?'LeafGreen':/_Hns|_hns/.test(shared)?'HNS':'Emerald';
 return{shared,time,version,active:version==='FireRed'||version==='HNS'};
}
export function yellowWildCatalogue(files,doc,{path,fields,expected,rods,validateTable,identity,row,check}){
 check(yellowWildProfile(files),'The exact reviewed Yellow source profile has changed. No encounter writes.');
 const groups=doc.parsed?.wild_encounter_groups;check(Array.isArray(groups),'Missing native encounter groups.');
 const groupIndex=groups.findIndex(g=>g.label==='gWildMonHeaders');check(groupIndex>=0&&groups.filter(g=>g.label==='gWildMonHeaders').length===1,'Ambiguous native map encounter group.');
 const g=groups[groupIndex];check(g.for_maps===true&&Array.isArray(g.fields)&&g.fields.length===fields.length&&Array.isArray(g.encounters)&&g.encounters.length<=4096,'Unsupported map encounter schema.');
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 for(const f of fields){const items=g.fields.filter(x=>x.type===f);check(items.length===1&&same(items[0].encounter_rates,expected[f])&&(f==='fishing_mons'?same(items[0].groups,rods):items[0].groups===undefined),'Encounter slot weights/rod group changed: '+f);}
 const topology=new TextEncoder().encode(JSON.stringify(g.encounters.map(e=>[e.map,e.base_label,fields.filter(f=>Object.hasOwn(e,f))])));
 check(topology.length===53369&&crc32(topology)===0x2c72b930,'Yellow native map/variant/method identities differ from this reviewed source. No encounter writes.');
 const {ordinary,populated}=yellowSpecies(files),species=new Map(ordinary),maps=[],records=new Map(),unsupported=[],labels=new Set(),byMap=new Map(),byShared=new Map(),inactive=[];
 for(const e of g.encounters){
  check(e&&typeof e.map==='string'&&/^MAP_[A-Z0-9_]{1,120}$/.test(e.map)&&typeof e.base_label==='string'&&/^[A-Za-z_][A-Za-z0-9_]{0,120}$/.test(e.base_label)&&!labels.has(e.base_label),'Ambiguous encounter variant identity.');
  labels.add(e.base_label);const v=yellowEncounterVariant(e.base_label);
  if(!v.active){inactive.push({map:e.map,label:e.base_label,version:v.version});continue;}
  if(!byMap.has(e.map))byMap.set(e.map,new Set());byMap.get(e.map).add(v.shared);
  if(!byShared.has(v.shared))byShared.set(v.shared,[]);byShared.get(v.shared).push({map:e.map,time:v.time});
 }
 for(const [i,e]of g.encounters.entries()){
  const v=yellowEncounterVariant(e.base_label);if(!v.active)continue;
  const methods=[];
  for(const field of fields){if(!Object.hasOwn(e,field))continue;let reason='';
   if(byMap.get(e.map).size!==1)reason='Multiple native headers share this map; special selector or shadowed variant. Preserved read-only.';
   else if(byShared.get(v.shared).some(x=>x.map!==e.map)||byShared.get(v.shared).filter(x=>x.time===v.time).length!==1)reason='Ambiguous native time or map header. Preserved read-only.';
   let t;
   if(!reason&&Array.isArray(e[field]?.mons)&&e[field].mons.some(m=>m?.species==='SPECIES_NONE'))reason='Native placeholder species (SPECIES_NONE). Preserved read-only.';
   if(!reason){try{t=validateTable(e[field],field,{source:true});}catch(error){reason=Array.isArray(e[field]?.mons)?'Native method has '+e[field].mons.length+' entries; expected '+expected[field].length+' valid fixed slots. Preserved read-only.':'Unsupported native method. Preserved read-only.';}}
   if(!reason){const bad=t.mons.find(m=>!populated.has(m.species));if(bad)reason='Unpopulated or disabled source species: '+bad.species+'. Preserved read-only.';}
   const pallet=e.map==='MAP_PALLET_TOWN'&&field==='land_mons'&&v.version==='FireRed';
   if(!reason&&pallet&&(t.encounter_rate<1||t.encounter_rate>100||t.mons[0].species!=='SPECIES_PIKACHU'||!t.mons.every(m=>same(m,t.mons[0]))))reason='Special Pallet scene guard requires one mirrored Pikachu table. Preserved read-only.';
   if(reason){unsupported.push({map:e.map,label:e.base_label,field,reason});continue;}
   for(const m of t.mons)if(!species.has(m.species))species.set(m.species,populated.get(m.species)||m.species.slice(8).replaceAll('_',' '));
   const key=identity(e.map,e.base_label,field),weights=pallet?[100,...Array(11).fill(0)]:[...expected[field]];
   records.set(key,{key,map:e.map,label:e.base_label,field,index:i,path:['wild_encounter_groups',groupIndex,'encounters',i,field],table:row(field,t.encounter_rate,t.mons),weights,nativeWeights:[...weights],weightsAvailable:false,rodGroups:field==='fishing_mons'?rods:null,...(pallet?{palletSpecial:true}:{})});
   methods.push(field);
  }
  if(methods.length)maps.push({map:e.map,label:e.base_label,methods});
 }
 return{doc,crc:crc32(files.get(path)),weightState:{installed:false,available:false,entries:[],crc:0,originals:new Map()},profile:'yellow',profilePin:YELLOW_WILD_PROFILE_PIN,maps,records,unsupported,inactive,species:[...species].map(([id,name])=>({id,name})).sort((a,b)=>a.name.localeCompare(b.name))};
}
