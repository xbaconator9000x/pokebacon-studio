import{sourceArtworkFixture}from'./synthetic-source-metatile-banks.mjs';
import{YELLOW_WILD_PROFILE_FILES}from'../dist/source-wild-yellow.js';
import{DEFAULT_WILD_WEIGHTS,WILD_WEIGHT_RODS}from'../dist/source-wild-weights.js';
import{crc32}from'../dist/zip.js';
const enc=s=>new TextEncoder().encode(s);
export function yellowWildFixture(){
 const files=sourceArtworkFixture(),put=(p,s)=>files.set(p,enc(s));
 const fields=Object.entries(DEFAULT_WILD_WEIGHTS).map(([type,encounter_rates])=>({type,encounter_rates,...(type==='fishing_mons'?{groups:WILD_WEIGHT_RODS}:{})}));
 const mons=(species,n)=>Array.from({length:n},()=>({min_level:5,max_level:7,species})),table=(species,n=12,rate=20)=>({encounter_rate:rate,mons:mons(species,n)});
 const encounters=[
  {map:'MAP_ROUTE17',base_label:'sRoute17_FireRed',land_mons:table('SPECIES_PIKACHU')},
  {map:'MAP_ROUTE17',base_label:'sRoute17_LeafGreen',land_mons:table('SPECIES_EEVEE')},
  {map:'MAP_ROUTE101',base_label:'gRoute101',land_mons:table('SPECIES_BULBASAUR')},
  {map:'MAP_ROUTE17_HNS',base_label:'gRoute17_hns_Day',land_mons:table('SPECIES_GEODUDE_ALOLA'),water_mons:table('SPECIES_PIKACHU',6)},
  {map:'MAP_ROUTE17_HNS',base_label:'gRoute17_hns_Night',land_mons:table('SPECIES_EEVEE'),fishing_mons:table('SPECIES_NONE',10)},
  {map:'MAP_PALLET_TOWN',base_label:'sPalletTown_FireRed',land_mons:table('SPECIES_PIKACHU',12,1),water_mons:table('SPECIES_BULBASAUR',5,1)},
  {map:'MAP_PALLET_TOWN',base_label:'sPalletTown_LeafGreen',land_mons:table('SPECIES_PIKACHU',12,1),water_mons:table('SPECIES_BULBASAUR',5,1)},
  {map:'MAP_DUPLICATE_HNS',base_label:'gDuplicate_hns_Day',land_mons:table('SPECIES_EEVEE')},
  {map:'MAP_DUPLICATE_HNS',base_label:'gDuplicateShadow_hns_Day',land_mons:table('SPECIES_PIKACHU')},
 ];
 const doc={wild_encounter_groups:[{label:'gWildMonHeaders',for_maps:true,fields,encounters},{label:'gBattlePyramidWildMonHeaders',encounters:[{base_label:'gPractice',land_mons:table('SPECIES_PIKACHU')}]}]};
 put('src/data/wild_encounters.json',JSON.stringify(doc,null,2)+'\n');
 put('include/config/overworld.h','#define OW_TIME_OF_DAY_ENCOUNTERS TRUE\n#define OW_TIME_OF_DAY_DISABLE_FALLBACK FALSE\n#define OW_TIME_OF_DAY_FALLBACK TIME_DAY\n');
 put('include/constants/rtc.h','enum TimeOfDay { TIME_MORNING, TIME_DAY, TIME_NIGHT };\n');
 put('include/constants/species.h',['BULBASAUR','EEVEE','PIKACHU','GEODUDE_ALOLA','ZORUA'].map((s,i)=>'#define SPECIES_'+s+' '+(i+1)).join('\n')+'\n');
 put('include/config/species_enabled.h','#define P_FAMILY_BULBASAUR TRUE\n#define P_FAMILY_EEVEE TRUE\n#define P_FAMILY_PIKACHU TRUE\n#define P_FAMILY_GEODUDE TRUE\n#define P_ALOLAN_FORMS TRUE\n#ifdef PIKAYELLOW_CURATED_DEX\n#define P_FAMILY_ZORUA FALSE\n#else\n#define P_FAMILY_ZORUA TRUE\n#endif\n');
 const species=(id,family,dex=id,regional=false)=>'#if P_FAMILY_'+family+'\n'+(regional?'#if P_ALOLAN_FORMS\n':'')+'    [SPECIES_'+id+'] =\n    {\n        .baseHP = 50,\n        .speciesName = _("'+id+'"),\n        .natDexNum = NATIONAL_DEX_'+dex+',\n    },\n'+(regional?'#endif\n':'')+'#endif\n';
 put('src/data/pokemon/species_info/gen_1_families.h',species('BULBASAUR','BULBASAUR')+species('EEVEE','EEVEE')+species('PIKACHU','PIKACHU')+species('GEODUDE_ALOLA','GEODUDE','GEODUDE',true));
 put('src/data/pokemon/species_info/gen_5_families.h',species('ZORUA','ZORUA'));
 for(const p of Object.keys(YELLOW_WILD_PROFILE_FILES))if(!files.has(p))put(p,'/* Synthetic reviewed profile only. */\n');
 const profile=Object.fromEntries(Object.keys(YELLOW_WILD_PROFILE_FILES).map(p=>[p,[files.get(p).length,crc32(files.get(p))]])),shape=enc(JSON.stringify(encounters.map(e=>[e.map,e.base_label,fields.map(f=>f.type).filter(f=>Object.hasOwn(e,f))])));
 return{files,doc,profile,shape};
}
export function rewriteYellowWildQA(source,fixture){
 const a=/export const YELLOW_WILD_PROFILE_FILES=Object\.freeze\(\{[\s\S]*?\}\);/,b='topology.length===53369&&crc32(topology)===0x2c72b930';
 if(!a.test(source)||!source.includes(b))throw Error('Synthetic fixture does not match reviewed gate anchors.');
 return source.replace(a,'export const YELLOW_WILD_PROFILE_FILES=Object.freeze('+JSON.stringify(fixture.profile)+');').replace(b,'topology.length==='+fixture.shape.length+'&&crc32(topology)==='+crc32(fixture.shape));
}
