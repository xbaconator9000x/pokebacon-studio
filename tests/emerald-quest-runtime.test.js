import test from 'node:test';import assert from 'node:assert/strict';
import {installQuest,questLogGuardSource,verifiedQuestSource,STOCK_EMERALD_QUEST_SHA,QUEST_SOURCE_SHA} from '../dist/quest-runtime.js';
test('stock Emerald exact native quest adapter uses checked save/special-variable literals and never calls FR-only Quest Log',()=>{
 let code;const q=installQuest({allocate(b){code=b;return 0x1000000;}},STOCK_EMERALD_QUEST_SHA,0x12345678);const v=new DataView(code.buffer);
 assert.equal(code.length,200);assert.equal(q.saveBlock,1);assert.equal(q.savePointer,0x03005d8c);assert.equal(q.saveOffset,0x3598);assert.equal(q.saveLength,144);
 for(const [o,n] of [[0xa0,0x03005d8c],[0xa4,0x020375da],[0xa8,0x020375d8],[0xac,0x020375f0],[0xb4,0x3598],[0xbc,0x359c],[0xc0,0x12345678],[0xc4,0x3628]])assert.equal(v.getUint32(o,true),n);
 assert.equal(verifiedQuestSource(STOCK_EMERALD_QUEST_SHA),true);assert.equal(verifiedQuestSource(STOCK_EMERALD_QUEST_SHA.replace(/^a/,'b')),false);
 assert.deepEqual(questLogGuardSource('@end',q),[]);assert.match(questLogGuardSource('@end',{sourceSHA:QUEST_SOURCE_SHA})[0],/special 0x187/);
});

test('Emerald persistent state never implies FRLG screen shake support',async()=>{const {effectSource}=await import('../dist/scene-effects.js');const s={type:'shake',x:1,y:1,count:2,interval:1};assert.throws(()=>effectSource(s,{sourceHash:STOCK_EMERALD_QUEST_SHA}),/verified native special-function adapter/);assert.throws(()=>effectSource(s,{sourceHash:STOCK_EMERALD_QUEST_SHA,engine:'rse'}),/verified special-function adapter/);assert.throws(()=>effectSource(s,{sourceHash:STOCK_EMERALD_QUEST_SHA,engine:'frlg'}),/verified native special-function adapter/);assert.throws(()=>effectSource(s,{sourceHash:'a'.repeat(64),engine:'frlg'}),/verified native special-function adapter/);assert.throws(()=>effectSource(s,{engine:'frlg'}),/verified native special-function adapter/);assert.ok(effectSource(s,{sourceHash:QUEST_SOURCE_SHA,engine:'frlg'}).commands.includes('special 0x136'));});
