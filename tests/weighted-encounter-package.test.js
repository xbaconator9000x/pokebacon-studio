import test from 'node:test';
import assert from 'node:assert/strict';
import {exportWeightedEncounterPackage,parseWeightedEncounterPackage,exportEncounterTable,parseEncounterTable} from '../dist/team-import.js';
import {NATIVE_WEIGHT_DEFAULTS} from '../dist/native-encounter-weights.js';
const rom={kind:'rom',id:'a'.repeat(64)},source={kind:'source',id:'b'.repeat(40)},romSpecies=[{id:19,name:'RATTATA'},{id:56,name:'MANKEY'}],sourceSpecies=[{id:'SPECIES_WURMPLE',name:'Wurmple'},{id:'SPECIES_PIKACHU',name:'Pikachu'}];
const packageFor=(binding,species,method,weights=NATIVE_WEIGHT_DEFAULTS[method],rate=20)=>exportWeightedEncounterPackage({binding,origin:{map:'Route 1',variant:'morning'},method,rate,slots:weights.map((_,i)=>({species:species[i%2].id,minLevel:2,maxLevel:5})),weights},species);
const context=(binding,species,method,extra={})=>({binding,species,method,weightSupport:true,...extra});
test('weighted package is explicit opt-in; destination identity is informational and legacy text has no percentages',()=>{
 const w=[0,60,40,0,0,0,0,0,0,0,0,0],p=packageFor(rom,romSpecies,'land',w);
 const without=parseWeightedEncounterPackage(p,context(rom,romSpecies,'land'));assert.equal(without.weights,undefined);assert.equal(without.origin.variant,'morning');
 const withWeights=parseWeightedEncounterPackage(p,context(rom,romSpecies,'land',{includeWeights:true}));assert.deepEqual(withWeights.weights,w);assert.equal(withWeights.slots[1].species,56);
 const legacy=exportEncounterTable(withWeights,{species:romSpecies});assert.match(legacy,/Rate: 20/);assert.deepEqual(parseEncounterTable(legacy,{count:12},{species:romSpecies}),{rate:20,slots:withWeights.slots});
});
test('source package accepts reviewed symbols and native 255 rate, but never translates numeric IDs across profiles',()=>{
 const p=packageFor(source,sourceSpecies,'water',[0,0,10,20,70],255);assert.equal(parseWeightedEncounterPackage(p,context(source,sourceSpecies,'water',{includeWeights:true})).rate,255);
 assert.throws(()=>parseWeightedEncounterPackage(p,context(rom,romSpecies,'water')),/different ROM or reviewed source/);
 assert.throws(()=>packageFor(rom,romSpecies,'water',undefined,255),/rate/);
 assert.throws(()=>parseWeightedEncounterPackage(p,context(source,[{...sourceSpecies[0],name:'Not Wurmple'},sourceSpecies[1]],'water')),/missing or incompatible/);
 assert.throws(()=>parseWeightedEncounterPackage(p,context(source,[...sourceSpecies,sourceSpecies[0]],'water')),/missing or incompatible/);
});
test('reject malformed and incompatible method, species, file, rod totals and unsupported weight destination before changing fields',()=>{
 const p=packageFor(rom,romSpecies,'fishing',[0,100,10,0,90,0,20,30,50,0]);const c=context(rom,romSpecies,'fishing',{includeWeights:true});
 assert.deepEqual(parseWeightedEncounterPackage(p,c).weights,[0,100,10,0,90,0,20,30,50,0]);
 assert.throws(()=>parseWeightedEncounterPackage(p,{...c,weightSupport:false}),/does not support/);
 assert.equal(parseWeightedEncounterPackage(p,{...c,weightSupport:false,includeWeights:false}).slots.length,10);
 const corrupt=fn=>{const j=JSON.parse(p);fn(j);return JSON.stringify(j);};
 for(const [fn,msg]of [[j=>j.weights[1]=99,/100%/],[j=>j.method='water',/matching encounter method/],[j=>j.slots[0].id=99,/missing or incompatible/],[j=>j.slots[0].name='MANKEY',/missing or incompatible/],[j=>j.slots[0].maxLevel=1,/level/],[j=>j.binding.id='c'.repeat(64),/different ROM/],[j=>j.format='v2',/Unsupported/],[j=>j.slots.pop(),/slot count/],[j=>j.extra=true,/Unsupported/]])assert.throws(()=>parseWeightedEncounterPackage(corrupt(fn),c),msg);
 assert.throws(()=>parseWeightedEncounterPackage('x'.repeat(65537),c),/64 KB/);assert.throws(()=>parseWeightedEncounterPackage('{',c),/invalid JSON/);
});
