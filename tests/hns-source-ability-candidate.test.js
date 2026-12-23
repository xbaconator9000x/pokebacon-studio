import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {hnsFluffyCandidateSupport,compileHnsFluffyCandidate} from '../dist/hns-source-ability.candidate.js';
import {emeraldAbilitySupport} from '../dist/emerald-source-ability.js';
import {previewDamageRules} from '../dist/effect-recipes.js';
const root=process.env.PB_HNS206_SOURCE;
const path='src/battle_util.c';
const recipe=(condition,value)=>({when:'damage_calculation',condition,effect:'damage_multiplier',target:'self',parameter:'incoming',value});
const rules=[recipe('contact',50),recipe('fire',200),recipe('ice',50),recipe('contact_electric',50),recipe('ground',150),recipe('non_contact_water',75)];
test('unknown and incomplete source fails closed',()=>{
 assert.equal(hnsFluffyCandidateSupport(new Map()),false);
 assert.throws(()=>compileHnsFluffyCandidate(new Map(),rules),/Unreviewed/);
});
test('actual pinned H&S source: different ABI, exact single-case edit, no mutation, fail closed on drift',{skip:!root},()=>{
 const paths=[path,'include/constants/pokemon.h','include/battle.h','include/battle_util.h','include/constants/abilities.h','include/config/battle.h'];
 const files=new Map(paths.map(p=>[p,new Uint8Array(fs.readFileSync(root+'/'+p))]));
 assert.equal(emeraldAbilitySupport(files,'pokeemerald'),null);
 assert.equal(hnsFluffyCandidateSupport(files),true);
 const out=compileHnsFluffyCandidate(files,rules),original=Buffer.from(files.get(path)).toString(),changed=Buffer.from(out.get(path)).toString();
 assert.deepEqual(paths.filter(p=>out.get(p)!==files.get(p)),[path]);
 assert.equal(original,fs.readFileSync(root+'/'+path,'utf8'));
 const start=original.indexOf('    case ABILITY_FLUFFY:\n',original.indexOf('static inline uq4_12_t GetDefenderAbilitiesModifier'));
 const finish=original.indexOf('    case ABILITY_PUNK_ROCK:',start);
 assert.equal(changed.slice(0,start),original.slice(0,start));
 assert.equal(changed.slice(changed.indexOf('    case ABILITY_PUNK_ROCK:',start)),original.slice(finish));
 assert.match(changed,/IsMoveMakingContact\(ctx->battlerAtk, ctx->battlerDef, ctx->abilityAtk, ctx->holdEffectAtk, ctx->move\)/);
 for(const [type,noncontact,contact] of [['fire',8192,4096],['water',3072,2048],['ice',2048,1024],['electric',4096,1024],['ground',6144,3072]]){
  assert.equal(previewDamageRules(rules,{type,contact:false})*4096,noncontact);
  assert.equal(previewDamageRules(rules,{type,contact:true})*4096,contact);
  assert.match(changed,new RegExp(`ctx->moveType == TYPE_${type.toUpperCase()}\\)\\n            modifier = contact \\? ${contact} : ${noncontact};`));
 }
 assert.equal(hnsFluffyCandidateSupport(out),false);
 for(const p of paths){const drift=new Map(files),b=files.get(p).slice();b[b.length-1]^=1;drift.set(p,b);assert.equal(hnsFluffyCandidateSupport(drift),false,p);assert.throws(()=>compileHnsFluffyCandidate(drift,rules),/Unreviewed/);}
 assert.throws(()=>compileHnsFluffyCandidate(files,[recipe('fire',0)]),/Immunity/);
});
