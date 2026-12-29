import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {crc32} from '../dist/zip.js';
import {validatePalletLandEdit,validateSourceWildEdits} from '../dist/source-wild-encounters.js';
const edit={rate:1,min:3,max:8,species:'SPECIES_PIKACHU'};
test('Pallet source settings reject invalid rates, levels and unknown fields',()=>{
 assert.deepEqual(validatePalletLandEdit(edit),edit);
 for(const e of [{...edit,rate:0},{...edit,rate:101},{...edit,rate:1.5},{...edit,min:9},{...edit,max:101},{...edit,foo:true}])assert.throws(()=>validateSourceWildEdits({palletLandEncounter:e}),/Invalid Pallet/);
});
const runtime='bool8 StandardWildEncounter(u16 curMetatileBehavior, u16 prevMetatileBehavior)\n{\n    if (sWildEncountersDisabled == TRUE)\n        return FALSE;\n}\nbool8 SweetScentWildEncounter(void)\n{\n    PlayerGetDestCoords(&x, &y);\n    headerId = GetCurrentMapWildMonHeaderId();\n}\n';
const doc={wild_encounter_groups:[{label:'gWildMonHeaders',encounters:[
 {map:'MAP_PALLET_TOWN',base_label:'sPalletTown_FireRed',water_mons:{encounter_rate:1,mons:[]},fishing_mons:{encounter_rate:10,mons:[]}},
 {map:'MAP_PALLET_TOWN',base_label:'sPalletTown_LeafGreen',water_mons:{encounter_rate:1,mons:[]},fishing_mons:{encounter_rate:10,mons:[]}},
 {map:'MAP_ROUTE1',base_label:'sRoute1_FireRed',land_mons:{encounter_rate:20,mons:[]}}
]}]};
const json=JSON.stringify(doc,null,2)+'\n',enc=new TextEncoder(),generator='self.WriteLine(f"#ifdef {version}")\nself.WriteLine(f"#ifdef {version}")\n';
const mk=()=>new Map(Object.entries({'src/wild_encounter.c':runtime,'src/data/wild_encounters.json':json,'tools/wild_encounters/wild_encounters_to_header.py':generator,'include/constants/pikayellow_campaign.h':'#define FLAG_PY_FRLG_SYS_POKEMON_GET 0xBFB\n#define VAR_PY_FRLG_MAP_SCENE_PALLET_TOWN_OAK 0x4130\n','data/maps/PalletTown_Frlg/map.json':'{"id":"MAP_PALLET_TOWN","layout":"LAYOUT_PALLET_TOWN"}','include/constants/species.h':'SPECIES_PIKACHU','src/data/pokemon/species_info/gen_1_families.h':'[SPECIES_PIKACHU] = {'}).map(([k,v])=>[k,enc.encode(v)]));
async function syntheticAdapter(){
 const url=new URL('../dist/source-wild-encounters.js',import.meta.url);
 let s=fs.readFileSync(url,'utf8').replace(/from\s*'(\.\/[^']+)'/g,(_,p)=>"from '"+new URL(p,url).href+"'")
 .replace('PALLET_RUNTIME_LEN=50279,PALLET_RUNTIME_CRC=0x2cf8a983,PALLET_JSON_LEN=2083111,PALLET_JSON_CRC=0xa846a907','PALLET_RUNTIME_LEN='+runtime.length+',PALLET_RUNTIME_CRC='+crc32(enc.encode(runtime))+',PALLET_JSON_LEN='+json.length+',PALLET_JSON_CRC='+crc32(enc.encode(json)))
 .replace('gen?.length===12374&&crc32(gen)===0x9d204de4','gen?.length==='+generator.length+'&&crc32(gen)==='+crc32(enc.encode(generator)));
 return import('data:text/javascript;base64,'+Buffer.from(s).toString('base64'));
}
test('reviewed Pallet insertion is paired, preserves other tables, reopens and fails closed on tampering',async()=>{
 const m=await syntheticAdapter(),files=mk(),p=m.inspectPalletLand(files);assert.ok(p);assert.equal(p.installed,null);assert.equal(p.generatorUpgradeRequired,true);
 const out=m.applySourceWildEdits(files,files,{palletLandEncounter:edit});
 const str=p=>new TextDecoder().decode(out.files.get(p)),after=JSON.parse(str('src/data/wild_encounters.json'));
 for(const r of after.wild_encounter_groups[0].encounters.slice(0,2)){assert.equal(r.land_mons.encounter_rate,1);assert.equal(r.land_mons.mons.length,12);assert.ok(r.land_mons.mons.every(m=>m.species===edit.species&&m.min_level===3&&m.max_level===8));delete r.land_mons;}
 assert.deepEqual(after,doc);assert.deepEqual(m.inspectPalletLand(out.files).installed,edit);assert.equal(m.inspectPalletLand(out.files).generatorUpgradeRequired,false);assert.equal(str("tools/wild_encounters/wild_encounters_to_header.py").split("defined(PIKAYELLOW)").length,3);
 assert.match(str('src/wild_encounter.c'),/FlagGet\(FLAG_PY_FRLG_SYS_POKEMON_GET\)[\s\S]*VarGet\(VAR_PY_FRLG_MAP_SCENE_PALLET_TOWN_OAK\)[\s\S]*CalculatePlayerPartyCount\(\) > 0[\s\S]*!ScriptContext_IsEnabled\(\)/);
 assert.match(str('src/wild_encounter.c'),/y == MAP_OFFSET && \(x == MAP_OFFSET \+ 12 \|\| x == MAP_OFFSET \+ 13\)/);
 assert.match(str('src/wild_encounter.c'),/while \(roll >= 65500\);[\s\S]*roll % 100 >= info->encounterRate/);
 const again=m.applySourceWildEdits(out.files,out.files,{palletLandEncounter:{...edit,rate:2}});assert.equal(m.inspectPalletLand(again.files).installed.rate,2);
 const oldExport=new Map(out.files);oldExport.set("tools/wild_encounters/wild_encounters_to_header.py",enc.encode(generator));assert.equal(m.inspectPalletLand(oldExport).generatorUpgradeRequired,true);const reopened=m.applyPalletLand(oldExport,oldExport,edit);assert.equal(m.inspectPalletLand(reopened.files).generatorUpgradeRequired,false);
 const brokenGen=new Map(files);brokenGen.set("tools/wild_encounters/wild_encounters_to_header.py",enc.encode(generator+"# drift"));assert.equal(m.inspectPalletLand(brokenGen),null);assert.throws(()=>m.applyPalletLand(files,brokenGen,edit),/Another source writer/);
 const tampered=new Map(out.files);tampered.set('src/wild_encounter.c',enc.encode(str('src/wild_encounter.c')+'// unreviewed'));assert.equal(m.inspectPalletLand(tampered),null);
 assert.throws(()=>m.applySourceWildEdits(files,files,{palletLandEncounter:{...edit,species:'SPECIES_EEVEE'}}),/reviewed species/);
 assert.throws(()=>m.applyPalletLand(files,tampered,edit),/Another source writer/);
});
