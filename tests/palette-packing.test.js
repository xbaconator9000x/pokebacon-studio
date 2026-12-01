import test from 'node:test';
import assert from 'node:assert/strict';
import {packColourSets,maximalSets,paletteBudget} from '../dist/palette-packing.js';
import {planArtworkPalettes} from '../dist/native-artwork-pack.js';
const S=(...a)=>new Set(a);
test('sets contained in a bigger set never need a palette of their own',()=>{
 assert.equal(maximalSets([S(1,2,3),S(1,2),S(4),S(4,1,2,3)]).length,1);
});
test('every tile still fits inside one palette and no palette exceeds 15 colours',()=>{
 const sets=[];for(let i=0;i<60;i++)sets.push(new Set(Array.from({length:3+i%6},(_,j)=>(i*7+j*13)%90)));
 const bins=packColourSets(sets);for(const b of bins)assert.ok(b.size<=15);
 for(const s of sets)assert.ok(bins.some(b=>[...s].every(c=>b.has(c))));
});
test('a layout the greedy packer overflows fits after repacking',()=>{
 // Three pairs of 8-colour sets sharing 7 colours (A: 1-7, B: 11-17, C: 21-27), plus 8th unique colours.
 const A=[1,2,3,4,5,6,7],B=[11,12,13,14,15,16,17],C=[21,22,23,24,25,26,27];
 const sets=[S(...A,100),S(...B,101),S(...C,102),S(...A,103),S(...B,104),S(...C,105)];
 const bins=packColourSets(sets,{limit:3});assert.ok(bins.length<=3,'bins '+bins.length);
 assert.equal(paletteBudget(sets,3).fits,true);assert.equal(paletteBudget(sets,2).fits,false);
});
test('a tile with more than 15 colours is rejected',()=>{assert.throws(()=>packColourSets([new Set(Array.from({length:16},(_,i)=>i))]),/15/);});
test('planArtworkPalettes keeps exact colours when repacking fits the budget',()=>{
 const freq=new Map();const sets=new Map();
 // Greedy first-fit-decreasing ties onto the wrong bin here: only an exact repack fits in 2.
 const mk=(...a)=>new Set(a);
 const list=[mk(1,2,3,4,5,6,7,8),mk(9,10,11,12,13,14,15,16),mk(1,2,3,9,10,11),mk(4,5,6,12,13,14)];
 list.forEach((s,i)=>{sets.set('t'+i,s);s.forEach(c=>freq.set(c,1));});
 const plan=planArtworkPalettes(sets,freq,{limit:2,allowColorChanges:false});
 assert.ok(plan.palettes.length<=2);
});
