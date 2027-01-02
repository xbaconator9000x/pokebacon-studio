import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluateEncounterWindow,validateEncounterWindow,emptyEncounterWindow} from '../dist/encounter-window.js';
const progression={conditions:[{id:'fuji',kind:'nativeFlag',ref:'FLAG_FUJI',expected:true},{id:'silph',kind:'nativeFlag',ref:'FLAG_SILPH',expected:true},{id:'gift',kind:'nativeFlag',ref:'FLAG_GIFT',expected:true},{id:'hof',kind:'nativeFlag',ref:'FLAG_HOF',expected:true}]};
const before={};const values=(fuji,silph,gift,hof)=>({'nativeFlag:FLAG_FUJI':fuji,'nativeFlag:FLAG_SILPH':silph,'nativeFlag:FLAG_GIFT':gift,'nativeFlag:FLAG_HOF':hof});
const mansion={version:1,opens:[],closes:['fuji','gift']},route={version:1,opens:['fuji'],closes:['silph']},lab={version:1,opens:['silph'],closes:['hof']};
test('independent windows support a missed early fight and fixed expiry',()=>{
 const cases=[
  [values(false,false,false,false),['available','locked','locked']],
  [values(false,false,true,false),['expired','locked','locked']],
  [values(true,false,false,false),['expired','available','locked']],
  [values(true,true,false,false),['expired','expired','available']],
  [values(true,true,true,true),['expired','expired','expired']],
 ];
 for(const [v,expected] of cases)assert.deepEqual([mansion,route,lab].map(w=>evaluateEncounterWindow(w,progression,v,false)),expected);
 assert.equal(evaluateEncounterWindow(mansion,progression,values(true,false,true,false),true),'completed');
});
test('all opening conditions must be met and any closing condition expires; unknown cannot activate',()=>{
 const w={version:1,opens:['fuji','silph'],closes:['hof','gift']};
 assert.equal(evaluateEncounterWindow(w,progression,values(true,false,false,false),false),'locked');
 assert.equal(evaluateEncounterWindow(w,progression,values(true,true,false,false),false),'available');
 assert.equal(evaluateEncounterWindow(w,progression,values(true,true,true,false),false),'expired');
 assert.equal(evaluateEncounterWindow(w,progression,values(true,true,false,undefined),false),'unknown');
 assert.equal(evaluateEncounterWindow(w,progression,before,false),'unknown');
 assert.equal(evaluateEncounterWindow(emptyEncounterWindow(),progression,{},undefined),'unknown');
 assert.equal(evaluateEncounterWindow(emptyEncounterWindow(),progression,{},false),'available');
});
test('stale or conflicting references cannot be accepted',()=>{
 assert.throws(()=>validateEncounterWindow({version:1,opens:['fuji'],closes:['fuji']},progression),/cannot be the same/);
 assert.throws(()=>validateEncounterWindow({version:1,opens:['removed'],closes:[]},progression),/named progression/);
 assert.throws(()=>validateEncounterWindow({version:1,opens:['fuji','fuji'],closes:[]},progression),/named progression/);
});
