import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {sourceFluffyProfile,sourceFluffyExtendedTypes,applySourceFluffy} from '../dist/source-fluffy-profile.js';
import {compileHnsFluffyCandidate} from '../dist/hns-source-ability.candidate.js';
import {importSourceEntries,prepareSourceExport,validateSourceSettings} from '../dist/source-project.js';
import {sourceBytes,sourceText,keepSource} from '../dist/source-archive.js';
import {emeraldCustomAbilitySupport} from '../dist/emerald-source-ability.js';
const root=process.env.PB_HNS206_SOURCE;
const target='src/battle_util.c';
const pins=[target,'include/constants/pokemon.h','include/battle.h','include/battle_util.h','include/constants/abilities.h','include/config/battle.h'];
const rule=(condition,value)=>({when:'damage_calculation',condition,effect:'damage_multiplier',target:'self',parameter:'incoming',value});
const recipe={id:'hns-witness',name:'HNS witness',rules:[rule('contact',50),rule('fire',200),rule('ice',50),rule('contact_electric',50),rule('ground',150),rule('non_contact_water',75)]};
const project={abilityStudio:{abilities:[recipe]}};
test('source dispatcher never enables unknown or non-Emerald engine',()=>{
 const files=new Map([[target,sourceBytes('unknown')]]);
 assert.equal(sourceFluffyProfile(files,'pokeemerald'),null);
 assert.equal(sourceFluffyExtendedTypes(files,'pokeemerald'),false);
 assert.equal(applySourceFluffy(files,'pokeemerald',undefined,project),files);
 assert.throws(()=>applySourceFluffy(files,'pokeemerald',recipe.id,project),/does not match/);
});
test('exact H&S import, binding, saved project reopen and isolated export', {skip:!root},async()=>{
 const entries=new Map();
 function walk(dir,base=''){
  for(const item of fs.readdirSync(dir,{withFileTypes:true})){
   const rel=base+item.name;
   if(!keepSource(rel))continue;
   if(item.isDirectory())walk(path.join(dir,item.name),rel+'/');
   else if(item.isFile())entries.set(rel,new Uint8Array(fs.readFileSync(path.join(dir,item.name))));
  }
 }
 walk(root);
 const imported=await importSourceEntries(entries,'Heart & Soul 2.0.6');
 const {files,settings}=imported;
 assert.equal(settings.engine,'pokeemerald');
 assert.equal(sourceFluffyProfile(files,settings.engine),'heart-soul-2.0.6');
 assert.equal(sourceFluffyExtendedTypes(files,settings.engine),true);
 assert.deepEqual(emeraldCustomAbilitySupport(files,settings.engine),[]);
 const reopened=JSON.parse(JSON.stringify({...project,sourceEngine:{...settings,fluffyRecipe:recipe.id}}));
 validateSourceSettings(reopened.sourceEngine);
 const result=prepareSourceExport(files,reopened.sourceEngine,reopened);
 assert.deepEqual(result.report.ability,{slot:'ABILITY_FLUFFY',recipeId:recipe.id,profile:'heart-soul-2.0.6'});
 assert.equal(result.report.sourceProfile,'heart-soul-2.0.6');
 assert.equal(result.report.build.target,'hns');
 assert.deepEqual(result.report.changes.map(c=>c.path),[target]);
 assert.deepEqual(result.files.get(target),compileHnsFluffyCandidate(files,recipe.rules).get(target));
 assert.equal(sourceText(files.get(target)),fs.readFileSync(path.join(root,target),'utf8'));
 for(const[p,b] of files)if(p!==target)assert.equal(result.files.get(p),b);
 assert.deepEqual(JSON.parse(sourceText(result.files.get('studio/editor-project.pokebacon.json'))),reopened);
 assert.throws(()=>prepareSourceExport(result.files,reopened.sourceEngine,reopened),/does not match/);
 assert.throws(()=>prepareSourceExport(files,{...reopened.sourceEngine,customSourceAbility:{recipeId:recipe.id,species:'Squirtle',description:'Test'}},reopened),/does not match/);
 const drift=new Map(files), header=pins[1], b=drift.get(header).slice();b[b.length-1]^=1;drift.set(header,b);
 assert.equal(sourceFluffyProfile(drift,settings.engine),null);
 assert.throws(()=>applySourceFluffy(drift,settings.engine,recipe.id,reopened,files),/conflicting edits|queued edits/);
 const rain={id:'rain',name:'Rain',rules:[{when:'switch_in',condition:'always',effect:'weather',target:'field',parameter:'rain',value:5}]};
 assert.throws(()=>prepareSourceExport(files,{...reopened.sourceEngine,fluffyRecipe:'rain'},{abilityStudio:{abilities:[rain]}}),/Rule 1/);
 console.log('PASS_HNS_SOURCE_IMPORT_EXPORT files='+files.size+' changed=1 saved_binding=true');
});

test('H&S zip build helper selects hns, preserves source multiboot, and leaves input untouched',async()=>{
 const {tmpdir}=await import('node:os');
 const {spawnSync}=await import('node:child_process');
 const temp=fs.mkdtempSync(path.join(tmpdir(),'pb-hns-build-test-'));
 try{
  const root=path.join(temp,'source'),bin=path.join(temp,'bin');
  for(const d of ['tools','studio','data'])fs.mkdirSync(path.join(root,d),{recursive:true});
  fs.mkdirSync(bin);
  fs.copyFileSync(new URL('../dist/native-source/build-source-project.py',import.meta.url),path.join(root,'tools/build-source-project.py'));
  fs.writeFileSync(path.join(root,'Makefile'),'GAME_VERSION := POKEMON_HNS\n');
  fs.writeFileSync(path.join(root,'check_history.sh'),'# documented marker\n');
  fs.writeFileSync(path.join(root,'data/mb_test.gba'),Buffer.from([1,2,3]));
  fs.writeFileSync(path.join(root,'previous.gba'),Buffer.from([4,5,6]));
  fs.writeFileSync(path.join(root,'studio/source-report.json'),JSON.stringify({engine:'pokeemerald',engineName:'Heart & Soul',sourceProfile:'heart-soul-2.0.6',changes:[]}));
  fs.writeFileSync(path.join(bin,'make'),`#!/usr/bin/env python3
import sys
from pathlib import Path
assert sys.argv[1:]==['-j2','hns']
assert Path('.histignore').is_file()
assert Path('data/mb_test.gba').read_bytes()==bytes([1,2,3])
assert not Path('previous.gba').exists()
b=bytearray(0xc0)
b[0xb2]=0x96
b[0xbd]=(-sum(b[0xa0:0xbd])-0x19)&255
Path('pokehns.gba').write_bytes(b)
`,{mode:0o755});
  const output=path.join(temp,'compiled.gba');
  const run=spawnSync('python3',[path.join(root,'tools/build-source-project.py'),'--build','--output',output],{encoding:'utf8',env:{...process.env,PATH:bin+path.delimiter+process.env.PATH}});
  assert.equal(run.status,0,run.stdout+run.stderr);
  assert.equal(fs.statSync(output).size,0xc0);
  assert.equal(fs.existsSync(path.join(root,'.histignore')),false);
  assert.deepEqual(fs.readFileSync(path.join(root,'previous.gba')),Buffer.from([4,5,6]));
 }finally{fs.rmSync(temp,{recursive:true,force:true});}
});
