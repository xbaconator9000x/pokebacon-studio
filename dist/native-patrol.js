import {installedSourceMapStates} from './source-map-states.js';
import {compilePatrolPath,PATROL_MOVEMENT_TYPE} from './native-patrol-format.js';
import {assertNativePatrolProfile,patrolGraphicsOK,patrolInstalledRow,readNativePatrolRegistry,writeNativePatrolRuntime} from './native-patrol-runtime.js';
import {inspectNativeNpcMovement,assertNativeNpcAutonomous,nativeMovementTileSafety,nativeMovementPreviewContext} from './native-object-movement.js';
import {writeReviewedNativeNpcMovement,sourceMapEventsIndependent,applyPorymapConfig,applySourceMapEdits} from './decomp-project.js';
const dec=new TextDecoder(),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),fail=s=>{throw Error('NPC patrol: '+s);};
const rowKey=r=>r.map+':'+r.index;
const mapOK=s=>typeof s==='string'&&/^[A-Za-z0-9_]{1,160}$/.test(s);
// A fixed route has only been reviewed on one layout and one independent event list.
export function assertPatrolMapStable(files,settings,map){
 if((settings.sourceMapStates?.records||[]).some(r=>r.map===map)||installedSourceMapStates(files,map).length)fail('Drawn patrols and alternate layouts on the same map require separate native review.');
 if((settings.sourceNativeRoomTransfers||[]).some(r=>[r.name,r.from,r.to].includes(map)))fail('Export and reattach the room transfer before drawing a patrol.');
}
function readActor(files,map,index){
 if(!mapOK(map)||!Number.isInteger(index)||index<0||index>=254||!sourceMapEventsIndependent(files,map))fail('Choose an independent map-local NPC.');
 let doc,row;try{doc=JSON.parse(dec.decode(files.get('data/maps/'+map+'/map.json')));row=doc.object_events[index];}catch{fail('Native NPC identity is missing.');}
 if(!row||!patrolGraphicsOK(row.graphics_id)||doc.shared_scripts_map||row.trainer_type!=='TRAINER_TYPE_NONE'||String(row.flag??'0')!=='0'||String(row.trainer_sight_or_berry_tree_id??'0')!=='0'||!/^MAP_[A-Z0-9_]+$/.test(doc.id))fail('This NPC uses an unreviewed native identity.');
 return {row,doc};
}
export function validateSourceNativePatrols(settings){
 const rows=settings?.sourceNativePatrols;if(rows===undefined)return;
 if(!Array.isArray(rows)||rows.length>64)fail('Invalid queued patrols.');
 const keys=new Set();
 for(const r of rows){
  if(!r||Object.keys(r).length!==4||!mapOK(r.map)||!Number.isInteger(r.index)||r.index<0||r.index>=254||typeof r.identity!=='string'||r.identity.length>4096||!r.request||!['set','remove'].includes(r.request.kind))fail('Invalid queued patrol identity.');
  if(keys.has(rowKey(r)))fail('Duplicate NPC patrol.');keys.add(rowKey(r));
  let row;try{row=JSON.parse(r.identity);}catch{fail('Invalid original NPC identity.');}
  if(r.request.kind==='set'){
   if(Object.keys(r.request).length!==2)fail('Invalid patrol request.');
   // Validate path shape, even when the actor position is separately queued.
   compilePatrolPath(r.request.route,r.request.route?.points?.[0]);
  }else if(Object.keys(r.request).length!==1)fail('Invalid restore request.');
 }
}
export function inspectNativePatrol(files,settings,map,pin){
 assertNativePatrolProfile(files,settings.engine);validateSourceNativePatrols(settings);assertPatrolMapStable(files,settings,map);
 if(pin?.list!=='object_events')fail('Choose an existing NPC.');
 const {row,doc}=readActor(files,map,pin.index);
 if(JSON.stringify(row)!==pin.identity)fail('NPC identity changed. Reopen its event.');
 const record=readNativePatrolRegistry(files,settings.engine).find(r=>r.map===map&&r.index===pin.index);
 if(record){if(record.mapId!==doc.id||!same(row,patrolInstalledRow(record)))fail('The installed path no longer matches its NPC.');assertNativeNpcAutonomous(files,settings,map,pin,row);}
 else inspectNativeNpcMovement(files,settings,map,pin);
 const queued=settings.sourceNativePatrols?.find(r=>r.map===map&&r.index===pin.index);
 if(queued&&queued.identity!==pin.identity)fail('Queued patrol identity changed.');
 return {row,record:record||null,queued:Boolean(queued),route:structuredClone(queued?.request.kind==='set'?queued.request.route:queued?.request.kind==='remove'?null:record?.route??null)};
}
export function nativePatrolPreview(context,route){
 const points=route.points||[],cells=points.map(p=>nativeMovementTileSafety(context,p.x,p.y,true)),firstBlocked=cells.find(c=>!c.legal)||null;
 let compiled=null,error='';
 try{compiled=compilePatrolPath(route,context.center);}catch(e){error=e.message;}
 if(firstBlocked)error='Blocked at '+firstBlocked.x+', '+firstBlocked.y+': '+firstBlocked.reason+'.';
 return {cells,firstBlocked,compiled,valid:!error,error};
}
export function applySourceNativePatrols(original,files,settings){
 validateSourceNativePatrols(settings);
 const installed=readNativePatrolRegistry(original,settings.engine),rows=settings.sourceNativePatrols||[];
 if(!installed.length&&!rows.length)return files;
 assertNativePatrolProfile(files,settings.engine);
 let result=files,records=[...installed];
 for(const r of rows){
  if(settings.sourceNativeNpcMovement?.some(x=>rowKey(x)===rowKey(r)))fail('Choose either wandering or drawn patrol, not both.');
  const pin={list:'object_events',index:r.index,identity:r.identity},before=inspectNativePatrol(original,settings,r.map,pin),{row,doc}=readActor(result,r.map,r.index);
  if(!same(row,before.row))fail('NPC data or spawn changed. Reattach the source and review the route.');
  records=records.filter(x=>rowKey(x)!==rowKey(r));
  let movement;
  if(r.request.kind==='remove'){
   if(!before.record)continue;
   const old=JSON.parse(before.record.identity);movement={mode:old.movement_type,rx:old.movement_range_x,ry:old.movement_range_y};
  }else{
   const context=nativeMovementPreviewContext(result,r.map,pin),review=nativePatrolPreview(context,r.request.route);
   if(!review.valid)fail(review.error);
   const record={map:r.map,index:r.index,mapId:doc.id,identity:before.record?.identity??r.identity,route:structuredClone(r.request.route)};
   const rr=patrolInstalledRow(record);movement={mode:rr.movement_type,rx:rr.movement_range_x,ry:rr.movement_range_y};records.push(record);
  }
  result=writeReviewedNativeNpcMovement(result,r.map,r.index,r.identity,movement);
 }
 // Later geometry/event edits must never silently invalidate an installed path.
 for(const r of records){
  assertPatrolMapStable(result,settings,r.map);
  const {row,doc}=readActor(result,r.map,r.index);
  if(doc.id!==r.mapId||!same(row,patrolInstalledRow(r)))fail('Installed NPC identity changed. Restore its movement before moving or editing it.');
  const context=nativeMovementPreviewContext(result,r.map,{list:'object_events',index:r.index,identity:JSON.stringify(row)});
  const review=nativePatrolPreview(context,r.route);if(!review.valid)fail(review.error);
 }
 return rows.length?writeNativePatrolRuntime(result,settings.engine,records):result;
}
export function queueNativePatrol(files,settings,map,pin,request){
 const selected=inspectNativePatrol(files,settings,map,pin);
 const rows=(settings.sourceNativePatrols||[]).filter(r=>r.map!==map||r.index!==pin.index);
 if(request.kind==='set'||selected.record)rows.push({map,index:pin.index,identity:pin.identity,request:structuredClone(request)});
 const next={...settings,sourceNativePatrols:rows,sourceNativeNpcMovement:(settings.sourceNativeNpcMovement||[]).filter(r=>r.map!==map||r.index!==pin.index)};
 validateSourceNativePatrols(next);
 const effective=applySourceMapEdits(applyPorymapConfig(files,settings),settings).files;
 applySourceNativePatrols(files,effective,next);
 return {rows,movements:next.sourceNativeNpcMovement};
}
