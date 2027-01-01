import test from 'node:test';
import assert from 'node:assert/strict';
import {serializeExtraTrainerRegistry,parseExtraTrainerRegistry,appendExtraTrainerIdentities,extraTrainerSymbol,extraTrainerId,extraTrainerEventSymbol,inspectExtraTrainerRegistry,registryPrefixes} from '../dist/source-trainer-registry.js';
const seed='f32a0bf115040f6c63e3b68d08ee873bbc768c1a33b423d5af7b0ec868b6a3c5';
const tokens=['94779e3d0966eeab16931bd14dc2021cba844707180e46cad4237c4fa09e9325','dd01142d7bbdb612384f9ab0c42cea2a1b1972bf598a54f827ec22439ee868a2'];
const base=parseExtraTrainerRegistry(serializeExtraTrainerRegistry(seed,tokens));
test('native registry source canonical and independently hashed',()=>{
 assert.equal(base.count,2);
 assert.equal(base.prefixes[0].slice(0,16),'8025191f6904c765');
 assert.equal(base.prefixes[1].slice(0,16),'737d4cea4c9d0456');
 assert.equal(base.prefixes[2].slice(0,16),'624e754de0e632d7');
 assert.equal(extraTrainerId('TRAINER_PB_EXTRA_1502'),1502);
 assert.equal(extraTrainerSymbol(1563),'TRAINER_PB_EXTRA_1563');
 assert.equal(extraTrainerSymbol(1564),null);assert.equal(extraTrainerId('TRAINER_PB_EXTRA_1489'),null);
 assert.equal(extraTrainerEventSymbol('PBExtra1502'),'TRAINER_PB_EXTRA_1502');
 assert.equal(extraTrainerEventSymbol('PBTrainer859'),null);
});
test('append is deterministic, retains prefix and does not recycle identity',()=>{
 const plans=[{id:1502,entry:{name:'AUTHOR',x:10,y:4,party:[{species:'SAMPLE',level:5}]}}];
 const a=parseExtraTrainerRegistry(appendExtraTrainerIdentities(base,plans));
 assert.deepEqual(a.tokens.slice(0,2),base.tokens);
 assert.deepEqual(a.prefixes.slice(0,3),base.prefixes);
 assert.equal(a.count,3);assert.equal(appendExtraTrainerIdentities(base,plans),serializeExtraTrainerRegistry(a.seed,a.tokens));
 const b=parseExtraTrainerRegistry(appendExtraTrainerIdentities(base,[{id:1502,entry:{name:'DIFFERENT',x:10,y:4,party:[{species:'SAMPLE',level:5}]}}]));
 assert.notEqual(a.prefixes.at(-1),b.prefixes.at(-1));
 assert.throws(()=>appendExtraTrainerIdentities(a,plans),/append in order/);
 assert.throws(()=>appendExtraTrainerIdentities(base,[{id:1503,entry:{}}]),/append in order/);
});
test('rejects malformed count, seed, fixed roots, gaps, changed native prefix and duplicates',()=>{
 const s=serializeExtraTrainerRegistry(seed,tokens);
 assert.throws(()=>parseExtraTrainerRegistry(s.replace('COUNT 2','COUNT 3')),/fingerprint/);
 assert.throws(()=>parseExtraTrainerRegistry(s.replace(seed,'0'.repeat(64))),/lineage/);
 assert.throws(()=>parseExtraTrainerRegistry(s.replace(tokens[0],'0'.repeat(64))),/lineage/);
 assert.throws(()=>parseExtraTrainerRegistry(s.replace('ENTRY 1501','ENTRY 1502')),/Nonmonotonic/);
 assert.throws(()=>parseExtraTrainerRegistry(s.replace('0x624e754du','0x12345678u')),/fingerprint/);
 assert.throws(()=>registryPrefixes(seed,[tokens[0],tokens[0]]),/Malformed/);
 assert.equal(inspectExtraTrainerRegistry(new Map(),'pokeemerald'),null);
 assert.equal(inspectExtraTrainerRegistry(new Map(),'pokefirered'),null);
});
test('append bounded to exactly 64 records and refuse 65th',()=>{
 let r=base;
 for(let id=1502;id<1564;id++)r=parseExtraTrainerRegistry(appendExtraTrainerIdentities(r,[{id,entry:{name:'Practice '+id}}]));
 assert.equal(r.count,64);assert.equal(r.prefixes.length,65);
 assert.throws(()=>appendExtraTrainerIdentities(r,[{id:1564,entry:{}}]),/append in order/);
});
