import assert from 'node:assert/strict';
import test from 'node:test';
import {CUSTOM_MOVE_TEMPLATE,applyCustomSourceMove,validateCustomSourceMove} from '../dist/emerald-source-custom-move.js';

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
