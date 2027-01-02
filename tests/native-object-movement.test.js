import test from 'node:test';
import assert from 'node:assert/strict';
import {nativeMovementAxes,validateNativeNpcMovementRequest,nativeMovementRangePreview,validateSourceNativeNpcMovement} from '../dist/native-object-movement.js';
const vert={mode:'MOVEMENT_TYPE_WANDER_UP_AND_DOWN',rx:0,ry:1},horiz={mode:'MOVEMENT_TYPE_WANDER_LEFT_AND_RIGHT',rx:1,ry:0};
const center={x:2,y:2},context=()=>({width:5,height:5,blocks:Array(25).fill(3<<12),records:new Map([[0,{label:'MB_FRLG_NORMAL'}],[1,{label:'MB_FRLG_JUMP_SOUTH'}]]),events:[{list:'object_events',index:0,x:2,y:2}],center,elevation:3,pinId:'object_events:0'});
test('native directional ranges reflect the actual wandering axis and exclude inactive axes',()=>{
 assert.deepEqual(nativeMovementAxes(vert.mode),{x:false,y:true});
 assert.deepEqual(nativeMovementRangePreview(context(),vert).cells.map(c=>[c.x,c.y]),[[2,1],[2,2],[2,3]]);
 assert.deepEqual(nativeMovementRangePreview(context(),horiz).cells.map(c=>[c.x,c.y]),[[1,2],[2,2],[3,2]]);
 for(const request of [{...vert,rx:1},{...vert,ry:0},{mode:'MOVEMENT_TYPE_WANDER_AROUND',rx:0,ry:1},{mode:'MOVEMENT_TYPE_COPY_PLAYER',rx:1,ry:1},{mode:'MOVEMENT_TYPE_FACE_UP',rx:1,ry:0}])assert.throws(()=>validateNativeNpcMovementRequest(request));
});
test('wander extent refuses ledges, another event, collision and elevation; stationary remains legal',()=>{
 for(const [word,reason] of [[(3<<12)|(1<<10),'collision'],[(4<<12),'elevation'],[(3<<12)|1,'terrain']]){
  const c=context();c.blocks[3*5+2]=word;const r=nativeMovementRangePreview(c,vert);assert.equal(r.valid,false);assert.match(r.firstBlocked.reason,new RegExp(reason));
 }
 const occupied=context();occupied.events.push({list:'warp_events',index:0,x:2,y:1});assert.match(nativeMovementRangePreview(occupied,vert).firstBlocked.reason,/Another native event/);
 const outside=nativeMovementRangePreview(context(),{...vert,ry:3});assert.match(outside.firstBlocked.reason,/Outside/);
 const c=context();c.blocks[2*5+2]=(3<<12)|(1<<10);assert(nativeMovementRangePreview(c,{mode:'MOVEMENT_TYPE_FACE_LEFT',rx:0,ry:0}).valid);
});
test('source movement queue rejects duplicate coordinates and unsafe type',()=>{
 const row={map:'PalletTown_Frlg',index:5,identity:'{}',movement:vert};
 validateSourceNativeNpcMovement({sourceNativeNpcMovement:[row]});
 assert.throws(()=>validateSourceNativeNpcMovement({sourceNativeNpcMovement:[row,row]}),/Duplicate/);
 assert.throws(()=>validateSourceNativeNpcMovement({sourceNativeNpcMovement:[{...row,movement:{...vert,ry:16}}]}),/range/);
});
