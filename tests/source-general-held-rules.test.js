import test from 'node:test';import assert from 'node:assert/strict';
import {validateHeldRules,heldRuleOptions,heldRuleSourceSupported,applyGeneralHeldRules} from '../dist/source-held-rules.js';
import {makeSourceSettings,validateSourceSettings} from '../dist/gba-source-project.js';
const r={id:'first',selector:{kind:'species',ref:'SPECIES_BIDOOF'},item:'ITEM_LEAF_STONE',effects:[{kind:'species',ref:'SPECIES_LEAFEON'},{kind:'type',slot:'both',type:'TYPE_GRASS'}]};
test('ordered general held rules retain specific form, lineage, any selectors and stable draft references',()=>{
 const rows=[r,{id:'line',selector:{kind:'line',ref:'portable:gondara:example'},item:'ITEM_DRACO_PLATE',effects:[{kind:'type',slot:'primary',type:'TYPE_DRAGON'}]},{id:'all',selector:{kind:'all'},item:'item:custom1',effects:[{kind:'type',slot:'secondary',type:'TYPE_FAIRY'}]}];
 const settings={...makeSourceSettings('pokeemerald','source-'+'a'.repeat(64),'Draft'),heldRules:rows};assert.doesNotThrow(()=>validateSourceSettings(settings));assert.deepEqual(JSON.parse(JSON.stringify(settings)).heldRules,rows);
 for(const bad of [{...r,selector:{kind:'all',ref:'SPECIES_BIDOOF'}},{...r,item:'ITEM_LEAF_STONE};bad'},{...r,effects:[{kind:'type',slot:'both',type:'TYPE_MYSTERY'}]},{...r,effects:[{kind:'species',ref:'SPECIES_NONE'}]},{...r,effects:[{kind:'species',ref:'SPECIES_LEAFEON'},{kind:'species',ref:'SPECIES_BIBAREL'}]}])assert.throws(()=>validateHeldRules({heldRules:[bad]}));
 assert.throws(()=>validateHeldRules({heldRules:[r,r]}),/duplicate/);
 assert.throws(()=>applyGeneralHeldRules(new Map(),new Map(),settings,{},null),/exact reviewed/);
});
test('project stable references are available without silently assigning source IDs',()=>{
 const opt=heldRuleOptions(new Map(),{spriteStudio:{groups:[{name:'My mon',portableSpecies:{key:'gondara:example'}}]},authoring:{items:[{id:'custom1',name:'My item'}]}});
 assert.ok(opt.species.some(([k])=>k==='portable:gondara:example'));assert.ok(opt.items.some(([k])=>k==='item:custom1'));assert.ok(opt.items.some(([k])=>k==='ITEM_PB_SNAG'));
 assert.equal(heldRuleSourceSupported(new Map(),'pokeemerald'),false);
});
