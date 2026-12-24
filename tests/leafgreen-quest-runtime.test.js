import test from 'node:test';import assert from 'node:assert/strict';
import {installQuest,questLogGuardSource,verifiedQuestSource,verifiedFRLGQuestSource,STOCK_LEAF_GREEN_QUEST_SHA,QUEST_SOURCE_SHA} from '../dist/quest-runtime.js';
import {verifiedFRLGSource} from '../dist/verified-frlg.js';
import {effectSource} from '../dist/scene-effects.js';
test('exact stock LeafGreen rev1 uses same reviewed native FR quest record and Quest Log guard, but no other FR capabilities',()=>{
 let lg,fr;const t=0xcafebeef;
 const q=installQuest({allocate(b){lg=b;return 0x1000000;}},STOCK_LEAF_GREEN_QUEST_SHA,t);
 installQuest({allocate(b){fr=b;return 0x1000000;}},QUEST_SOURCE_SHA,t);
 assert.deepEqual(lg,fr);assert.equal(q.saveBlock,1);assert.equal(q.savePointer,0x03005008);assert.equal(q.saveOffset,0x348c);assert.equal(q.saveLength,144);
 const v=new DataView(lg.buffer);for(const [o,n] of [[0xa0,0x03005008],[0xa4,0x020370ba],[0xa8,0x020370b8],[0xac,0x020370d0],[0xb4,0x348c],[0xbc,0x3490],[0xc0,t],[0xc4,0x351c]])assert.equal(v.getUint32(o,true),n);
 assert.equal(verifiedQuestSource(STOCK_LEAF_GREEN_QUEST_SHA),true);assert.equal(verifiedFRLGQuestSource(STOCK_LEAF_GREEN_QUEST_SHA),true);
 assert.equal(verifiedFRLGSource(STOCK_LEAF_GREEN_QUEST_SHA),false);
 assert.equal(verifiedQuestSource('0'+STOCK_LEAF_GREEN_QUEST_SHA.slice(1)),false);
 assert.throws(()=>installQuest({allocate(){return 0x1000000;}},'0'+STOCK_LEAF_GREEN_QUEST_SHA.slice(1),t),/compatible project-save adapter/);
 assert.match(questLogGuardSource('@end',q)[0],/special 0x187/);
 assert.throws(()=>effectSource({type:'shake',x:1,y:1,count:2,interval:1},{sourceHash:STOCK_LEAF_GREEN_QUEST_SHA,engine:'frlg'}),/verified native special-function adapter/);
});
