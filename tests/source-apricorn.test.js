import test from 'node:test';
import assert from 'node:assert/strict';
import {validateApricornPlan,renderApricornRuntime,sourceApricornSupported,applySourceApricornPlan} from '../dist/source-apricorn.js';
const red={map:'PalletTown',x:2,y:3,colour:'RED'};
test('apricorn plan validates colours, daily limits, unique cells, and fixed storage capacity',()=>{
 assert.doesNotThrow(()=>validateApricornPlan({trees:[red],growth:{ALL:2,RED:0,BLACK:255}}));
 for(const q of [{trees:[red,red]},{trees:[{...red,colour:'CHERI'}]},{trees:[{...red,x:-1}]},{trees:[],growth:{ALL:256}},{trees:[],growth:{RED:1.5}},{trees:[{...red,code:'invalid'}]}])assert.throws(()=>validateApricornPlan(q));
 assert.throws(()=>validateApricornPlan({trees:Array.from({length:33},(_,i)=>({...red,x:i}))}));
});
test('unreviewed source cannot author a tree',()=>{
 assert.equal(sourceApricornSupported(new Map(),'pokeemerald'),false);
 assert.throws(()=>applySourceApricornPlan(new Map(),'pokeemerald',{trees:[red]}));
 assert.throws(()=>applySourceApricornPlan(new Map(),'pokefirered',{trees:[red]}));
});
test('native daily timers are bounded and harvest stores only successful bag additions',()=>{
 const c=renderApricornRuntime();
 assert.match(c,/id > 0 && id < APRICORN_TREE_COUNT && id <= 32/);
 assert.match(c,/\*days > daysSince \? \*days - daysSince : 0/);
 assert.match(c,/CheckBagHasSpace\(.*\) && AddBagItem\(.*\)/);
 assert.match(c,/pbApricornDays\[id - 1\] = sPBApricornTrees\[id\].days/);
 assert.match(c,/sizeof\(struct SaveBlock3\) <= 1624/);
});
