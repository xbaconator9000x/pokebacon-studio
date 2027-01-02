import test from 'node:test';
import assert from 'node:assert/strict';
import {eventPlacementPending,clearEventPlacement,mapEventTapTarget} from '../dist/event-placement-priority.js';
test('ordinary native event taps inspect unless the user selected an active placement recipe',()=>{
 assert.equal(mapEventTapTarget('event',true,{}),'native');
 assert.equal(mapEventTapTarget('nativeCanvasEvent',true,{nextCompiledTrainer:true}),'native');
 assert.equal(mapEventTapTarget('eventTarget',true,{}),'event');
 assert.equal(mapEventTapTarget('event',false,{}),'event');
 assert.equal(mapEventTapTarget('paint',true,{}),null);
 const recipes=[{nextCompiledTrainer:true},{portablePickup:'visible'},{nativePickup:'hidden'},{nativeCreatureService:'gift'},{nativeCreatureService:'tradeback'},{nextDraft:{title:'Dialogue'}},{nextHM:'strength'},{nextBlankEvent:true},{pending:{index:0}}];
 for(const s of recipes){assert(eventPlacementPending(s));assert.equal(mapEventTapTarget('event',true,s),'event');clearEventPlacement(s);assert(!eventPlacementPending(s));assert.equal(mapEventTapTarget('event',true,s),'native');}
});
test('leaving the event tool clears only placement intent, not an editing or appearance draft',()=>{
 const s={nextCompiledTrainer:true,nextDraft:{},nativeCreatureService:'trade',appearanceDraft:{id:5},context:{x:3},running:true};
 clearEventPlacement(s);assert(!eventPlacementPending(s));assert.deepEqual(s.appearanceDraft,{id:5});assert.deepEqual(s.context,{x:3});assert.equal(s.running,true);
});
