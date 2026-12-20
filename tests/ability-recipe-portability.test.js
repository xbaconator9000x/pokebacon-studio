import test from 'node:test';
import assert from 'node:assert/strict';
import {encodeAbilityRecipePack,decodeAbilityRecipePack,assertAbilityBindingSource,MAX_ABILITY_RECIPE_BYTES} from '../dist/ability-studio-model.js';
import {nativeAbilityProfile} from '../dist/ability-native.js';
const design={id:'source-specific-id',name:'Cloud Guard',description:'A design.',rules:[{when:'damage_calculation',condition:'contact',target:'self',effect:'damage_multiplier',value:50,parameter:'incoming'}],native:{enabled:true,id:390,species:95,slot:0,originalAbility:1,sourceHash:'a'.repeat(64)}};

test('portable ability JSON keeps authored values and does not carry original IDs, ROM hashes or bindings',()=>{
 const pack=encodeAbilityRecipePack([design]);
 assert.equal(pack.includes('source-specific-id'),false);
 assert.equal(pack.includes(design.native.sourceHash),false);
 assert.deepEqual(decodeAbilityRecipePack(pack),[{name:design.name,description:design.description,rules:design.rules}]);
 const injected=JSON.parse(pack);injected.abilities[0].native=design.native;injected.abilities[0].id=design.id;
 const [imported]=decodeAbilityRecipePack(JSON.stringify(injected));
 assert.equal(imported.native,undefined);assert.equal(imported.id,undefined);
 imported.rules[0].value=25;assert.equal(design.rules[0].value,50);
});

test('import is fail-closed for wrong schemas, invalid rule values, too many designs, or oversized data',()=>{
 assert.throws(()=>decodeAbilityRecipePack('wat'),/not a valid/);
 assert.throws(()=>decodeAbilityRecipePack('{}'),/not a supported/);
 assert.throws(()=>decodeAbilityRecipePack(' '.repeat(MAX_ABILITY_RECIPE_BYTES+1)),/2 MiB/);
 const pack=JSON.parse(encodeAbilityRecipePack([design]));
 pack.abilities[0].rules[0].effect='not_a_rule';
 assert.throws(()=>decodeAbilityRecipePack(JSON.stringify(pack)),/Invalid ability rule/);
 assert.throws(()=>encodeAbilityRecipePack(Array(129).fill(design)),/1–128/);
});

test('foreign native binding cannot be redirected even to another guarded ROM',()=>{
 assert.throws(()=>assertAbilityBindingSource(design.native,{},'b'.repeat(64)),/another source ROM/);
 assert.throws(()=>assertAbilityBindingSource(design.native,null,design.native.sourceHash),/matching verified ROM/);
 assert.doesNotThrow(()=>assertAbilityBindingSource(design.native,{},design.native.sourceHash));
 assert.doesNotThrow(()=>assertAbilityBindingSource({enabled:false},null,null));
});

test('engine and title claims alone never unlock the native ability installer',()=>{
 for(const reader of [{engine:'frlg',title:'FireRed'},{engine:'frlg',title:'LeafGreen'},{engine:'emerald',title:'Emerald'},{engine:'emerald',title:'Heart & Soul'},{engine:'frlg',title:'Shattered'}]){
  assert.equal(nativeAbilityProfile({...reader,valid:()=>false}),null);
 }
});
