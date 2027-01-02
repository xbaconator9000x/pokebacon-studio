import test from 'node:test';
import assert from 'node:assert/strict';
import {compilePatrolPath} from '../dist/native-patrol-format.js';
import {nativePatrolPreview,validateSourceNativePatrols,assertPatrolMapStable} from '../dist/native-patrol.js';
import {nativePatrolHeader,patrolInstalledRow,validatePatrolRegistry} from '../dist/native-patrol-runtime.js';
const spawn={x:2,y:2};
const turn={pattern:'pingpong',points:[spawn,{x:2,y:1},{x:3,y:1}]};
const square={pattern:'loop',points:[spawn,{x:2,y:1},{x:3,y:1},{x:3,y:2},spawn]};
const row={...spawn,graphics_id:'OBJ_EVENT_GFX_SPECIES(CHARMANDER)',trainer_type:'TRAINER_TYPE_NONE',flag:'0',movement_type:'MOVEMENT_TYPE_WANDER_LEFT_AND_RIGHT',movement_range_x:1,movement_range_y:0};
test('drawn L and square preserve precise tile order, backtracking or looping',()=>{
 assert.deepEqual(compilePatrolPath(turn,spawn).offsets,[[0,0],[0,-1],[1,-1],[0,-1]]);
 assert.deepEqual(compilePatrolPath(square,spawn).offsets,[[0,0],[0,-1],[1,-1],[1,0]]);
 assert.throws(()=>compilePatrolPath({...turn,pattern:'loop'},spawn),/Close the loop/);
 assert.throws(()=>compilePatrolPath({pattern:'pingpong',points:[spawn,{x:3,y:3}]},spawn),/cardinal/);
 assert.throws(()=>compilePatrolPath({pattern:'pingpong',points:[spawn,spawn]},spawn),/cardinal/);
});
test('drawn patrol checks only actual route tiles, refusing collision, elevation and event occupancy',()=>{
 const make=()=>({width:5,height:5,blocks:Array(25).fill(3<<12),records:new Map([[0,{label:'MB_FRLG_NORMAL'}],[1,{label:'MB_FRLG_JUMP_SOUTH'}]]),events:[{list:'object_events',index:0,...spawn}],center:spawn,elevation:3,pinId:'object_events:0'});
 const c=make();c.blocks[3*5+2]=(3<<12)|(1<<10);assert(nativePatrolPreview(c,turn).valid);
 for(const [word,reason] of [[(3<<12)|(1<<10),'collision'],[(4<<12),'elevation'],[(3<<12)|1,'terrain']]){const p=make();p.blocks[1*5+3]=word;assert.match(nativePatrolPreview(p,square).error,new RegExp(reason));}
 const p=make();p.events.push({list:'warp_events',index:0,x:3,y:1});assert.match(nativePatrolPreview(p,square).error,/Another native event/);
});
test('patrol generated native registry is deterministic and preserves unrelated row identity',()=>{
 const record={map:'TestMap',index:5,mapId:'MAP_TEST_MAP',identity:JSON.stringify(row),route:turn};
 assert.deepEqual(patrolInstalledRow(record),{...row,movement_type:'MOVEMENT_TYPE_PB_PATROL',movement_range_x:1,movement_range_y:1});
 assert.equal(nativePatrolHeader([record]),nativePatrolHeader([record]));assert.match(nativePatrolHeader([record]),/MAP_GROUP\(MAP_TEST_MAP\), MAP_NUM\(MAP_TEST_MAP\), 6, 4, 2, 2, OBJ_EVENT_GFX_SPECIES\(CHARMANDER\)/);
 assert.throws(()=>validatePatrolRegistry([record,record]),/Duplicate/);
 const q={map:record.map,index:record.index,identity:record.identity,request:{kind:'set',route:turn}};validateSourceNativePatrols({sourceNativePatrols:[q]});
 assert.throws(()=>validateSourceNativePatrols({sourceNativePatrols:[q,q]}),/Duplicate/);
 assert.throws(()=>nativePatrolHeader([{...record,identity:JSON.stringify({...row,graphics_id:'OBJ_EVENT_GFX_VAR_0'})}]),/not reviewed/);
});

test('drawn patrol refuses same-map alternate geometry and room transfers, but leaves unrelated maps usable',()=>{
 const files=new Map();
 assert.doesNotThrow(()=>assertPatrolMapStable(files,{sourceMapStates:{records:[{map:'OtherMap'}]},sourceNativeRoomTransfers:[{from:'OtherMap',to:'Elsewhere'}]},'TestMap'));
 assert.throws(()=>assertPatrolMapStable(files,{sourceMapStates:{records:[{map:'TestMap'}]}},'TestMap'),/alternate layouts/);
 assert.throws(()=>assertPatrolMapStable(files,{sourceNativeRoomTransfers:[{from:'TestMap',to:'Elsewhere'}]},'TestMap'),/room transfer/);
});
