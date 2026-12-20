import assert from 'node:assert/strict';
import test from 'node:test';
import {CUSTOM_MOVE_TEMPLATE,CUSTOM_MOVE_DEFAULTS,customMoveProfile,compactCustomMoveProfile,applyCustomSourceMove,validateCustomSourceMove} from '../dist/emerald-source-custom-move.js';

test('source move template validates as plain data and is optional',()=>{
 assert.doesNotThrow(()=>validateCustomSourceMove({engine:'pokeemerald',customSourceMove:CUSTOM_MOVE_TEMPLATE}));
 const files=new Map();
 assert.equal(applyCustomSourceMove(files,files,{engine:'pokeemerald'}),files);
});

test('custom move data rejects malformed types, injected names and extra keys',()=>{
 for(const b of [{name:'Fake"\nhandler'},{name:'Contains  gaps'},{name:'Łatka'},{power:251},{power:2.5},{pp:0},{pp:'20'},{type:'__proto__'},{animation:'constructor'},{species:'Other'}]){
  assert.throws(()=>validateCustomSourceMove({engine:'pokeemerald',customSourceMove:{...CUSTOM_MOVE_TEMPLATE,...b}}));
 }
});

test('unsupported engines or unaudited source cannot export a move',()=>{
 const files=new Map();
 for(const engine of ['pokefirered','pokeemerald'])assert.throws(()=>applyCustomSourceMove(files,files,{engine,customSourceMove:CUSTOM_MOVE_TEMPLATE}));
 assert.equal(files.size,0);
});

test('legacy templates keep their default profile and preserve the compact saved shape',()=>{
 const full=customMoveProfile(CUSTOM_MOVE_TEMPLATE);
 for(const [key,value] of Object.entries(CUSTOM_MOVE_DEFAULTS))assert.equal(full[key],value);
 assert.deepEqual(compactCustomMoveProfile(full),CUSTOM_MOVE_TEMPLATE);
});
test('accuracy is bounded and either damage category can make or avoid contact',()=>{
 const validate=options=>validateCustomSourceMove({engine:'pokeemerald',customSourceMove:{...CUSTOM_MOVE_TEMPLATE,...options}});
 for(const accuracy of [1,100,75])for(const category of ['PHYSICAL','SPECIAL'])for(const contact of [true,false]){
  assert.doesNotThrow(()=>validate({accuracy,category,contact}));
 }
 for(const accuracy of [0,101,1.5,'75',NaN,undefined])assert.throws(()=>validate({accuracy}),/Accuracy/);
 for(const category of ['STATUS','__proto__','special',null])assert.throws(()=>validate({category}),/Physical or Special/);
 for(const contact of [0,1,'false',null,undefined])assert.throws(()=>validate({contact}),/makes contact/);
});

test('a custom move accepts only a reviewed learner and level 1–100',()=>{
 const validate=options=>validateCustomSourceMove({engine:'pokeemerald',customSourceMove:{...CUSTOM_MOVE_TEMPLATE,...options}});
 for(const learner of ['Bulbasaur','Charmander','Squirtle'])for(const level of [1,7,100])assert.doesNotThrow(()=>validate({learner,level}));
 for(const learner of ['Pikachu','__proto__',null])assert.throws(()=>validate({learner}),/supported starter/);
 for(const level of [0,101,2.5,'7',undefined])assert.throws(()=>validate({level}),/whole level/);
});

test('new move effect data keeps selected order and rejects unsupported rule rows',()=>{
 const first={condition:'raised',effect:'burn',chance:100};
 const second={condition:'hit',effect:'confuse',chance:30};
 const rules=[first,second];
 const wrap=rules=>({engine:'pokeemerald',customSourceMove:{...CUSTOM_MOVE_TEMPLATE,rules}});
 assert.doesNotThrow(()=>validateCustomSourceMove(wrap(rules)));
 assert.deepEqual(compactCustomMoveProfile(customMoveProfile(wrap(rules).customSourceMove)).rules,rules);
 for(const value of [null,[],[first,first,second,second],[{...first,chance:0}],[{...first,chance:101}],
   [{...first,chance:'30'}],[{...first,effect:'constructor'}],[{...first,condition:'always'}],[{...first,target:'user'}]]){
  assert.throws(()=>validateCustomSourceMove(wrap(value)),/native move effects|supported move conditions/);
 }
});
