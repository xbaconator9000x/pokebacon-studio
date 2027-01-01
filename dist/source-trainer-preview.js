// One preview of the exact source map and its matching editable map copy.
// The overlay is an authoring aid, not a simulation of trainer_see.c.
import {blockCollision,blockElevation,blockMetatile,sourceMapArtwork,sourceMapView,sourceMapWalkingCatalogue} from './decomp-project.js';
import {sourceText} from './source-archive.js';
import {createMovementQuery} from './world-model.js';
import {ledgeAt,waterAt} from './field-model.js';
const DIRECTION={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]};
const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const key=(x,y)=>x+','+y;
const contains=(v,x,y)=>integer(x,0,v.width-1)&&integer(y,0,v.height-1);
export function trainerPreviewMap(files,view,project,preferredId){
 let groups;const matches=(project.maps||[]).filter(m=>{
  if(m.width!==view.width||m.height!==view.height)return false;
  if(m.sourceImport)return m.sourceImport.name===view.name&&m.sourceImport.primary===view.primaryTileset&&m.sourceImport.secondary===view.secondaryTileset;
  const r=m.rom;if(!r||r.isCopy||r.key!==r.bank+'.'+r.index||!integer(r.bank,0,255)||!integer(r.index,0,255)||r.originalWidth!==view.width||r.originalHeight!==view.height||!Array.isArray(r.originalBlocks)||r.originalBlocks.length!==view.blocks.length)return false;
  groups??=JSON.parse(sourceText(files.get('data/maps/map_groups.json')));
  return groups[groups.group_order[r.bank]]?.[r.index]===view.name&&r.originalBlocks.every((b,i)=>b===view.blocks[i]);
 });
 return matches.find(m=>m.id===preferredId)||(matches.length===1?matches[0]:null);
}
export function trainerSightEndpoint(origin,end){
 if(!Number.isInteger(end.x)||!Number.isInteger(end.y)||!Number.isInteger(origin.x)||!Number.isInteger(origin.y))throw Error('Select a valid map tile.');
 const dx=end.x-origin.x,dy=end.y-origin.y;
 if(dx&&dy)throw Error('Native trainer sight is a straight row or column, not diagonal.');
 const sight=Math.abs(dx)+Math.abs(dy);
 if(sight>3)throw Error('This reviewed trainer profile permits at most 3 sight tiles.');
 return {facing:sight===0?origin.facing:dx<0?'left':dx>0?'right':dy<0?'up':'down',sight};
}
export function trainerPreviewOccupancy(view,canvasMap,draft,queued=[],editIndex=null){
 const converted=e=>draft.convert&&e.list==='object_events'&&e.index===draft.convert.index&&e.identity===draft.convert.identity&&e.x===draft.x&&e.y===draft.y;
 const convertedMarker=m=>draft.convert&&m.rom?.type==='npc'&&m.rom.index===draft.convert.index&&m.x===draft.x&&m.y===draft.y&&view.events.some(converted);
 const native=new Set(view.events.filter(e=>!converted(e)).map(e=>key(e.x,e.y)));
 const pending=new Set(queued.filter((e,i)=>i!==editIndex&&e.map===view.name).flatMap(e=>[key(e.x,e.y),...(e.partner?[key(e.partner.x,e.partner.y)]:[])]));
 const markers=(canvasMap?.markers||[]).filter(m=>!convertedMarker(m)),local=new Set(markers.map(e=>key(e.x,e.y)));
 const fields=new Map((canvasMap?.fieldObjects||[]).map(e=>[key(e.x,e.y),e]));
 // Exempt precisely the NPC being converted, not all objects at its location.
 const query=canvasMap?createMovementQuery(markers.length===canvasMap.markers.length?canvasMap:{...canvasMap,markers},{ignoreFieldObjects:true}):null;
 return {native,pending,local,fields,query};
}
export function trainerPreviewCell(view,catalogue,canvasMap,occupied,x,y){
 if(!contains(view,x,y))return {blocked:true,reason:'Outside map'};
 const id=key(x,y),word=view.blocks[y*view.width+x],r=catalogue?.get(blockMetatile(word)),movement=occupied.query?.(x,y),ledge=canvasMap?ledgeAt(canvasMap,x,y):null;
 const field=occupied.fields.get(id),sourceEvent=occupied.native.has(id),queuedTrainer=occupied.pending.has(id),localEvent=occupied.local.has(id);
 let reason=null;
 if(field)reason=field.name||'HM field object ('+field.kind+')';
 else if(ledge)reason='Ledge ('+ledge+')';
 else if(localEvent)reason='Edited map event';
 else if(queuedTrainer)reason='Queued trainer';
 else if(sourceEvent)reason='Native event';
 else if(movement&&(movement.collision!==0||movement.elevation!==3||waterAt(canvasMap,x,y)||movement.mode.startsWith('ledge_')))reason='Edited map tile is not ordinary elevation-3 ground';
 else if(blockCollision(word)!==0||blockElevation(word)!==3)reason='Original source collision/elevation';
 else if(!r||!(r.behavior===0||(r.label==='MB_FRLG_CAVE'&&r.behavior===8&&r.encounter===1)))reason='Native behaviour not reviewed for ordinary trainer approach';
 return {blocked:reason!==null,reason,field,ledge,occupied:sourceEvent||queuedTrainer||localEvent};
}
export function trainerPreviewPath(view,draft,cell){
 if(!contains(view,draft.x,draft.y)||!Object.hasOwn(DIRECTION,draft.facing)||!integer(draft.sight,0,3))return [];
 const [dx,dy]=DIRECTION[draft.facing];
 return Array.from({length:Math.max(1,draft.sight)+1},(_,i)=>{const x=draft.x+i*dx,y=draft.y+i*dy;return {x,y,origin:i===0,approach:i>draft.sight,...cell(x,y)};});
}
function renderNativeArtwork(view,art,k){
 const c=document.createElement('canvas');c.width=view.width*k;c.height=view.height*k;const g=c.getContext('2d');g.imageSmoothingEnabled=false;
 const tiles=new Map();
 for(const [id,pixels] of art){const cv=document.createElement('canvas');cv.width=cv.height=16;const ctx=cv.getContext('2d'),data=ctx.createImageData(16,16);data.data.set(pixels);ctx.putImageData(data,0,0);tiles.set(id,cv);}
 view.blocks.forEach((b,i)=>{const x=i%view.width*k,y=Math.floor(i/view.width)*k,tile=tiles.get(blockMetatile(b));if(tile)g.drawImage(tile,x,y,k,k);else{g.fillStyle=blockCollision(b)?'#455568':'#b8d9a8';g.fillRect(x,y,k,k);}});
 for(const tile of tiles.values())tile.width=tile.height=0;
 return c;
}
const ARROWS={south:'↓',north:'↑',west:'←',east:'→'};
// Bind controls once per workshop. All drawing is read-only; only the exposed
// position/facing/range draft fields change when a valid map tile is tapped.
export function mountTrainerPreview({api,files,settings,content,getDraft,getEditIndex,getTarget=()=> 'primary',onPick}){
 const $=id=>content.querySelector('#'+id),c=$('placementGrid'),hint=$('placementGridHint'),modeButton=$('placementDrawSight'),showRules=$('placementWalkability');
 const ctx=c.getContext('2d');let mode='position',data=null,renderId=0,notice='',base=null;
 function setMode(next){mode=next;notice='';modeButton.setAttribute('aria-pressed',String(mode==='sight'));modeButton.textContent=mode==='sight'?'Draw sightline: on':'Draw sightline on map';redraw();if(mode==='sight')c.scrollIntoView({block:'center',inline:'nearest'});}
 modeButton.onclick=()=>setMode(mode==='sight'?'position':'sight');showRules.onchange=redraw;
 function model(){
  const draft=getDraft(),map=api.map?.(),preferred=map?.id??api.project().activeMapId;
  if(!data||data.view.name!==draft.map||data.preferred!==preferred||data.canvasMap&&!api.project().maps.includes(data.canvasMap)){
   if(base?.canvas){base.canvas.width=base.canvas.height=0;}base=null;
   const view=sourceMapView(files,draft.map),catalogue=sourceMapWalkingCatalogue(files,draft.map),canvasMap=trainerPreviewMap(files,view,api.project(),preferred),k=Math.max(4,Math.min(24,Math.max(12,Math.floor(350/view.width)),Math.floor(4096/Math.max(view.width,view.height))));
   data={view,catalogue,canvasMap,k,preferred};
   c.width=view.width*k;c.height=view.height*k;c.style.width=c.width+'px';c.style.height=c.height+'px';c.style.imageRendering='pixelated';c.style.display='block';c.style.margin='0 auto';const viewport=c.parentElement;viewport.scrollLeft=Math.max(0,(draft.x+.5)*k-viewport.clientWidth/2);viewport.scrollTop=Math.max(0,(draft.y+.5)*k-viewport.clientHeight/2);
   const seq=++renderId,current=data;
   const load=async()=>{try{
    const image=canvasMap&&api.trainerMapArtwork?await api.trainerMapArtwork(canvasMap,c.width,c.height):renderNativeArtwork(view,await sourceMapArtwork(files,view.name,[...new Set(view.blocks.map(blockMetatile))],{allowUnavailable:true}),k);
    if(seq!==renderId||data!==current||!c.isConnected){image.width=image.height=0;return;}
    base={canvas:image,label:canvasMap?'Edited map artwork':'Original source artwork'};redraw();
   }catch(e){if(seq===renderId&&c.isConnected){base={label:'Artwork unavailable; collision grid only'};redraw();}}};
   void load();
  }
  const {view,catalogue,canvasMap}=data,occ=trainerPreviewOccupancy(view,canvasMap,draft,settings.sourceTrainerPlacements?.entries||[],getEditIndex());
  const cell=(x,y)=>trainerPreviewCell(view,catalogue,canvasMap,occ,x,y);
  // Neither sprite may occupy the other sprite's approach. The native
  // writer still validates the pair and all source script constraints.
  const pairedCell=other=>(x,y)=>other&&x===other.x&&y===other.y?{...cell(x,y),blocked:true,reason:'Other trainer sprite',occupied:true}:cell(x,y);
  const firstCell=pairedCell(draft.partner),secondCell=pairedCell(draft);
  const target=getTarget()==='partner'&&draft.partner?'partner':'primary';
  return {...data,cell,target,targetCell:target==='partner'?secondCell:firstCell,path:trainerPreviewPath(view,draft,firstCell),partnerPath:draft.partner?trainerPreviewPath(view,draft.partner,secondCell):[]};
 }
 function redraw(){try{
  const {view,canvasMap,k,cell,path,partnerPath,target}=model();ctx.clearRect(0,0,c.width,c.height);ctx.imageSmoothingEnabled=false;
  if(base?.canvas)ctx.drawImage(base.canvas,0,0,c.width,c.height);
  for(let y=0;y<view.height;y++)for(let x=0;x<view.width;x++){
   const status=cell(x,y),px=x*k,py=y*k;
   if(!base?.canvas){ctx.fillStyle=status.blocked?'#455568':'#b8d9a8';ctx.fillRect(px,py,k-1,k-1);}
   if(showRules.checked&&status.blocked&&!status.occupied&&!status.field&&!status.ledge){ctx.fillStyle='#171e3655';ctx.fillRect(px,py,k,k);}
   if(status.occupied||status.field){ctx.strokeStyle='#ffb64d';ctx.lineWidth=1;ctx.strokeRect(px+.5,py+.5,k-1,k-1);}
   if(status.field||status.ledge){const glyph=status.field?'H':ARROWS[status.ledge]||'↔';ctx.fillStyle='#ffe5a0';ctx.font='bold '+Math.max(5,Math.min(k-1,11))+'px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.strokeStyle='#24202b';ctx.lineWidth=2;ctx.strokeText(glyph,px+k/2,py+k/2);ctx.fillText(glyph,px+k/2,py+k/2);}
  }
  function drawPath(points,partner){for(const p of points){if(!contains(view,p.x,p.y))continue;const x=p.x*k,y=p.y*k;ctx.fillStyle=p.blocked?'#e3484c77':partner?(p.origin?'#6425c888':'#b366ff77'):(p.origin?'#2b63e588':'#e94a6477');ctx.fillRect(x,y,k,k);ctx.strokeStyle=p.blocked?'#ff504d':partner?(p.origin?'#dabdff':p.approach?'#f1dca9':'#d4a3ff'):(p.origin?'#b5ceff':p.approach?'#f1dca9':'#ff9cac');ctx.lineWidth=2;ctx.strokeRect(x+1,y+1,k-2,k-2);}}
  drawPath(path,false);drawPath(partnerPath,true);
  const ownBad=path.find(p=>p.blocked),partnerBad=partnerPath.find(p=>p.blocked),bad=ownBad||partnerBad;
  const targetName=target==='partner'?'second trainer':'trainer';
  hint.textContent=(notice?notice+' ':'')+(base?.label||'Loading map artwork…')+(canvasMap?' and edited HM objects, ledges and rules.':' · no matching editable map is open.')+' Blue: trainer. Pink: sight. '+(partnerPath.length?'Purple: second trainer and sight. ':'')+'Amber: occupied/HM/ledge. Red: blocked sight or approach. '+(mode==='sight'?'Tap a straight endpoint up to 3 tiles away. Tap the '+targetName+' for sight 0.':'Tap an empty tile to place the '+targetName+'.')+(bad?' Blocked: '+(ownBad?'':'Partner ')+bad.x+','+bad.y+' · '+bad.reason+'.':'')+' Native source validation still runs when queued.';
  c.dataset.previewMap=canvasMap?.id||'';c.dataset.previewArtwork=base?.label||'loading';c.dataset.previewBlocked=bad?bad.reason:'';c.dataset.previewPartnerBlocked=partnerBad?partnerBad.reason:'';c.dataset.previewTarget=target;
 }catch(e){hint.textContent='Map preview unavailable: '+e.message;}}
 c.onclick=ev=>{try{
  const {view,target,targetCell}=model(),r=c.getBoundingClientRect(),x=Math.floor((ev.clientX-r.left)*view.width/r.width),y=Math.floor((ev.clientY-r.top)*view.height/r.height);
  if(!contains(view,x,y))return;
  const draft=getDraft();notice='';
  if(mode==='sight')onPick(trainerSightEndpoint(target==='partner'?draft.partner:draft,{x,y}),target);else if(target==='partner'||!draft.convert){const p=targetCell(x,y);if(p.blocked)throw Error('Cannot place here: '+p.reason+'.');onPick({x,y},target);}
  redraw();
 }catch(e){notice=e.message;redraw();}};
 function assertApproach(){const v=model(),ownBad=v.path.find(p=>p.blocked),partnerBad=v.partnerPath.find(p=>p.blocked),bad=ownBad||partnerBad;if(bad)throw Error((ownBad?'Trainer':'Partner trainer')+' or approach tile '+bad.x+','+bad.y+': '+bad.reason+'.');}
 return {draw:redraw,assertApproach,reset:()=>setMode('position')};
}
