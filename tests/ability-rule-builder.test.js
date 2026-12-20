import { ABILITY_PROFILE as P } from '../dist/ability-runtime-profile.js';
import { SHATTERED_NATIVE_PROFILE as S } from '../dist/shattered-adapter-data.js';
import { nativeAbilityProfile, installNativeAbilities } from '../dist/ability-native.js';
import { previewDamageRules } from '../dist/effect-recipes.js';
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

test('compound elemental contact rules export and reimport on an exact-guard synthetic profile',()=>{
 const combos=['non_contact_fire','contact_fire','non_contact_water','contact_water'];
 const a=recipe(combos.map((condition,i)=>damage(condition,[75,50,200,25][i])));
 const b=new Uint8Array(0x2000000);
 const view=new DataView(b.buffer),base=0x8000000;
 const read=bytes=>{const v=new DataView(bytes.buffer);return {engine:'frlg',bytes,valid:(n,l=1)=>n>=0&&n+l<=bytes.length,u8:n=>bytes[n],u16:n=>v.getUint16(n,true),u32:n=>v.getUint32(n,true),ptr:n=>v.getUint32(n,true)-base};};
 for(const g of [...S.guards,...P.guards])b.set(Uint8Array.from(g.bytes.match(/../g),x=>parseInt(x,16)),g.at);
 for(const n of P.flagRefs)view.setUint32(n,base+P.flags,true);
 view.setUint16(P.speciesAbilities+a.native.species*6,a.native.originalAbility,true);
 assert.ok(nativeAbilityProfile(read(b)));
 const bytes=b.slice(),v=new DataView(bytes.buffer);
 let next=0x1e00000;
 const output={bytes,allocate(data){const at=next;next=(next+data.length+3)&~3;bytes.set(data,at);return at;},write(at,data){bytes.set(data,at);},int(at,value,width=4){if(width===2)v.setUint16(at,value,true);else v.setUint32(at,value,true);}};
 const result=installNativeAbilities({abilityStudio:{abilities:[a]}},read(b),a.native.sourceHash,output);
 const rulesAt=read(bytes).ptr(result.entries+12);
 const coeff=(id,contact)=>v.getUint32(rulesAt+(id*2+Number(contact))*4,true)/65536;
 for(const [type,id,want] of [['normal',0,[1,1]],['fire',10,[.75,.5]],['water',11,[2,.25]]]){
  for(const contact of [false,true]){
   assert.equal(coeff(id,contact),want[Number(contact)]);
   assert.equal(previewDamageRules(a.rules,{type,contact}),want[Number(contact)]);
  }
 }
 assert.deepEqual(nativeAbilityProfile(read(bytes))?.existing[0].spec,a);
 bytes[rulesAt+21*4]^=1;
 assert.equal(nativeAbilityProfile(read(bytes)),null,'mutated generated coefficient must be refused on reimport');
});
