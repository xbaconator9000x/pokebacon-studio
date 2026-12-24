import test from 'node:test';
import assert from 'node:assert/strict';
import {describeHeldRule,heldRuleDraftReason} from '../dist/source-held-rules-ui.js';
const options={species:[['SPECIES_BIDOOF','Bidoof'],['portable:olliwat-snag','Olliwat (Snag)']],items:[['ITEM_LEAF_STONE','Leaf Stone'],['item:sample','Project item']],types:[['TYPE_GRASS','Grass']]};
test('review describes exact species/form, item, and ordered effects',()=>{
 const r={selector:{kind:'species',ref:'SPECIES_BIDOOF'},item:'ITEM_LEAF_STONE',effects:[{kind:'type',slot:'primary',type:'TYPE_GRASS'},{kind:'species',ref:'portable:olliwat-snag'}]};
 assert.deepEqual(describeHeldRule(r,options),{condition:'If Bidoof holds Leaf Stone',effects:['Set primary type to Grass','Change to Olliwat (Snag)']});
 assert.equal(heldRuleDraftReason(r),'');
});
test('item references are resolved at source review; line/all species replacement is explicitly draft-only',()=>{
 const type={kind:'type',slot:'both',type:'TYPE_GRASS'},replacement={kind:'species',ref:'SPECIES_BIDOOF'};
 assert.equal(heldRuleDraftReason({selector:{kind:'species'},item:'item:sample',effects:[type]}),'');
 for(const kind of ['line','all'])assert.match(heldRuleDraftReason({selector:{kind},item:'ITEM_LEAF_STONE',effects:[replacement]}),/draft-only/);
 for(const kind of ['line','all'])assert.equal(heldRuleDraftReason({selector:{kind},item:'ITEM_LEAF_STONE',effects:[type]}),'');
 assert.deepEqual(describeHeldRule({selector:{kind:'all'},item:'ITEM_LEAF_STONE',effects:[type]},options),{condition:'If any Pokémon holds Leaf Stone',effects:['Set both types to Grass']});
});
