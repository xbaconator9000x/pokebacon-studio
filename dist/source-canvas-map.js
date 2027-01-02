import {applySourceNativeNpcMovement} from './native-object-movement.js';
// The ordinary Map Maker owns these source-bound cell edits. Native IDs are
// preserved; a flattened visual atlas cannot be treated as arbitrary GBA art.
import {newMap} from './model.js';
import {sourceMapView,sourceMapArtwork,sourceMapWalkingCatalogue,paintSourceWalkingRule,blockMetatile,blockCollision,blockElevation,snapshotSourceMapEdit,applySourceMapEdits,applyPorymapConfig,assertSourceBulkWarpSafe,applySourceIndependentLayouts,planSourceIndependentLayout,sourceMapEventsIndependent} from './decomp-project.js';
import {sourceMapStateCanvasDraft,updateSourceMapStateCanvasDraft,sourceMapStateView,previewSourceMapState,validateSourceMapStates} from './source-map-states.js';
import {crc32} from './zip.js';
import {nativeObjectLabel} from './native-object-sprite-preview.js';
import {nativeEventMovement,nativeEventInteraction} from './native-object-event-summary.js';
const fail=m=>{throw Error('Native map: '+m);};
const sig=v=>JSON.stringify(v??null),same=(a,b)=>sig(a)===sig(b),digest=s=>crc32(new TextEncoder().encode(s));
const dependencySettings=s=>sig([s.porymapConfigText,s.tilesetPaletteEdits,s.tilesetBvdEdits,s.sourceLayerClones]);
const effectiveSource=(files,s)=>applySourceIndependentLayouts(applyPorymapConfig(files,s),s);
const sourceView=(files,s,name)=>sourceMapView(effectiveSource(files,s),name);
const cellsOf=(s,name)=>s.mapEdits?.find(e=>e.name===name)?.cells||[];
function catalogue(files,settings,name,effective){try{return sourceMapWalkingCatalogue(effective||effectiveSource(files,settings),name);}catch{return null;}}
// Read-only presentation cache. Bind it to the exact native attribute catalogue;
// export still uses source bytes and independently checks every candidate.
export function movementMetadata(records,drawn){
 const ids=new Set(drawn),rows=[...(records?.values()||[])].filter(r=>ids.has(r.id));
 const sameVariant=(a,b)=>a.kind===b.kind&&a.art===b.art&&a.variantMask===b.variantMask&&((a.raw&~a.variantMask)>>>0)===((b.raw&~b.variantMask)>>>0);
 return Object.fromEntries(rows.map(r=>[r.id,{behavior:r.behavior,grass:!!r.grass,layer:r.layer,grassVariant:r.grass?r.id:(rows.find(q=>q.grass&&sameVariant(r,q))?.id??null),foregroundVariant:r.layer===2?r.id:(rows.find(q=>{const mask=(r.variantMask&0x07000000)?0x60000000:0xf000;return q.kind===r.kind&&q.art===r.art&&q.layer===2&&(q.raw&~mask)===(r.raw&~mask);})?.id??null)}]));
}
const roleWord=(word,rec)=>({mode:blockCollision(word)?'block':'walk',collision:blockCollision(word),elevation:blockElevation(word),...(rec?{behavior:rec.behavior}:{}),sourceInitial:true});
const tile=(a,id)=>({a,sx:id%16*16,sy:Math.floor(id/16)*16,size:16});
export async function openSourceCanvasMap(files,settings,project,name,encodeAtlas){
 if(!settings?.archiveId||project.maps.some(m=>m.sourceCanvasBinding?.name===name&&!m.sourceCanvasBinding.stateId&&m.sourceCanvasBinding.archiveId===settings.archiveId))fail('Map already open, or source missing.');
 if(settings.mapCreate||settings.sourceLayerClones?.length||settings.tilesetBvdEdits?.length||settings.tilesetPaletteEdits?.length)fail('Export and reattach pending layout or bank changes before opening this canvas.');
 const originalF=applyPorymapConfig(files,settings),f=applySourceIndependentLayouts(originalF,settings),v=sourceMapView(f,name);
 if(v.width>256||v.height>256||!v.owners.includes(name)||!v.metatileChoices?.verified)fail('This map geometry or native tile bank is not reviewed.');
 const prior=settings.mapEdits?.find(e=>e.name===name);if(prior?.resize)fail('Export and reattach the resized map.');if(v.owners.length>1&&prior?.cells?.length)fail('Export and reattach the previously queued shared layout changes before opening this map.');
 applySourceMapEdits(originalF,settings);
 const blocks=v.blocks.slice();for(const e of prior?.cells||[])blocks[e.at]=e.after;
 const art=await sourceMapArtwork(f,name,v.metatileChoices.ids,{allowUnavailable:true});
 if(!art.size||blocks.some(w=>!art.has(blockMetatile(w))))fail('Some existing tiles have no verified artwork.');
 const height=Math.ceil((Math.max(...art.keys())+1)/16)*16,pixels=new Uint8ClampedArray(256*height*4);
 for(const[id,rgba]of art){const x=id%16*16,y=Math.floor(id/16)*16;for(let j=0;j<16;j++)pixels.set(rgba.subarray(j*64,j*64+64),((y+j)*256+x)*4);}
 const map=newMap(name,v.width,v.height),a='native-map-'+map.id,data=await encodeAtlas({width:256,height,pixels}),records=catalogue(files,settings,name,f);
 const asset={id:a,name:'Game tiles · '+name,width:256,height,tileSize:16,data,category:'Source tiles'};
 map.layers.ground=blocks.map(w=>tile(a,blockMetatile(w)));map.movement=blocks.map(w=>roleWord(w,records?.get(blockMetatile(w))));
 map.background='#000000';map.autoCollision=false;map.notes='Native source map. Existing map data and events remain in the original source. Use native tiles and supported walking rules.';
 map.sourceImport={name,primary:v.primaryTileset,secondary:v.secondaryTileset};
 map.sourceCanvasBinding={archiveId:settings.archiveId,name,layout:v.layout,blockdata:v.blockdata,original:v.blocks.slice(),initial:blocks,atlasId:a,atlasCrc:digest(data),drawn:[...art.keys()],movementMetadata:movementMetadata(records,[...art.keys()]),queuedCells:structuredClone(prior?.cells||[]),...(v.owners.length>1?{sharedOwners:[...v.owners]}:{}),...(settings.sourceIndependentLayouts?.some(r=>r.name===name)?{independentQueued:true}:{}),eventPins:nativeCanvasEventPinsFromView(v,settings,files),dependencies:dependencySettings(settings)};
 return {map,asset};
}
// viewOverride supports a separately validated conditional-map state adapter;
// callers must separately validate state identity and queue, never use base mapEdits.
export function sourceCanvasBlockWords(files,map,project,settings,viewOverride,effective){
 const b=map.sourceCanvasBinding;if(!b||b.archiveId!==settings?.archiveId)fail('Reattach the exact original source.');
 const f=effective||effectiveSource(files,settings),v=viewOverride||sourceMapView(f,b.name),asset=project.assets.find(a=>a.id===b.atlasId);
 if(v.layout!==b.layout||v.blockdata!==b.blockdata||v.width!==map.width||v.height!==map.height||!same(v.blocks,b.original)||!same(v.owners,b.sharedOwners??[b.name])||!v.metatileChoices?.verified||dependencySettings(settings)!==b.dependencies)fail('Map geometry, native banks or source binding changed. Preserve your draft and review again.');
 if(!asset||asset.width!==256||asset.tileSize!==16||typeof asset.data!=='string'||digest(asset.data)!==b.atlasCrc)fail('The native tile sheet was edited. Use a design copy for custom artwork.');
 if(map.objects?.length||map.markers?.length||map.fieldObjects?.length||map.gates?.length||map.wallCells?.some(Boolean)||map.nativeAssemblies?.length||map.paletteMerges?.length||project.links?.some(l=>l.from.mapId===map.id||l.to.mapId===map.id)||
 ['details','objects','overhead'].some(k=>map.layers[k]?.some(Boolean)))fail('Unsupported extra artwork, objects, events or links; use the reviewed native tools or a design copy. No edits exported.');
 const records=catalogue(files,settings,b.name,f),allowed=new Set(v.metatileChoices.ids),drawn=new Set(b.drawn),blocks=[];
 if(!same(b.movementMetadata,movementMetadata(records,b.drawn)))fail('Native walking overlay metadata changed. Reopen the original map.');
 if(map.layers.ground.length!==v.blocks.length||map.movement?.length!==v.blocks.length||b.initial.length!==v.blocks.length)fail('Map cell geometry changed.');
 for(let at=0;at<v.blocks.length;at++){
  const t=map.layers.ground[at],r=map.movement[at],initial=b.initial[at];
  if(!t||t.a!==b.atlasId||t.size!==16||!Number.isInteger(t.sx)||!Number.isInteger(t.sy)||t.sx<0||t.sx>=256||t.sy<0||t.sy>=asset.height||t.sx%16||t.sy%16||Object.keys(t).some(k=>!['a','sx','sy','size','renderRole'].includes(k))||t.renderRole&&t.renderRole!=='ground')fail('Choose a native complete tile at '+at+'.');
  let id=t.sy/16*16+t.sx/16;if(!allowed.has(id)||!drawn.has(id))fail('Tile is outside the reviewed native bank.');
  let word=(initial&0xfc00)|id;
  if(r?.sourceInitial){if(!same(r,roleWord(initial,records?.get(blockMetatile(initial)))))fail('Original walking rule changed unexpectedly.');}
  else if(!r){word=(v.blocks[at]&0xfc00)|id;}else{
   if(!['walk','block','behind'].includes(r.mode))fail('This walking rule needs a reviewed native tile variant.');
   const c=r.collision??(r.mode==='block'?1:0),h=r.elevation??blockElevation(initial);
   if(!Number.isInteger(c)||c<0||c>3||!Number.isInteger(h)||h<0||h>15)fail('Invalid collision or elevation.');
   word=id|c<<10|h<<12;
   if(r.behavior!==undefined&&(r.behavior!==records?.get(id)?.behavior||r.behavior===2&&!records?.get(id)?.grass)){if(r.behavior!==2)fail('This behaviour requires an exact native variant.');word=paintSourceWalkingRule(v,word,v.blocks[at],'grass',records);word=(word&1023)|c<<10|h<<12;if(!drawn.has(blockMetatile(word)))fail('Encounter grass variant is not drawn in the native atlas.');}
   if(r.mode==='behind'){
    const old=records?.get(blockMetatile(word));if(!old)fail('Native layer priority unknown.');
    if(old.layer!==2){const mask=(old.variantMask&0x07000000)?0x60000000:0xf000;const variant=[...records.values()].find(q=>q.kind===old.kind&&q.art===old.art&&q.layer===2&&(q.raw&~mask)===(old.raw&~mask)&&allowed.has(q.id)&&drawn.has(q.id));if(!variant)fail('No identical native foreground variant. Use the reviewed layer allocator.');word=(word&0xfc00)|variant.id;}
   }
  }
  blocks.push(word);
 }
 if(v.owners.length>1){if(!same(blocks,v.blocks))fail('Shared layout: make an independent layout before painting or changing walking rules. Existing map-specific events can still be edited.');}
 else assertSourceBulkWarpSafe(v,v.blocks,blocks,{queuedEdits:settings.mapEdits??[],operation:'Canvas paint'});
 return {view:v,blocks};
}
export function openSourceStateCanvas(files,settings,project,base,stateId){
 const b=base.sourceCanvasBinding;
 if(!b||b.stateId||b.archiveId!==settings.archiveId)fail('Open the exact original game map first.');
 const draft=sourceMapStateCanvasDraft(files,settings.engine,settings,b.name,stateId),v=draft.view;
 if(draft.readOnly)fail('Installed map states are read-only; use the advanced state review to inspect them.');
 if(!same(v.blocks,b.original)||v.width!==base.width||v.height!==base.height)fail('State map geometry changed.');
 const records=catalogue(files,settings,b.name),map=newMap(base.name+' · '+draft.record.name,v.width,v.height);
 map.world={...base.world};map.background=base.background;map.autoCollision=false;
 map.sourceImport={...base.sourceImport};map.notes='Alternate state of '+b.name+'. The original game map ID is unchanged.';
 map.layers.ground=draft.blocks.map(w=>tile(b.atlasId,blockMetatile(w)));
 map.movement=draft.blocks.map(w=>roleWord(w,records?.get(blockMetatile(w))));
 map.sourceCanvasBinding={...structuredClone(b),stateId,baseCanvasId:base.id,stateRecord:structuredClone(draft.record),initial:Array.from(draft.blocks),queuedCells:[]};
 return map;
}
function stateRecord(settings,map,project){
 const b=map.sourceCanvasBinding,r=settings.sourceMapStates?.records?.find(r=>r.id===b.stateId&&r.map===b.name);
 if(!r||!same(r,b.stateRecord))fail('Alternate state changed or was removed. Preserve the canvas and review the saved state.');
 const c=project.progressionAccess?.conditions?.find(c=>c.id===r.condition.conditionId);
 if(!c||c.kind!==r.condition.kind||c.ref!==r.condition.ref||c.expected!==r.condition.expected)fail('The shared progression condition changed. Review the state before saving.');
 return r;
}
export function sourceCanvasSettings(files,settings,project,{savingStateId=null,queueState=true}={}){
 const maps=(project?.maps||[]).filter(m=>m.sourceCanvasBinding);if(!maps.length)return settings;
 const f=applyPorymapConfig(files,settings),effective=applySourceIndependentLayouts(f,settings);let next=[...(settings.mapEdits||[])],out={...settings};const seen=new Set();
 for(const map of maps.filter(m=>!m.sourceCanvasBinding.stateId)){const b=map.sourceCanvasBinding;if(seen.has(b.name))fail('Duplicate native canvas map.');seen.add(b.name);
  const prior=next.find(e=>e.name===b.name);
  if(!same(prior?.cells||[],b.queuedCells)||prior?.resize)fail('Another source editor changed this map. Review and reopen the native canvas.');
  const {view,blocks}=sourceCanvasBlockWords(files,map,project,settings,undefined,effective);
  const edit=snapshotSourceMapEdit(view,{blocks});
  const merged=prior?{...prior,cells:edit?.cells||[]}:edit;
  next=next.filter(e=>e.name!==b.name);if(merged)next.push(merged);
 }
 out.mapEdits=next;applySourceMapEdits(f,out);
 const stateIds=new Set();
 for(const map of maps.filter(m=>m.sourceCanvasBinding.stateId)){
  const b=map.sourceCanvasBinding;if(stateIds.has(b.stateId))fail('Duplicate alternate state canvas.');stateIds.add(b.stateId);
  const record=stateRecord(settings,map,project),v=sourceMapStateView(files,settings.engine,b.name);
  const {blocks}=sourceCanvasBlockWords(files,map,project,settings,v,effective);
  const previous=previewSourceMapState(files,record);
  if(b.stateId===savingStateId){
   out.sourceMapStates=updateSourceMapStateCanvasDraft(files,settings.engine,out,project,record,blocks,{queue:queueState});
  }else if(!same(blocks,previous))fail('Save the edited alternate state '+record.name+' before reviewing source export.');
 }
 validateSourceMapStates(out);return out;
}
export function saveSourceCanvasSettings(files,settings,project,activeMap=project.maps.find(m=>m.id===project.activeMapId),queueState=true){
 const stateId=activeMap?.sourceCanvasBinding?.stateId??null,next=sourceCanvasSettings(files,settings,project,{savingStateId:stateId,queueState});
 for(const map of project.maps.filter(m=>m.sourceCanvasBinding)){
  const b=map.sourceCanvasBinding;if(b.stateId){if(b.stateId===stateId)b.stateRecord=structuredClone(next.sourceMapStates.records.find(r=>r.id===stateId));}
  else b.queuedCells=structuredClone(cellsOf(next,b.name));
 }
 project.sourceEngine=next;return next;
}

// Native event pins are presentation metadata, never portable map.markers.
// The reviewed event writer is the only way to move an existing native event.
const eventKey=e=>e.list+':'+e.index;
const readable=s=>String(s||'').replace(/^OBJ_EVENT_GFX_|^MAP_/,'').replaceAll('_',' ').toLowerCase().replace(/\b\w/g,c=>c.toUpperCase());
function projectedEvents(view,settings){const prior=settings.mapEdits?.find(e=>e.name===view.name)?.events||[],edits=new Map(prior.map(e=>[eventKey(e),e]));return view.events.map(e=>{const p=edits.get(eventKey(e)),row=JSON.parse(e.identity);if(p&&(p.identity!==e.identity||p.beforeX!==e.x||p.beforeY!==e.y))fail('Native event identity changed.');return {...structuredClone(e),x:p?.afterX??e.x,y:p?.afterY??e.y,properties:{...e.properties,...Object.fromEntries((p?.fields||[]).map(f=>[f.key,f.after]))},row};});}
function localEventName(map,row){const prefix=String(map).replace(/^PB_/,'').match(/^[A-Z][a-z0-9]*/)?.[0]?.toUpperCase(),id=String(row.local_id||'');if(!prefix)return '';const match=new RegExp('^LOCALID_(?:PB_)?'+prefix+'_(.+)$').exec(id);return match&&/[A-Z]/.test(match[1])?readable(match[1]):'';}
// A stationary conditional actor is still an ordinary map object. Moving its
// spawn does not edit its visibility flag, local ID, script, or movement type.
// Require a stable native local ID, a reviewed stationary movement type and no
// trainer/berry behavior; other conditional actors remain read-only.
export function canMoveNativeCanvasActor(row){
 if(!row||row.trainer_type!=='TRAINER_TYPE_NONE')return false;
 if(String(row.flag??'0')==='0')return true;
 return /^(?:FLAG_[A-Z0-9_]+|0x[0-9a-fA-F]+|[1-9][0-9]*)$/.test(String(row.flag))&&
  /^LOCALID_[A-Z0-9_]+$/.test(String(row.local_id??''))&&
  /^[A-Za-z_][A-Za-z0-9_]*$/.test(String(row.script??''))&&
  String(row.trainer_sight_or_berry_tree_id??'0')==='0'&&
  ['MOVEMENT_TYPE_NONE','MOVEMENT_TYPE_LOOK_AROUND','MOVEMENT_TYPE_FACE_UP','MOVEMENT_TYPE_FACE_DOWN','MOVEMENT_TYPE_FACE_LEFT','MOVEMENT_TYPE_FACE_RIGHT'].includes(row.movement_type)&&
  Number(row.movement_range_x??0)===0&&Number(row.movement_range_y??0)===0;
}
export function nativeCanvasEventPinsFromView(view,settings,files){let independent=true;if(files)try{independent=sourceMapEventsIndependent(files,view.name);}catch{independent=false;}return projectedEvents(view,settings).map(e=>{const row=e.row,npc=e.list==='object_events',pending=npc?settings.sourceNativeNpcMovement?.find(r=>r.map===view.name&&r.index===e.index):null,movementRow=pending&&pending.identity===e.identity?{...row,movement_type:pending.movement.mode,movement_range_x:pending.movement.rx,movement_range_y:pending.movement.ry}:row,warp=e.list==='warp_events',trigger=e.list==='coord_events',kind=npc?'NPC':warp?'Warp':trigger?'Trigger':'Background event',nativeName=npc&&files?nativeObjectLabel(files,row.graphics_id):null,name=npc?(nativeName?.species?nativeName.name:localEventName(view.name,row)||nativeName?.name||readable(row.graphics_id)):warp?readable(row.dest_map):readable(row.script||row.item||e.label);return {id:eventKey(e),list:e.list,index:e.index,identity:e.identity,x:e.x,y:e.y,kind,name:name||kind,label:npc?'N':warp?'W':trigger?'T':'B',script:row.script||'',destination:warp?String(row.dest_map||''):'',destinationIndex:warp?String(row.dest_warp_id??''):'',flag:String(row.flag??''),graphics:npc?String(row.graphics_id||''):'',species:Boolean(nativeName?.species),localId:String(row.local_id??''),movementType:String(movementRow.movement_type??''),movement:npc?nativeEventMovement(movementRow):'',interaction:files&&!warp&&(npc||row.script)?nativeEventInteraction(files,view.name,row):null,movable:independent&&(npc&&canMoveNativeCanvasActor(row)||trigger)&&!warp};});}
export function refreshNativeCanvasEventPins(files,settings,map){const b=map.sourceCanvasBinding;if(!b||b.archiveId!==settings.archiveId)fail('Reattach the matching native source.');const v=sourceView(files,settings,b.name);if(v.layout!==b.layout||v.blockdata!==b.blockdata||!same(v.blocks,b.original))fail('Native map binding changed.');return nativeCanvasEventPinsFromView(v,settings,files);}
export function moveNativeCanvasEvent(files,settings,project,map,pin,x,y){if(map.sourceCanvasBinding?.stateId)fail("Edit the base map’s native event; alternate visibility is edited in Map states.");if(!sourceMapEventsIndependent(effectiveSource(files,settings),map.sourceCanvasBinding.name))fail('These event lists are shared; edit an independent native event list.');const {view,blocks}=sourceCanvasBlockWords(files,map,project,settings),events=projectedEvents(view,settings),e=events.find(v=>eventKey(v)===pin.id);if(!e||e.identity!==pin.identity||e.x!==pin.x||e.y!==pin.y)fail('Native event changed; reopen it.');if(!(e.list==='object_events'&&canMoveNativeCanvasActor(e.row)||e.list==='coord_events'))fail('This native event cannot be moved here.');if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x>=view.width||y>=view.height)fail('Choose an in-bounds tile.');if(events.some(v=>v!==e&&v.x===x&&v.y===y))fail('Another native event occupies that tile.');const b=blocks[y*view.width+x],old=blocks[e.y*view.width+e.x];if(blockCollision(b)!==0||blockElevation(b)!==blockElevation(old))fail('Choose a walkable tile at the same elevation.');const all=events.map(v=>{const {row,...r}=v;return v===e?{...r,x,y}:r;});const edit=snapshotSourceMapEdit(view,{blocks,events:all});const prior=settings.mapEdits?.find(v=>v.name===view.name);if(prior?.resize||!same(edit?.cells||[],prior?.cells||[]))fail('Save native tile changes before moving an event.');const merged=prior?{...prior,cells:edit?.cells||[],events:edit?.events||[]}:edit;const next={...settings,mapEdits:(settings.mapEdits||[]).filter(v=>v.name!==view.name)};if(merged)next.mapEdits.push(merged);const effective=applySourceMapEdits(applyPorymapConfig(files,settings),next);if(next.sourceNativeNpcMovement?.length)applySourceNativeNpcMovement(files,effective.files,next);return {settings:next,pins:nativeCanvasEventPinsFromView(view,next,files),queuedCells:structuredClone(merged?.cells||[])};}

// Read the original owner list for a confirmation, then stage an immutable
// independent layout and update only exact affected canvas bindings.
export function previewSourceIndependentCanvasLayout(files,settings,map){
 const b=map?.sourceCanvasBinding;if(!b||b.stateId||b.archiveId!==settings.archiveId||!b.sharedOwners?.length)fail('Choose an open shared native map.');
 const f=effectiveSource(files,settings),v=sourceMapView(f,b.name);
 if(!same(v.owners,b.sharedOwners)||!same(v.blocks,b.original)||v.layout!==b.layout||v.blockdata!==b.blockdata)fail('The source layout changed. Reopen the map.');
 return planSourceIndependentLayout(f,b.name);
}
export function queueSourceIndependentCanvasLayout(files,settings,project,map,review){
 const originalF=applyPorymapConfig(files,settings),before=applySourceIndependentLayouts(originalF,settings),plan=previewSourceIndependentCanvasLayout(files,settings,map);
 if(!same(plan,review))fail('The map or shared layout changed. Review it again.');
 const affected=new Set(plan.owners);
 if(settings.sourceMapStates?.records?.length||settings.sourceTrainerPlacements?.entries?.length||settings.sourceNativeItemEvents?.records?.length||settings.sourceMapAdditions?.pairs?.length||settings.sourceMapAdditions?.objects?.length||settings.sourceMapAdditions?.nativePlans?.length)fail('Export queued map states, event additions or trainer placements, then reattach before separating the layout.');
 for(const e of settings.mapEdits||[]){
  if(affected.has(e.name)&&(e.cells.length||e.resize||e.border||e.warpDestinations?.length||e.connections?.length||e.newConnection||e.removedConnection||e.objectDuplicate))fail('Export pending shared layout or structural edits before separating it. Existing event positions and map flags may be kept.');
  if([...(e.connections||[]),...(e.warpDestinations||[]),e.newConnection,e.removedConnection].some(v=>v?.targetName===plan.name))fail('Export a queued link to this map before separating the layout.');
 }
 const affectedMaps=(project.maps||[]).filter(m=>m.sourceCanvasBinding&&affected.has(m.sourceCanvasBinding.name));
 if(affectedMaps.some(m=>m.sourceCanvasBinding.stateId))fail('Export the map’s alternate state before separating its layout.');
 for(const m of affectedMaps)sourceCanvasBlockWords(files,m,project,settings,undefined,before);
 let next={...settings,sourceIndependentLayouts:[...(settings.sourceIndependentLayouts||[]),plan]};
 const after=applySourceIndependentLayouts(originalF,next);
 next.mapEdits=(settings.mapEdits||[]).map(e=>{
  if(!affected.has(e.name))return e;
  const old=sourceMapView(before,e.name),v=sourceMapView(after,e.name);
  if(old.id!==e.id||old.layout!==e.layout||old.blockdata!==e.blockdata||!same(old.owners,e.owners)||!same(old.blocks,v.blocks))fail('Queued event binding changed. Review it first.');
  return {...e,layout:v.layout,blockdata:v.blockdata,owners:[...v.owners]};
 });
 applySourceMapEdits(originalF,next);
 const bindings=affectedMaps.map(m=>{
  const b=structuredClone(m.sourceCanvasBinding),v=sourceMapView(after,b.name);
  if(v.width!==m.width||v.height!==m.height||!same(b.original,v.blocks))fail('Original map geometry changed during layout separation.');
  b.layout=v.layout;b.blockdata=v.blockdata;if(v.owners.length>1)b.sharedOwners=[...v.owners];else delete b.sharedOwners;
  if(b.name===plan.name)b.independentQueued=true;
  b.movementMetadata=movementMetadata(catalogue(files,next,b.name,after),b.drawn);
  b.eventPins=nativeCanvasEventPinsFromView(v,next,after);
  return {id:m.id,binding:b};
 });
 return {settings:next,bindings,plan};
}
