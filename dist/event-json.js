import {validatePortablePickup} from './portable-pickup.js';
import {validateMugshot} from './dialogue-mugshot.js';
// Portable authored events. Never import native script pointers, patch metadata,
// ROM-local object identities, raw native flags or save owner/slot assignments.
import {inBounds,uid} from './model.js';
import {addQuestFlag} from './quest-model.js';
import {validateEvent} from './event-model.js';
import {prepareScene,sceneIssues,sceneCells} from './authoring-model.js';
import {movementAt,portalAt,wrapDialogue} from './world-model.js';

export const EVENT_JSON_FORMAT='pokebacon-event';
export const MAX_EVENT_JSON_BYTES=256000;
const fail=m=>{throw Error(m);};
const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&[Object.prototype,null].includes(Object.getPrototypeOf(v));
const keys=(v,allowed,where)=>{if(!plain(v))fail(where+' must be an object.');for(const k of Object.keys(v))if(!allowed.includes(k))fail(where+': unsupported field '+k+'.');};
const str=(v,min,max,where)=>{if(typeof v!=='string'||v.length<min||v.length>max||(min&&!v.trim()))fail(where+' must be a string of '+min+'–'+max+' characters.');return v;};
const integer=(v,min,max,where)=>{if(!Number.isInteger(v)||v<min||v>max)fail(where+' must be an integer from '+min+' to '+max+'.');return v;};
const one=(v,values,where)=>{if(!values.includes(v))fail(where+' is unsupported.');return v;};
const bool=(v,where)=>{if(typeof v!=='boolean')fail(where+' must be true or false.');return v;};
const array=(v,min,max,where)=>{if(!Array.isArray(v)||v.length<min||v.length>max)fail(where+' needs '+min+'–'+max+' records.');return v;};
const id=(v,w)=>str(v,1,120,w);
const text=(v,w)=>{str(v,1,4000,w);wrapDialogue(v);return v;};
const opt=(f)=>(v,w)=>v===undefined?undefined:f(v,w);
const num=(a,b)=>(v,w)=>integer(v,a,b,w);
const choice=(...v)=>(a,w)=>one(a,v,w);
const direction=choice('up','down','left','right');
const operation=choice('give','take');
const ref=(list)=>(v,w)=>{id(v,w);if(!list.some(x=>x.id===v))fail(w+' references a missing project record: '+v+'.');return v;};
const field=(out,src,k,check,where)=>{const v=check(src[k],where+' / '+k);if(v!==undefined)out[k]=v;};
function fields(value,shape,where,extra=[]){
 keys(value,[...Object.keys(shape),...extra],where);const out={};
 for(const [k,check]of Object.entries(shape))field(out,value,k,check,where);return out;
}
const point=(v,w)=>fields(v,{x:num(0,255),y:num(0,255)},w);
const seqBase={
 say:{text},wait:{frames:num(1,36000)},move:{actor:choice('player'),direction,distance:num(1,32)},
 choice:{text},item:{operation,itemId:num(1,4095),quantity:num(1,999),notify:opt(bool)},
 trade:{fromItemId:num(1,4095),fromQuantity:num(1,999),toItemId:num(1,4095),toQuantity:num(1,999),notify:opt(bool)},
 money:{operation,amount:num(0,999999)},heal:{},
 battle:{trainerId:num(1,4095),intro:opt(text),defeat:opt(text)},
 giveMon:{species:num(1,8191),level:num(1,100),itemId:opt(num(0,4095))},
 sound:{soundId:num(0,1023)},music:{songId:num(0,65535)},fade:{mode:num(0,3)},portrait:{species:num(1,8191)}
};
function makeChecker(project,map,flagRef,{exporting=false}={}){
 const a=project.authoring||{},mapRef=ref(project.maps),markerRef=ref(map.markers),gateRef=ref(map.gates||[]),fieldRef=ref(map.fieldObjects||[]),varRef=ref(a.variables||[]),eventRef=ref(project.maps.flatMap(m=>m.markers)),dialogueRef=ref(a.dialogues||[]),itemRef=ref(a.items||[]),musicRef=ref(a.music||[]);
 const resolveMap=(v,w)=>{
  if(plain(v)){keys(v,['name'],w);const name=str(v.name,1,120,w);const found=project.maps.filter(m=>m.name===name);if(found.length!==1)fail(w+' needs a unique existing map named '+name+'.');return found[0].id;}
  return mapRef(v,w);
 };
 const dest=(v,w)=>{const out=fields(v,{mapId:resolveMap,x:num(0,127),y:num(0,127)},w);if(!inBounds(project.maps.find(m=>m.id===out.mapId),out.x,out.y))fail(w+' is outside the map.');return out;};
 const actor=(v,w)=>{if(v==='player')return v;const k=markerRef(v,w);if(!map.markers.some(n=>n.id===k&&(n.npc||n.rom?.type==='npc')))fail(w+' needs a placed NPC; self/NPC appearance is not in this format.');return k;};
 const mugshot=opt((v,w)=>{const out=fields(v,{groupId:id,frame:num(0,4),side:choice('left','right')},w);validateMugshot(project,out);return out;});
 const stock=(v,w,scene)=>array(v,1,50,w).map(i=>typeof i==='string'&&scene?itemRef(i,w):integer(i,1,4095,w));
 const hmShape={effect:choice('flash','strength','rocksmash','cut'),targetId:opt(fieldRef),requireHM:opt(bool)};
 const condition=(c,w,scene)=>{
  if(!plain(c))fail(w+' must be an object.');
  let shape;
  if(c.kind==='item')shape={itemId:scene?opt(num(1,4095)):num(1,4095),quantity:num(1,999),...(scene?{itemRef:opt((v,w)=>v===''?undefined:itemRef(v,w))}:{})};
  else if(c.kind==='money')shape={amount:num(0,999999)};
  else if(c.kind==='badge')shape={badge:num(1,8)};
  else if(!scene&&c.kind==='quest')shape={questId:flagRef,value:opt(bool)};
  else if(scene&&c.kind==='flag')shape={flagId:flagRef,value:opt(bool)};
  else if(scene&&c.kind==='event')shape={eventId:eventRef,value:opt(bool)};
  else if(scene&&c.kind==='visited')shape={mapId:resolveMap,value:opt(bool)};
  else if(scene&&['option','variable'].includes(c.kind))shape={variableId:varRef,operator:choice('eq','ne','lt','le','gt','ge'),value:num(0,65535)};
  else if(scene&&c.kind==='hm')shape={hm:choice('cut','fly','surf','strength','flash','rocksmash','waterfall','dive')};
  else fail(w+' has an unsupported condition kind.');
  const result=fields(c,{kind:choice(c.kind),...shape,...(!scene?{failText:opt((v,w)=>v===''?'':text(v,w))}:{})},w);
  if(result.kind==='item'&&!result.itemRef&&!result.itemId)fail(w+' needs an item.');
  return result;
 };
 const conditions=(v,w)=>array(v,0,32,w).map((c,i)=>condition(c,w+' '+(i+1),true));
 let total=0;
 const steps=(list,w,scene,depth=0,min=0)=>{
  if(depth>8)fail(w+' is nested too deeply.');
  return array(list,min,scene?256:64,w).map((s,i)=>{
   if(++total>(scene?256:64))fail('The event has too many actions.');
   const at=w+' / '+(i+1);if(!plain(s)||typeof s.type!=='string')fail(at+' needs an action type.');
   const type=s.type,branch=(v,w)=>steps(v,w,true,depth+1);
   let shape=Object.hasOwn(seqBase,type)?seqBase[type]:null;
   if(type==='warp')shape={to:dest};
   if(type==='gate')shape={gateId:gateRef};
   if(type==='hm')shape=hmShape;
   if(type==='shop')shape={items:(v,w)=>stock(v,w,scene)};
   if(!scene&&type==='condition'){const {type:_,...c}=s;return {type,...condition(c,at,false)};}
   if(!scene&&type==='quest')shape={questId:flagRef,value:bool};
   if(scene){
    if(type==='move')shape=null;
    if(type==='say')shape={text:opt(text),mugshot,dialogueId:opt(dialogueRef),fit:opt(bool),scroll:opt(bool),messageType:opt(choice(4,6))};
    if(type==='choice')shape={text:opt(text),dialogueId:opt(dialogueRef),yes:branch,no:branch};
    if(type==='answers')shape={text:opt(text),dialogueId:opt(dialogueRef),allowCancel:opt(bool),cancel:opt(branch),choices:(v,w)=>array(v,2,4,w).map((c,i)=>({...fields(c,{id:opt(id),label:(v,w)=>str(v,1,24,w),steps:branch},w+' '+(i+1)),id:exporting?(c.id||uid()):uid()}))};
    if(type==='if')shape={conditions,then:branch,else:branch};
    if(type==='flag')shape={flagId:flagRef,value:bool};
    if(['set','add'].includes(type))shape={variableId:varRef,value:num(-65535,65535)};
    if(type==='path')shape={actorId:actor,points:(v,w)=>array(v,2,257,w).map((p,i)=>{const q=point(p,w+' '+(i+1));if(!inBounds(map,q.x,q.y))fail(w+' is outside the map.');return q;}),speed:choice('walk','run'),wait:opt(bool)};
    if(type==='face')shape={actorId:actor,direction};
    if(type==='emote')shape={actorId:actor,direction,emotion:choice('exclaim','question','happy','shock','fear')};
    if(type==='visible')shape={actorId:actor,visible:bool};
    if(type==='item')shape={...seqBase.item,itemId:opt(num(1,4095)),itemRef:opt((v,w)=>v===''?undefined:itemRef(v,w))};
    if(type==='music')shape={songId:opt(num(0,65535)),trackId:opt((v,w)=>v===''?undefined:musicRef(v,w))};
    if(type==='cry')shape={species:num(1,8191),wait:opt(bool)};
    if(type==='sound')shape={...seqBase.sound,wait:opt(bool)};
    if(['stop','abort'].includes(type))shape={};
   }
   if(!shape)fail(at+': unsupported or ROM-specific action '+type+'.');
   const out=fields(s,{type:choice(type),...(scene?{id:opt(id)}:{}),...shape,...(type==='say'?{mugshot}: {})},at);
   if(scene)out.id=exporting?(out.id||uid()):uid();
   if(['say','choice','answers'].includes(type)&&!out.text&&!out.dialogueId)fail(at+' needs dialogue.');
   if(type==='if'&&!out.conditions.length)fail(at+' needs at least one condition.');
   if(type==='item'&&!out.itemId&&!out.itemRef)fail(at+' needs an item.');
   if(type==='music'&&!out.trackId&&out.songId===undefined)fail(at+' needs a track.');
   if(type==='trade'&&out.fromItemId===out.toItemId)fail(at+' needs two distinct items.');
   if(type==='hm'&&['cut','rocksmash'].includes(out.effect)&&!map.fieldObjects?.some(o=>o.id===out.targetId&&o.kind===out.effect))fail(at+' needs a matching field object.');
   return out;
  });
 };
 return {runtime(r){
  if(!plain(r))fail('Event runtime must be an object.');
  const common={action:choice(r.action),trigger:(v,w)=>one(v??'interact',['interact','step'],w),enabled:opt(bool),blocksMovement:opt(bool)};
  if(r.action==='pickup'){const out=structuredClone(r);validatePortablePickup(out);if(out.pickup.binding)fail('Native pickup bindings are not portable.');if(Object.keys(out).some(k=>!['action','trigger','enabled','blocksMovement','itemAppearance','pickup'].includes(k)))fail('Unknown pickup runtime fields.');return out;}
  if(r.action==='sequence'||r.action==='dialogue'){
   const out=fields(r,r.action==='dialogue'?{...common,text}:{...common,steps:(v,w)=>steps(v,w,false,0,1),once:opt(bool),repeatText:opt((v,w)=>v===''?'':text(v,w)),itemAppearance:opt(choice('visible','hidden'))},'Runtime');
   if(out.action==='dialogue'){out.action='sequence';out.steps=[{type:'say',text:out.text}];delete out.text;}
   return out;
  }
  if(r.action!=='scene')fail('Choose sequence, dialogue or scene.');
  const out=fields(r,{...common,trigger:choice('interact','step','radius','area','enter'),repeat:choice('once','always'),conditions:opt(conditions),steps:(v,w)=>steps(v,w,true),repeatSteps:opt((v,w)=>steps(v,w,true)),pages:opt((v,w)=>array(v,1,16,w).map((p,i)=>({...fields(p,{id:opt(id),name:(v,w)=>str(v,1,120,w),enabled:opt(bool),conditions,steps:(v,w)=>steps(v,w,true,0,1)},w+' '+(i+1)),id:exporting?(p.id||uid()):uid()}))),radius:opt(num(1,8)),area:opt((v,w)=>fields(v,{x:num(0,255),y:num(0,255),width:num(1,256),height:num(1,256)},w)),failText:opt((v,w)=>v===''?'':text(v,w)),counterId:opt(varRef)},'Runtime');
  if(out.pages&&out.steps.length)fail('Keep flat scene steps empty when using event pages.');
  if(!out.pages&&!out.steps.length)fail('A scene needs at least one action.');
  if(out.trigger==='radius'&&!out.radius)fail('Choose a radius.');
  if(out.trigger==='area'&&(!out.area||!inBounds(map,out.area.x,out.area.y)||!inBounds(map,out.area.x+out.area.width-1,out.area.y+out.area.height-1)))fail('Draw an area entirely inside the destination map.');
  return out;
 }};
}
export function parseEventJSON(source){
 if(typeof source!=='string'||new TextEncoder().encode(source).length>MAX_EVENT_JSON_BYTES)fail('Choose event JSON under 256 KB.');
 let pack;try{pack=JSON.parse(source);}catch{fail('The event JSON is malformed.');}
 keys(pack,['format','version','event','flags','placement'],'Event package');
 if(pack.format!==EVENT_JSON_FORMAT||pack.version!==1)fail('Choose a PokéBacon event JSON version 1.');
 keys(pack.event,['title','runtime'],'Event');
 str(pack.event.title,1,120,'Event name');
 if(pack.placement!==undefined)fields(pack.placement,{mapName:(v,w)=>str(v,1,120,w),x:num(0,255),y:num(0,255)},'Placement');
 const known=new Set();for(const f of array(pack.flags??[],0,128,'Flags')){
  fields(f,{id,name:(v,w)=>str(v,1,80,w)},'Flag');if(known.has(f.id))fail('Duplicate flag reference.');known.add(f.id);
 }
 return pack;
}
export function planEventImport(project,source,{mapId,x,y}){
 const pack=parseEventJSON(source),map=project.maps.find(m=>m.id===mapId);
 if(!map||!inBounds(map,x,y))fail('Choose a tile inside a destination map.');
 if(map.markers.length>=5000)fail('This map already has 5,000 markers.');
 const nativeCells=Object.values(map.rom?.events||{}).flatMap(v=>Array.isArray(v)?v:[]).filter(e=>Number.isInteger(e?.x)&&Number.isInteger(e?.y));
 if(map.markers.some(n=>n.x===x&&n.y===y)||nativeCells.some(e=>e.x===x&&e.y===y))fail('That tile already has a marker or native event. Choose another tile so existing events are preserved.');
 // Stage only state prepareScene can mutate. Never change the caller until commit.
 const staged={...project,questFlags:structuredClone(project.questFlags||[]),authoring:project.authoring?structuredClone(project.authoring):undefined};
 const flags=new Map((pack.flags||[]).map(q=>[q.id,q.name])),resolved=new Map(),created=[];
 const flagRef=(v,w)=>{
  id(v,w);if(resolved.has(v))return resolved.get(v);const name=flags.get(v),exact=staged.questFlags.find(q=>q.id===v&&!q.hidden);
  if(exact){if(name&&exact.name!==name)fail(w+' flag ID matches a different name.');resolved.set(v,exact.id);return exact.id;}
  if(!name)fail(w+' needs an existing named flag or a flags definition.');
  const same=staged.questFlags.filter(q=>!q.hidden&&q.name===name);if(same.length>1)fail(w+' has an ambiguous named flag.');
  const q=same[0]||addQuestFlag(staged,name);if(!same.length)created.push(name);
  resolved.set(v,q.id);return q.id;
 };
 const runtime=makeChecker(staged,map,flagRef).runtime(pack.event.runtime),n={id:uid(),kind:'event',title:pack.event.title,x,y,text:'',runtime};
 runtime.enabled??=true;runtime.blocksMovement??=false;
 if(runtime.trigger!=='interact'&&runtime.blocksMovement)fail('Only A-interaction events may block movement.');
 if(runtime.enabled&&['step','area','radius'].includes(runtime.trigger)){
  const cells=runtime.action==='scene'?sceneCells(n,map):[{x,y}];
  if(cells.length>200)fail('Use an area of at most 200 tiles for native coordinate events.');
  const proposed=new Set(cells.map(c=>c.x+','+c.y));
  if(nativeCells.some(e=>proposed.has(e.x+','+e.y)))fail('Trigger overlaps an existing native event.');
  for(const m of map.markers)if(m.runtime?.enabled!==false&&['step','area','radius'].includes(m.runtime?.trigger)){
   const oldCells=m.runtime.action==='scene'?sceneCells(m,map):[{x:m.x,y:m.y}];
   if(oldCells.some(c=>proposed.has(c.x+','+c.y)))fail('Trigger overlaps an existing step, radius or area event.');
  }
  for(const c of cells){
   const movement=movementAt(map,c.x,c.y);
   if(portalAt(project,map.id,c.x,c.y)||movement.collision||movement.fieldObject)fail('Trigger overlaps a portal or blocked tile.');
  }
 }
 if(runtime.action==='scene'){
  const issues=sceneIssues(n,staged,map,{native:true,allowPreviewMugshots:true});if(issues.length)fail(issues[0].path+': '+issues[0].message);
  prepareScene(staged,n);
 }else{
  if(runtime.once){const q=addQuestFlag(staged,'Once: '+n.title);runtime.onceFlag=q.id;}
  delete runtime.once;
  validateEvent(n,staged,map);
 }
 n.text=(runtime.steps||[]).filter(s=>s.type==='say').map(s=>s.text||'').join('\n\n');
 return {n,mapId,created,questFlags:staged.questFlags,questToken:staged.questToken,authoring:staged.authoring};
}
export function importEventJSON(project,source,location){
 const plan=planEventImport(project,source,location);
 const map=project.maps.find(m=>m.id===plan.mapId);
 // All validation and save-bit allocation completed before any mutation.
 project.questFlags=plan.questFlags;if(plan.questToken!==undefined)project.questToken=plan.questToken;
 if(plan.authoring!==undefined)project.authoring=plan.authoring;
 map.markers.push(plan.n);
 return plan.n;
}
export function exportEventJSON(project,map,n){
 if(n.runtime?.nativeTrainerPlacement)fail('Save the full editable project JSON to retain the matching native trainer reservation.');
 if(!n.runtime||n.creatureGift)fail('Choose an authored event, not a ROM-specific creature form gift.');
 const runtime=structuredClone(n.runtime),flags=new Map();
 if(runtime.onceFlag){runtime.once=true;delete runtime.onceFlag;}
 delete runtime.completionFlag;delete runtime.areaActiveFlag;
 const flagRef=(v,w)=>{const q=project.questFlags?.find(q=>q.id===v&&!q.hidden);if(!q)fail(w+' is a native, hidden or missing flag.');flags.set(q.id,{id:q.id,name:q.name});return q.id;};
 // Export uses the same strict action validator; unsupported data is not silently lost.
 if(runtime.action==='pickup')delete runtime.pickup.binding;
 const clean=makeChecker(project,map,flagRef,{exporting:true}).runtime(runtime);
 const out={format:EVENT_JSON_FORMAT,version:1,event:{title:n.title,runtime:clean},flags:[...flags.values()],placement:{mapName:map.name,x:n.x,y:n.y}};
 const encoded=JSON.stringify(out,null,2);parseEventJSON(encoded);return encoded;
}
