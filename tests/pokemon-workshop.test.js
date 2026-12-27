import test from 'node:test';import assert from 'node:assert/strict';
import {workshopProgress,ensureWorkshopRole,confirmWorkshopShiny} from '../dist/pokemon-workshop.js';
import {applySpeciesPack,exportSpeciesPack,updatePortableSpecies,speciesPackJSON,parseSpeciesPack} from '../dist/species-pack.js';
const create=()=>{const p={assets:[],maps:[]};applySpeciesPack(p,{format:'pokebacon-species-pack',version:1,species:[{key:'test:pup',name:'Pup',kind:'new',art:{}}]});return p;};
test('guided sprite pages preserve artwork and group identity; empty pages never report ready',()=>{
 const p=create(),g=p.spriteStudio.groups[0],id=g.id;assert.equal(workshopProgress(p,id).done,0);
 ensureWorkshopRole(p,id,'follower');assert.equal(g.views.follower.frames.length,6);assert.equal(workshopProgress(p,id).art.find(a=>a.role==='follower').required,true);
 assert.throws(()=>confirmWorkshopShiny(p,id,'front',true),/Paint this sprite/);g.views.front.frames[0][3]=1;
 confirmWorkshopShiny(p,id,'front',true);assert.equal(workshopProgress(p,id).art.find(a=>a.role==='front').complete,true);
 const original=structuredClone(g.views);ensureWorkshopRole(p,id,'front');assert.deepEqual(g.views,original);assert.equal(g.id,id);
 confirmWorkshopShiny(p,id,'front',false);assert.equal(workshopProgress(p,id).art.find(a=>a.role==='front').complete,false);
});
test('guided drops and alternative criteria persist and unsupported native intent stays visible',()=>{
 const p=create(),g=p.spriteStudio.groups[0],m={...g.portableSpecies,kind:'alternate',parent:'test:base',formCriteria:{method:'custom',condition:'at dusk'},drops:[{item:'Fire Dust',chance:25,quantity:2,on:'capture'}],heldItems:[]};
 updatePortableSpecies(p,g.id,m);const q=workshopProgress(p,g.id);assert.ok(q.blockers.some(x=>x.includes('Custom item drops')));assert.ok(q.blockers.some(x=>x.includes('Custom form criteria')));assert.ok(q.issues.evolution.includes('unresolved test:base'));
 const round=parseSpeciesPack(speciesPackJSON(exportSpeciesPack([g]))).species[0];assert.deepEqual(round.formCriteria,m.formCriteria);assert.deepEqual(round.drops,m.drops);
 const unchanged=JSON.stringify(g);assert.throws(()=>updatePortableSpecies(p,g.id,{...m,drops:[{item:'Dust',chance:101,quantity:1,on:'both'}]}),/Invalid item drop chance/);assert.equal(JSON.stringify(g),unchanged);
 assert.throws(()=>updatePortableSpecies(p,g.id,{...m,formCriteria:{method:'heldItem',item:'Oran Berry',condition:'dusk'}}),/exactly/);
});
