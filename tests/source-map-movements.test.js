import test from 'node:test';
import assert from 'node:assert/strict';
import {sourceMovementBlocks,normalizeMovementStructure,movementDelta,validateSourceMovementEdits,queueSourceMovementEdit,applySourceMovementEdits} from '../dist/source-map-movements.js';
const path='data/pikayellow/maps/PalletTown_Frlg/scripts.inc';
const fixture='EventScript_Actor::\n\tapplymovement LOCALID_PLAYER, Movement_Test\n\twaitmovement 0\n\tend\n\nMovement_Test::\n\twalk_up\n\twalk_to_lab\n\tset_invisible\n\tstep_end\n';
test('movement structure allows checked steps without changing event refs, opaque actions or terminator',()=>{
 const [r]=sourceMovementBlocks(fixture);assert.deepEqual(r.steps,['walk_up','walk_to_lab','set_invisible']);
 const extended=fixture.replace('\twalk_up\n','\twalk_up\n\twalk_up\n');
 assert.equal(normalizeMovementStructure(extended),normalizeMovementStructure(fixture));
 assert.notEqual(normalizeMovementStructure(extended.replace('walk_to_lab','walk_down')),normalizeMovementStructure(fixture));
 assert.notEqual(normalizeMovementStructure(extended.replace('step_end','walk_down')),normalizeMovementStructure(fixture));
 assert.deepEqual(movementDelta(sourceMovementBlocks(extended)[0].steps),{x:0,y:-2});
});
test('queue validation prevents arbitrary script code, duplicate labels and removal of locked actions',()=>{
 const r={path,label:'Movement_Test',original:['walk_up','walk_to_lab','set_invisible'],steps:['walk_up','walk_up','walk_to_lab','set_invisible']};
 assert.doesNotThrow(()=>validateSourceMovementEdits({sourceMovementEdits:[r]}));
 for(const steps of [['walk_up'],['walk_up','set_invisible','walk_to_lab'],['walk_to_lab','set_invisible','.include x'],['walk_to_lab','set_invisible','step_end']])
  assert.throws(()=>validateSourceMovementEdits({sourceMovementEdits:[{...r,steps}]}),/Invalid/);
 assert.throws(()=>validateSourceMovementEdits({sourceMovementEdits:[r,r]}),/Duplicate/);
 const files=new Map([[path,new TextEncoder().encode(fixture)]]);
 assert.equal(applySourceMovementEdits(files,files,'pokeemerald',{}),files);
 assert.throws(()=>queueSourceMovementEdit({},files,'pokeemerald',path,'Movement_Test',r.steps),/Unreviewed/);
});
