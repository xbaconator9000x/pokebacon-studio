import { applyAbilityRuleTemplate } from '../dist/ability-maker.js';
import { ABILITY_TEMPLATES } from '../dist/effect-recipes.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { nativeAbilityRuleIssues, validateNativeAbility, abilityMultipliers } from '../dist/ability-native.js';
import { validateAbilityStudio } from '../dist/ability-studio-model.js';

const damage=(condition,value)=>({when:'damage_calculation',condition,target:'self',effect:'damage_multiplier',value,parameter:'incoming'});
const weather={when:'switch_in',condition:'always',target:'field',effect:'weather',value:5,parameter:'rain'};
const intimidate={when:'switch_in',condition:'always',target:'enemy',effect:'stat_stage',value:-1,parameter:'Attack'};
const heal={when:'turn_end',condition:'weather',target:'self',effect:'heal_percent',value:6.25,parameter:'rain'};
const recipe=rules=>({id:'example',name:'Example',rules,native:{enabled:true,id:390,species:95,slot:0,originalAbility:4,sourceHash:'0'.repeat(64)}});

test('multiple incoming rules and separate event triggers preserve their native meaning',()=>{
 const rules=[damage('contact',50),damage('fire',200),weather,heal];
 assert.deepEqual(nativeAbilityRuleIssues(rules),['','','','']);
 const a=recipe(rules);
 validateNativeAbility(a);
 const m=abilityMultipliers(a);
 assert.deepEqual([m[0],m[1],m[20],m[21],m[22],m[23]],[65536,32768,131072,65536,65536,32768]);
 assert.deepEqual(validateAbilityStudio(JSON.parse(JSON.stringify({abilityStudio:{version:1,abilities:[a]}}))).abilities[0],a);
});

test('an extra native event is reported by row but still survives as saved design',()=>{
 const a=recipe([weather,intimidate,heal]);
 assert.deepEqual(nativeAbilityRuleIssues(a.rules),['','Only one native action is allowed for this trigger.','']);
 assert.throws(()=>validateNativeAbility(a),/Rule 2: Only one native action/);
 a.native.enabled=false;
 assert.deepEqual(validateAbilityStudio(JSON.parse(JSON.stringify({abilityStudio:{version:1,abilities:[a]}}))).abilities[0].rules,a.rules);
});

test('unsupported rows and excessive stacked coefficients are both rejected before native save',()=>{
 const a=recipe([damage('always',401)]);
 assert.throws(()=>validateNativeAbility(a),/Rule 1: No verified native hook/);
 assert.throws(()=>validateNativeAbility(recipe(Array.from({length:3},()=>damage('always',400)))),/zero through ×32/);
});

test('template selection supports detached rule append/replace and a hard 32-rule cap',()=>{
 const previous=[damage('always',73)];
 const template=ABILITY_TEMPLATES.rain_cycle.rules;
 const appended=applyAbilityRuleTemplate(previous,template,'append');
 const replaced=applyAbilityRuleTemplate(previous,template,'replace');
 assert.equal(appended.length,3);
 assert.deepEqual(replaced,template);
 assert.deepEqual(nativeAbilityRuleIssues(appended),['','','']);
 appended[0].value=15;replaced[0].parameter='hail';
 assert.equal(previous[0].value,73);
 assert.equal(template[0].parameter,'rain');
 assert.throws(()=>applyAbilityRuleTemplate(Array(31).fill(previous[0]),template,'append'),/32 rules/);
});

test('added templates map to existing guarded event aliases',()=>{
 for(const key of ['drizzle','snow_warning','speed_boost','rain_cycle']){
  const { rules }=ABILITY_TEMPLATES[key];
  assert.ok(nativeAbilityRuleIssues(rules).every(issue=>!issue));
  assert.doesNotThrow(()=>validateNativeAbility(recipe(rules)));
 }
});
