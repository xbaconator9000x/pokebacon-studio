import test from 'node:test';
import assert from 'node:assert/strict';
import {nativeEncounterMapInfo,encounterMapMatches,STOCK_EMERALD_CAVE_NAMES_SHA as hash} from '../dist/encounter-avatars.js';
test('only exact reviewed Emerald cave keys receive descriptive area names; native keys and other profiles stay unchanged',()=>{
 const orig={key:'24.37',label:'Map 24.37'},resolved=nativeEncounterMapInfo(hash,orig);
 assert.deepEqual(resolved,{key:'24.37',name:'Cave of Origin · Entrance',area:'Cave of Origin',subarea:'Entrance',reviewed:true});
 assert.equal(orig.label,'Map 24.37');assert.equal(nativeEncounterMapInfo('other',orig).name,orig.label);
 assert.equal(nativeEncounterMapInfo(hash,{key:'24.83',label:'Map 24.83'}).reviewed,false);
 assert.equal(nativeEncounterMapInfo(hash,{key:'0.17',label:'ROUTE 102'}).name,'Route 102');
 assert.match(nativeEncounterMapInfo(hash,{key:'24.39',label:'Map 24.39'}).name,/Unused Ruby\/Sapphire room 1/);
});
test('map search accepts area, floor, spacing and original key without changing ownership',()=>{
 const row=nativeEncounterMapInfo(hash,{key:'24.81',label:'Map 24.81'});
 for(const q of ['Sky Pillar','skypillar','sky pillar 3f','3F','24.81','Map 24.81',''])assert.ok(encounterMapMatches(row,q),q);
 for(const q of ['Cave of Origin','4F','24.82','...'])assert.equal(encounterMapMatches(row,q),false,q);
 const altering=nativeEncounterMapInfo(hash,{key:'24.106',label:'Map 24.106'});assert.ok(encounterMapMatches(altering,'altering cave'));
});
