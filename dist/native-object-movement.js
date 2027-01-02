// Existing native NPC locomotion: reviewed stationary/facing/wander types,
// map-local event ownership and conservative, tile-accurate range checks.
import {nativePatrolBaseFile} from './native-patrol-runtime.js';
import {sha256Small} from './sha256.js';
import {sourceMapView,sourceMapWalkingCatalogue,sourceMapEventsIndependent,writeReviewedNativeNpcMovement,blockMetatile,blockCollision,blockElevation,applyPorymapConfig,applySourceMapEdits,applySourceIndependentLayouts} from './decomp-project.js';
import {nativeEventInteraction} from './native-object-event-summary.js';
import {inspectNativeObjectActions} from './native-object-actions.js';
const dec=new TextDecoder(),read=(f,p)=>dec.decode(f.get(p)||new Uint8Array());
const fail=s=>{throw Error('NPC movement: '+s);},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const nat=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
export const NATIVE_NPC_MOVEMENT_OPTIONS=Object.freeze({
 MOVEMENT_TYPE_NONE:'Stationary (default facing)',MOVEMENT_TYPE_LOOK_AROUND:'Look around (stay in place)',MOVEMENT_TYPE_FACE_UP:'Stationary · face up',MOVEMENT_TYPE_FACE_DOWN:'Stationary · face down',MOVEMENT_TYPE_FACE_LEFT:'Stationary · face left',MOVEMENT_TYPE_FACE_RIGHT:'Stationary · face right',MOVEMENT_TYPE_WANDER_AROUND:'Wander around',MOVEMENT_TYPE_WANDER_UP_AND_DOWN:'Wander up and down',MOVEMENT_TYPE_WANDER_LEFT_AND_RIGHT:'Wander left and right'
});
const profile={'include/constants/event_object_movement.h':'15b284b871fea83ab38cc8d38b9a981af670996a086b47a65d786e407dce75a9','src/event_object_movement.c':'3cc7971e65f39d56bf3ee561925c9c3d127008eebdb76f125f1ed630949189fe'};
const reviewedGround=new Set(['MB_NORMAL','MB_FRLG_NORMAL','MB_TALL_GRASS','MB_FRLG_TALL_GRASS','MB_SHORT_GRASS','MB_FRLG_SHORT_GRASS','MB_LONG_GRASS','MB_FRLG_LONG_GRASS','MB_PUDDLE','MB_FRLG_PUDDLE','MB_SAND','MB_FRLG_SAND','MB_DEEP_SAND','MB_FRLG_DEEP_SAND','MB_ASHGRASS','MB_FRLG_ASHGRASS','MB_FOOTPRINTS','MB_FRLG_FOOTPRINTS']);
export function nativeMovementAxes(mode){
 if(mode==='MOVEMENT_TYPE_WANDER_AROUND')return {x:true,y:true};
 if(mode==='MOVEMENT_TYPE_WANDER_UP_AND_DOWN')return {x:false,y:true};
 if(mode==='MOVEMENT_TYPE_WANDER_LEFT_AND_RIGHT')return {x:true,y:false};
 return {x:false,y:false};
}
export function validateNativeNpcMovementRequest(r){
 if(!r||Object.keys(r).length!==3||!Object.hasOwn(NATIVE_NPC_MOVEMENT_OPTIONS,r.mode)||!nat(r.rx,0,15)||!nat(r.ry,0,15))fail('Choose a reviewed movement type and range from 0 to 15.');
 const a=nativeMovementAxes(r.mode);if((a.x?r.rx<1:r.rx!==0)||(a.y?r.ry<1:r.ry!==0))fail('Set a nonzero range only on the directions this movement type can use.');
 return r;
}
const mapName=v=>typeof v==='string'&&/^[A-Za-z0-9_]{1,160}$/.test(v);
function nativeProfile(f,engine){if(engine!=='pokeemerald'||Object.entries(profile).some(([p,h])=>!f.has(p)||sha256Small(nativePatrolBaseFile(p,f.get(p)))!==h))fail('This exact movement engine is not reviewed.');}
function objectRow(f,name,pin,positionMayChange=false){
 if(!mapName(name)||pin?.list!=='object_events'||!nat(pin.index,0,255)||typeof pin.identity!=='string')fail('Choose an existing native NPC.');
 if(!sourceMapEventsIndependent(f,name))fail('This map shares its native event list; movement is read-only here.');
 let d,r,base;try{d=JSON.parse(read(f,'data/maps/'+name+'/map.json'));r=d.object_events?.[pin.index];base=JSON.parse(pin.identity);}catch{fail('Invalid native event identity.');}
 if(!r||!base||d.shared_scripts_map||r.trainer_type!=='TRAINER_TYPE_NONE'||String(r.flag??'0')!=='0'||String(r.trainer_sight_or_berry_tree_id??'0')!=='0'||!Object.hasOwn(NATIVE_NPC_MOVEMENT_OPTIONS,r.movement_type)||!nat(r.movement_range_x,0,15)||!nat(r.movement_range_y,0,15)||!nat(r.elevation,0,15))fail('This NPC uses a special, hidden, trainer or unreviewed movement type.');
 const strip=x=>Object.fromEntries(Object.entries(x).filter(([k])=>!['x','y'].includes(k)));
 if(positionMayChange?!same(strip(r),strip(base)):JSON.stringify(r)!==pin.identity)fail('Native event properties changed; reopen the event.');
 return {row:r,doc:d};
}
export function assertNativeNpcAutonomous(f,settings,name,pin,row){
 const summary=nativeEventInteraction(f,name,row);
 if(!summary?.decoded){try{inspectNativeObjectActions(f,{...settings,sourceDialogueEdits:undefined},name,pin);}catch{fail('This event contains a complex scripted interaction. Its original movement is preserved.');}}
 // Explicit map-local commands can supersede the starting movement type.
 // Unflagged ordinary autonomous events without such a binding are eligible.
 const identifiers=new Set([String(pin.index+1),'0x'+(pin.index+1).toString(16),row.local_id??''].filter(Boolean));
 for(const p of ['data/maps/'+name+'/scripts.inc','data/pikayellow/maps/'+name+'/scripts.inc']){
  const script=read(f,p);
  for(const m of script.matchAll(/^\s*(?:applymovement(?:at)?|setobjectxy(?:perm)?|setobjectmovementtype|removeobject(?:at)?|addobject(?:at)?|hideobjectat|showobjectat)\s+([^,\s]+)/gm))if(identifiers.has(m[1]))fail('A native scene controls this NPC’s movement or presence. Use its reviewed scene tool.');
 }
}
export function validateSourceNativeNpcMovement(s){
 const rows=s?.sourceNativeNpcMovement;if(rows===undefined)return;
 if(!Array.isArray(rows)||rows.length>64)fail('Invalid movement queue.');
 const seen=new Set();for(const r of rows){
  if(!r||Object.keys(r).length!==4||!mapName(r.map)||!nat(r.index,0,255)||typeof r.identity!=='string'||r.identity.length>4096)fail('Invalid queued NPC identity.');
  const key=r.map+':'+r.index;if(seen.has(key))fail('Duplicate native NPC movement.');seen.add(key);
  validateNativeNpcMovementRequest(r.movement);
 }
}
export function inspectNativeNpcMovement(files,settings,name,pin){
 nativeProfile(files,settings.engine);validateSourceNativeNpcMovement(settings);
 const {row}=objectRow(files,name,pin);assertNativeNpcAutonomous(files,settings,name,pin,row);
 const original={mode:row.movement_type,rx:row.movement_range_x,ry:row.movement_range_y};
 // Some stock maps leave unused range fields nonzero. Show the runtime-relevant
 // axes while retaining the original raw fields if the user does not make an edit.
 const axes=nativeMovementAxes(original.mode),normal={mode:original.mode,rx:axes.x?Math.max(1,original.rx):0,ry:axes.y?Math.max(1,original.ry):0};
 const queued=settings.sourceNativeNpcMovement?.find(r=>r.map===name&&r.index===pin.index);
 if(queued&&queued.identity!==pin.identity)fail('Queued NPC identity changed.');
 return {original,normal,movement:structuredClone(queued?.movement??normal),queued:Boolean(queued),row};
}
export function nativeMovementTileSafety({width,height,blocks,records,events,center,elevation,pinId},x,y,walks=true){
 let reason='';
 if(!nat(center.x,0,width-1)||!nat(center.y,0,height-1)||!Array.isArray(blocks)||blocks.length!==width*height)fail('Invalid movement preview geometry.');
 if(x<0||y<0||x>=width||y>=height)reason='Outside this map';
 else if(walks){
  const word=blocks[y*width+x],attr=records.get(blockMetatile(word));
  if(blockCollision(word)!==0)reason='Blocked by map collision';
  else if(blockElevation(word)!==elevation)reason='Different elevation';
  else if(!attr||!reviewedGround.has(attr.label))reason='Directional, water, ledge or unreviewed terrain';
  else if(events.some(e=>(e.list&&Number.isInteger(e.index)?e.list+':'+e.index:e.id)!==pinId&&e.x===x&&e.y===y))reason='Another native event occupies this tile';
 }
 return {x,y,center:x===center.x&&y===center.y,legal:!reason,reason};
}
export function nativeMovementRangePreview({width,height,blocks,records,events,center,elevation,pinId},request){
 validateNativeNpcMovementRequest(request);const axes=nativeMovementAxes(request.mode);
 const cells=[],walks=axes.x||axes.y;
 if(!nat(center.x,0,width-1)||!nat(center.y,0,height-1)||!Array.isArray(blocks)||blocks.length!==width*height)fail('Invalid movement preview geometry.');
 for(let dy=-request.ry;dy<=request.ry;dy++)for(let dx=-request.rx;dx<=request.rx;dx++){
  cells.push(nativeMovementTileSafety({width,height,blocks,records,events,center,elevation,pinId},center.x+dx,center.y+dy,walks));
 }
 return {cells,center,valid:cells.every(c=>c.legal),firstBlocked:cells.find(c=>!c.legal)||null};
}
export function nativeMovementPreviewContext(files,name,pin,{blocks,events,center,elevation,settings}={}){
 if(settings)files=applySourceIndependentLayouts(applyPorymapConfig(files,settings),settings);
 const view=sourceMapView(files,name),row=JSON.parse(pin.identity);
 return {width:view.width,height:view.height,blocks:blocks??view.blocks,records:sourceMapWalkingCatalogue(files,name),events:events??view.events,center:center??{x:pin.x??row.x,y:pin.y??row.y},elevation:elevation??row.elevation,pinId:pin.list+':'+pin.index};
}
function applyMovement(files,original,settings){
 const rows=settings.sourceNativeNpcMovement;if(!rows?.length)return files;
 nativeProfile(files,settings.engine);let out=files;
 for(const r of rows){
  const pin={list:'object_events',index:r.index,identity:r.identity};
  inspectNativeNpcMovement(original,settings,r.map,pin);
  const {row}=objectRow(out,r.map,pin,true),actualPin={...pin,x:row.x,y:row.y,identity:JSON.stringify(row)},context=nativeMovementPreviewContext(out,r.map,actualPin),result=nativeMovementRangePreview(context,r.movement);
  if(!result.valid)fail('Movement range is blocked at '+result.firstBlocked.x+', '+result.firstBlocked.y+': '+result.firstBlocked.reason+'.');
  out=writeReviewedNativeNpcMovement(out,r.map,r.index,actualPin.identity,r.movement);
 }
 return out;
}
export function applySourceNativeNpcMovement(original,files,settings){
 validateSourceNativeNpcMovement(settings);return applyMovement(files,original,settings);
}
export function queueNativeNpcMovement(files,settings,name,pin,request){
 const selected=inspectNativeNpcMovement(files,settings,name,pin);validateNativeNpcMovementRequest(request);
 const rows=(settings.sourceNativeNpcMovement||[]).filter(r=>r.map!==name||r.index!==pin.index);
 if(!same(request,selected.normal))rows.push({map:name,index:pin.index,identity:pin.identity,movement:structuredClone(request)});
 const next={...settings,sourceNativeNpcMovement:rows};validateSourceNativeNpcMovement(next);
 const effective=applySourceMapEdits(applyPorymapConfig(files,settings),settings).files;
 applyMovement(effective,files,next);return rows;
}
