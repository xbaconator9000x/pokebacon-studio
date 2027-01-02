import{MOVEMENT_VISUALS}from'./movement-visuals.js';
import{cellRenderIntent,createRenderIntentQuery}from'./render-intent.js';
import{nativeCellRule}from'./native-cell.js';
import {assertAssemblyEdit} from './native-assemblies.js';
import {nativeLayerType} from './native-priority.js';
import {sourceBlock} from './source-cells.js';
import{gateRule,validateGateMasks}from'./gate-cells.js';
import {validateEnvironment} from './map-environment.js';
export{gateBounds,gateInteractsAt,gateInteractionCells}from'./gate-cells.js';
import{LEDGES}from'./field-defs.js';
import{fieldAt,validateFields}from'./field-model.js';
import{validateEvent}from'./event-model.js';
import{inBounds,uid}from'./model.js';
import{automaticTileRule}from'./movement-defaults.js';
export const RULES=Object.fromEntries(Object.entries(MOVEMENT_VISUALS).filter(([id])=>id!=='grass'));
export function sourceWord(map,x,y){const i=y*map.width+x,b=map.sourceCanvasBinding;return sourceBlock(map,x,y)??(b?(map.movement?.[i]?b.initial?.[i]:b.original?.[i]):undefined)??0x3000;}
export function movementAt(map,x,y,{openGates=new Set(),fieldState=null,ignoreFieldObjects=false,objects=null,renderIntent=null}={}){
 if(!inBounds(map,x,y))return{mode:'block',collision:1,elevation:3};
 const i=y*map.width+x,manual=map.movement?.[i],rule=manual||automaticTileRule(map,x,y),word=sourceWord(map,x,y),mode=rule?.mode||'original',authoredManual=!!manual&&!manual.automatic&&manual.overrideObjects!==false;
 let collision=rule?.collision??(mode==='block'||mode==='berry'||mode.startsWith('ledge_')?1:['walk','behind','water'].includes(mode)?0:(word>>>10)&3),elevation=rule?.elevation??(mode==='berry'?3:mode==='water'?1:(word>>>12)&15),behind=mode==='behind',behavior=rule?.behavior??(mode.startsWith('ledge_')?LEDGES[mode.slice(6)]?.behavior:mode==='water'?0x10:mode==='berry'?0xa0:mode==='original'?null:0),objectRule=false,objectBlocked=false;const native=mode==='original'?nativeCellRule(map,x,y):null;behavior??=native?.behavior??null;let layerType=mode==='behind'?2:rule?.layerType??nativeLayerType(map,x,y);
 // Source canvas tiles are complete native metatiles; read behavior from the
 // current atlas cell, rather than the imported tile that was painted over.
 const binding=map.sourceCanvasBinding,sourceTile=map.layers.ground[i],tileId=binding&&sourceTile&&sourceTile.a===binding.atlasId&&sourceTile.size===16&&sourceTile.sx%16===0&&sourceTile.sy%16===0?sourceTile.sy/16*16+sourceTile.sx/16:null;
 const sourceMeta=binding?.movementMetadata?.[tileId];
 let encounterGrass, nativeRuleUnavailable=false;
 if(binding){
  const defaultRule=manual?.sourceInitial||!manual,requested=defaultRule?undefined:manual?.behavior;
  const base=manual?binding.initial?.[i]:binding.original?.[i];
  if(Number.isInteger(base)){if(defaultRule){collision=(base>>>10)&3;elevation=base>>>12;}else if(manual.elevation===undefined)elevation=base>>>12;}
  behavior=requested===undefined?sourceMeta?.behavior??null:requested;
  layerType=mode==='behind'?2:sourceMeta?.layer??null;
  encounterGrass=sourceMeta?.grass===true;
  if(requested===2){encounterGrass=sourceMeta?.grassVariant!==null&&sourceMeta?.grassVariant!==undefined;nativeRuleUnavailable=!encounterGrass;}
  else if(requested!==undefined&&requested!==sourceMeta?.behavior){encounterGrass=false;nativeRuleUnavailable=true;}
  if(!defaultRule&&(!['walk','block','behind'].includes(mode)||mode==='behind'&&sourceMeta?.foregroundVariant==null))nativeRuleUnavailable=true;
 }
 for(const o of objects||map.objects){if(x<o.x||y<o.y||x>=o.x+o.w||y>=o.y+o.h||!o.collisionChoice||o.collisionChoice==='keep')continue;let solid=false,foreground=false;
  if(o.collisionChoice==='mask'){const value=o.collisionMask?.[Math.floor(y-o.y)]?.[Math.floor(x-o.x)];if(value===null||value===undefined)continue;solid=value===1;foreground=value===2||o.collisionMaskVersion!==2&&!!o.building&&!solid&&y<o.y+o.h-1;}
  if(o.collisionChoice==='solid')solid=true;
  if(o.collisionChoice==='base'){const e=o.building?.entrance,door=e&&x===o.x+e.x&&y===o.y+e.y;solid=y>=Math.ceil(o.y+o.h)-1&&!door;foreground=!solid&&!door;}
  if(o.collisionChoice==='behind')foreground=true;
  if(o.collisionChoice==='building'){const e=o.building?.entrance;solid=!(e&&x===o.x+e.x&&y===o.y+e.y);}
  if(o.collisionChoice==='footprint'){const f=o.footprint||{x:0,y:o.h-1,w:o.w,h:1},e=o.building?.entrance,door=e&&x===o.x+e.x&&y===o.y+e.y;solid=!door&&x>=o.x+f.x&&x<o.x+f.x+f.w&&y>=o.y+f.y&&y<o.y+f.y+f.h;foreground=!solid&&!door;}
  objectRule=true;objectBlocked||=solid;behind||=foreground;
 }
 // A saved per-cell rule is authored data. Object defaults may only fill gaps.
 if(objectRule&&!authoredManual){collision=objectBlocked?1:0;behavior=0;}
 if(authoredManual)objectBlocked=false;
 for(const n of map.markers)if(!authoredManual&&n.runtime?.enabled!==false&&n.runtime?.blocksMovement&&n.x===x&&n.y===y){collision=1;behavior=0;}
 if(!authoredManual&&map.wallCells?.[i]){collision=1;behavior=0;}
 for(const gate of map.gates||[]){const r=gateRule(gate,x,y,openGates.has(gate.id)||gate.startOpen);if(!r)continue;behind||=r.behind;if(r.collision!==null){collision=r.collision;behavior=0;}}
 if(manual?.overrideObjects){collision=manual.collision??(mode==='block'||mode==='berry'||mode.startsWith('ledge_')?1:0);behind=mode==='behind';if(!binding)behavior=manual.behavior??(mode==='berry'?0xa0:mode==='water'?0x10:mode.startsWith('ledge_')?LEDGES[mode.slice(6)]?.behavior:0);objectBlocked=false;}
 const visual=renderIntent?renderIntent(x,y):cellRenderIntent(map,x,y);if(visual)behind=visual.foreground;const fieldObject=ignoreFieldObjects?null:fieldAt(map,x,y,fieldState);if(fieldObject||!ignoreFieldObjects&&map.markers.some(n=>{const p=fieldState?.actorPositions?.get(n.id)||n;return n.npc&&n.runtime?.enabled!==false&&!p.hidden&&p.x===x&&p.y===y;}))collision=1;return{mode,collision,elevation,behavior,...(binding?{encounterGrass,nativeRuleUnavailable}:{}),berrySoil:map.rom?.engine==='rse'&&behavior===0xa0,behind,objectBlocked,fieldObject,layerType:visual?.layerType??layerType,...(visual?{renderLocked:true,renderLayerType:visual.layerType}:{}),...(rule?.nativeAttribute!==undefined?{nativeAttribute:rule.nativeAttribute}:{}),...(rule?.exactArtwork||map.rom?.preserveExactArtwork?{exactArtwork:true}:{}),...(rule?.reuseNativeComposite||map.rom?.preserveExactArtwork?{reuseNativeComposite:true}:{}),nativeForeground:(map.rom?.metatileLayers||2)===2&&(visual?visual.foreground:layerType===0||layerType===2)};
}
export function setMovement(map,x,y,rule){if(!inBounds(map,x,y))return;assertAssemblyEdit(map,x,y);map.movement??=Array(map.width*map.height).fill(null);map.movement[y*map.width+x]=rule.mode==='original'?null:{...rule};}
export function createMovementQuery(map,options={}){
 const index=new Map(),empty=[],context={...options,renderIntent:createRenderIntentQuery(map)};
 for(const o of map.objects){if(!o.collisionChoice||o.collisionChoice==='keep')continue;for(let y=Math.max(0,Math.floor(o.y));y<Math.min(map.height,Math.ceil(o.y+o.h));y++)for(let x=Math.max(0,Math.floor(o.x));x<Math.min(map.width,Math.ceil(o.x+o.w));x++){const key=y*map.width+x;if(!index.has(key))index.set(key,[]);index.get(key).push(o);}}
 return (x,y)=>{context.objects=index.get(y*map.width+x)||empty;return movementAt(map,x,y,context);};
}
const N=[[0,-1,1],[1,0,2],[0,1,4],[-1,0,8]];
export function wallMask(map,x,y,id){let mask=0;for(const[dx,dy,bit]of N)if(inBounds(map,x+dx,y+dy)&&map.wallCells?.[(y+dy)*map.width+x+dx]?.styleId===id)mask|=bit;return mask;}
export function wallTile(map,x,y,style){let mask=wallMask(map,x,y,style.id);if(style.axis==='horizontal')mask&=10;const role=map.wallCells?.[y*map.width+x]?.role,v=style.roles?.[role]||style.variants[mask]||style.variants[0];return{assetId:style.assetId,sx:v.sx,sy:v.sy,sw:style.sw||16,sh:style.sh||16,x,y:y-(style.sh||16)/16+1,w:(style.sw||16)/16,h:(style.sh||16)/16};}
export function paintWall(map,x,y,style,erase=false){if(!inBounds(map,x,y))return;assertAssemblyEdit(map,x,y);map.wallCells??=Array(map.width*map.height).fill(null);map.wallCells[y*map.width+x]=erase?null:{styleId:style.id};}
export function addPortal(project,from,to,{twoWay=true,label='Portal',style='step'}={}){for(const end of[from,to]){const map=project.maps.find(m=>m.id===end.mapId);if(!map||!inBounds(map,end.x,end.y))throw Error('Choose a tile inside each map.');}if(from.mapId===to.mapId&&from.x===to.x&&from.y===to.y)throw Error('Choose two different portal tiles.');const link={id:uid(),from:{...from},to:{...to},kind:'warp',twoWay,label,runtime:{type:'portal',style}};project.links.push(link);return link;}
export function portalAt(project,mapId,x,y){for(const l of project.links){if(!l.runtime)continue;if(l.from.mapId===mapId&&l.from.x===x&&l.from.y===y)return{link:l,to:l.to};if(l.twoWay&&l.to.mapId===mapId&&l.to.x===x&&l.to.y===y)return{link:l,to:l.from};}return null;}
export function wrapDialogue(text,max=28){if(typeof text!=='string'||!text.trim())throw Error('Write the dialogue first.');if(text.length>4000)throw Error('Keep one interaction under 4,000 characters.');const paragraphs=text.replace(/\r/g,'').replace(/\\[nl]/g,'\n').replace(/\\p/g,'\n\n').split(/\n\n+/),pages=[];for(const paragraph of paragraphs){const lines=[];for(const line of paragraph.split('\n')){let current='';for(const word of line.split(/\s+/).filter(Boolean)){if(word.length>max)throw Error('A word is too wide for the dialogue box. Add a space or line break.');if(current&&(current+' '+word).length>max){lines.push(current);current=word;}else current=current?current+' '+word:word;}if(current)lines.push(current);}if(lines.length)pages.push(lines.map((line,i)=>(i===0?'':i===1?'\\n':'\\l')+line).join(''));}return pages.join('\\p').replace(/\$/g,'\\$');}
export function validateWorld(p,assetIds){validateFields(p,assetIds);const fail=s=>{throw Error(s);};for(const m of p.maps){validateEnvironment(m);for(const key of['movement','wallCells'])if(m[key]!==undefined&&(!Array.isArray(m[key])||m[key].length!==m.width*m.height))fail('The world-rule grid has invalid dimensions.');for(const r of m.movement||[])if(r&&(!RULES[r.mode]||r.mode==='berry'&&(r.collision!==undefined&&r.collision!==1||r.elevation!==undefined&&r.elevation!==3||r.behavior!==undefined&&r.behavior!==0xa0)||r.collision!==undefined&&(!Number.isInteger(r.collision)||r.collision<0||r.collision>3)||r.elevation!==undefined&&(!Number.isInteger(r.elevation)||r.elevation<0||r.elevation>15)||r.behavior!==undefined&&(!Number.isInteger(r.behavior)||r.behavior<0||r.behavior>511)))fail('A movement rule is invalid.');if(m.gates!==undefined&&(!Array.isArray(m.gates)||m.gates.length>64))fail('Too many gates in one map.');for(const g of m.gates||[]){validateGateMasks(g);if(!g||typeof g.id!=='string'||typeof g.closedAssetId!=='string'||!inBounds(m,g.x,g.y)||![g.w,g.h].every(n=>Number.isInteger(n)&&n>=1&&n<=8)||g.x+g.w>m.width||g.y-g.h+1<0||![g.closedAssetId,g.openAssetId].filter(Boolean).every(id=>assetIds.has(id)))fail('A gate has invalid artwork or bounds.');}for(const o of m.objects)if(o.collisionChoice==='mask'&&(!Array.isArray(o.collisionMask)||o.collisionMask.length!==o.h||o.collisionMask.some(row=>!Array.isArray(row)||row.length!==o.w||row.some(v=>v!==0&&v!==1&&v!==2&&v!==null))))fail('A doorway movement mask is invalid.');for(const n of m.markers)if(n.runtime)validateEvent(n,p,m);}for(const l of p.links)if(l.runtime&&(l.runtime.type!=='portal'||!['step','door'].includes(l.runtime.style)||['nativeDoorStyle','nativeReturnDoorStyle'].some(k=>l.runtime[k]!==undefined&&(!Number.isInteger(l.runtime[k])||l.runtime[k]<0||l.runtime[k]>95))||['nativeBehavior','nativeReturnBehavior'].some(k=>l.runtime[k]!==undefined&&(!Number.isInteger(l.runtime[k])||l.runtime[k]<0x60||l.runtime[k]>0x6f))||['arrivalFacing','returnFacing'].some(k=>l.runtime[k]!==undefined&&!['auto','north','south','west','east'].includes(l.runtime[k]))))fail('A playable portal is invalid.');for(const g of p.gateStyles||[]){validateGateMasks(g);if(!g||typeof g.id!=='string'||typeof g.name!=='string'||typeof g.closedAssetId!=='string'||![g.w,g.h].every(n=>Number.isInteger(n)&&n>=1&&n<=8)||![g.closedAssetId,g.openAssetId].filter(Boolean).every(id=>assetIds.has(id)))fail('A saved gate template is invalid.');}for(const w of p.wallStyles||[])if(!w||typeof w.id!=='string'||typeof w.name!=='string'||!assetIds.has(w.assetId)||!Array.isArray(w.variants)||w.variants.length!==16||w.variants.some(v=>!v||![v.sx,v.sy].every(n=>Number.isInteger(n)&&n>=0))||![w.sw||16,w.sh||16].every(n=>Number.isInteger(n)&&n>=1&&n<=128))fail('A connected wall style is invalid.');}

export function wallRectangle(map,a,b,style,erase=false){const x0=Math.min(a.x,b.x),x1=Math.max(a.x,b.x),y0=Math.min(a.y,b.y),y1=Math.max(a.y,b.y);if(x1-x0<2||y1-y0<2)throw Error('Draw an enclosure at least 3 × 3 tiles.');for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){if(x!==x0&&x!==x1&&y!==y0&&y!==y1)continue;if(!inBounds(map,x,y))continue;paintWall(map,x,y,style,erase);if(!erase)map.wallCells[y*map.width+x].role=y===y0?(x===x0?'nw':x===x1?'ne':'n'):y===y1?(x===x0?'sw':x===x1?'se':'s'):x===x0?'w':'e';}}

// The quick play checker must scroll the same two visible lines as the
// authored native script; never leave a literal \\l code in the preview.
export function authoredDialoguePreview(text,max=28){
 const raw=wrapDialogue(text,max),steps=[];let visible='';
 for(const part of raw.split(/(\\[pl])/)){
  if(part==='\\p'||part==='\\l'){steps.push({text:visible,next:part==='\\l'?'Scroll line':'Next page'});visible=part==='\\l'?visible.split('\n').at(-1)+'\n':'';}
  else visible+=part.replace(/\\n/g,'\n').replace(/\\\$/g,'$');
 }
 steps.push({text:visible,next:'End'});return steps;
}
