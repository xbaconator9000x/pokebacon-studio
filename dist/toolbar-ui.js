const KEY='pokebacon-toolbar-v1';
export const TOOL_CHOICES=['move','brush','stamp','connections','brushes','rules','event','link','inspect','erase','pick','rect','fill','tree','terrain','building','field','play'];
const defaults=()=>['brush','stamp','move','event','connections'];
let preferences=null;try{const value=JSON.parse(localStorage.getItem(KEY));if(Array.isArray(value))preferences=[...new Set(value.filter(x=>TOOL_CHOICES.includes(x)))];}catch{}
export const toolbarOrder=phone=>preferences?.length?[...preferences]:defaults(phone);
export function saveToolbar(order){preferences=[...new Set(order.filter(x=>TOOL_CHOICES.includes(x)))];if(!preferences.length)preferences=['move'];try{localStorage.setItem(KEY,JSON.stringify(preferences));}catch{}}
export function resetToolbar(){preferences=null;try{localStorage.removeItem(KEY);}catch{}}
const LAYOUT_KEY='pokebacon-toolbar-layout-v1';
export const DEFAULT_TOOLBAR_LAYOUT=Object.freeze({edge:'left',orientation:'vertical',length:344,x:0,y:0});
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
export function normaliseToolbarLayout(value){
 const v=value&&typeof value==='object'?value:{};
 return {edge:['left','right','top','bottom','float'].includes(v.edge)?v.edge:DEFAULT_TOOLBAR_LAYOUT.edge,orientation:v.orientation==='horizontal'?'horizontal':'vertical',length:Number.isFinite(v.length)?clamp(Math.round(v.length),100,900):DEFAULT_TOOLBAR_LAYOUT.length,x:Number.isFinite(v.x)?clamp(v.x,0,1):0,y:Number.isFinite(v.y)?clamp(v.y,0,1):0};
}
let layoutPreferences=DEFAULT_TOOLBAR_LAYOUT;try{layoutPreferences=normaliseToolbarLayout(JSON.parse(localStorage.getItem(LAYOUT_KEY)));}catch{}
export const toolbarLayoutPreferences=()=>({...layoutPreferences});
export function saveToolbarLayout(value){layoutPreferences=normaliseToolbarLayout(value);try{localStorage.setItem(LAYOUT_KEY,JSON.stringify(layoutPreferences));}catch{}return toolbarLayoutPreferences();}
export function toolbarEditor(api){
 const $=s=>document.querySelector(s);let order=toolbarOrder(api.phone()),layout=toolbarLayoutPreferences();
 function draw(){api.modal('Customise toolbar',`<p>Drag the toolbar handle to move it, or drag the dotted end to change its length. Hold an editing tool, or select it again, for its options. On desktop, hover over the selected tool. Rearrange or pin tools below.</p><label>Position<select id="toolbarEdge">${[['left','Left edge'],['right','Right edge'],['top','Top edge'],['bottom','Bottom edge'],['float','Free position']].map(([id,label])=>`<option value="${id}" ${layout.edge===id?'selected':''}>${label}</option>`).join('')}</select></label><label>Orientation<select id="toolbarOrientation"><option value="vertical" ${layout.orientation==='vertical'?'selected':''}>Vertical</option><option value="horizontal" ${layout.orientation==='horizontal'?'selected':''}>Horizontal</option></select></label><label>Toolbar length <output id="toolbarLengthValue">${layout.length} px</output><input id="toolbarLength" type="range" min="100" max="900" step="10" value="${layout.length}"></label><p class="hint-line">The toolbar automatically fits around open panels, map controls and the available screen space. Your preferred position and length return when space permits.</p><div id="toolbarPinned">${order.map((id,i)=>`<div class="toolbar-choice"><b>${api.esc(api.name(id))}</b><button data-toolbar-up="${i}" type="button" aria-label="Move ${api.esc(api.name(id))} earlier" ${i?'':'disabled'}>↑</button><button data-toolbar-down="${i}" type="button" aria-label="Move ${api.esc(api.name(id))} later" ${i===order.length-1?'disabled':''}>↓</button><button data-toolbar-remove="${id}" type="button">Unpin</button></div>`).join('')}</div><label>Add tool<select id="toolbarAddChoice">${TOOL_CHOICES.filter(id=>!order.includes(id)).map(id=>`<option value="${id}">${api.esc(api.name(id))}</option>`).join('')}</select></label><div class="studio-actions"><button id="toolbarPin" type="button">Pin tool</button><button id="toolbarReset" type="button">Restore defaults</button></div>`,()=>{saveToolbar(order);saveToolbarLayout(layout);api.changed();},'Save toolbar');
  for(const [attr,delta]of [['up',-1],['down',1]])document.querySelectorAll('[data-toolbar-'+attr+']').forEach(b=>b.onclick=()=>{const i=+b.dataset['toolbar'+(attr==='up'?'Up':'Down')];[order[i],order[i+delta]]=[order[i+delta],order[i]];draw();});
  document.querySelectorAll('[data-toolbar-remove]').forEach(b=>b.onclick=()=>{order=order.filter(id=>id!==b.dataset.toolbarRemove);draw();});$('#toolbarPin').onclick=()=>{if($('#toolbarAddChoice').value)order.push($('#toolbarAddChoice').value);draw();};$('#toolbarReset').onclick=()=>{order=defaults(api.phone());layout={...DEFAULT_TOOLBAR_LAYOUT};draw();};$('#toolbarEdge').onchange=e=>{layout.edge=e.target.value;};$('#toolbarOrientation').onchange=e=>{layout.orientation=e.target.value;};$('#toolbarLength').oninput=e=>{layout.length=+e.target.value;$('#toolbarLengthValue').textContent=layout.length+' px';};
 }draw();
}
// Geometry is in the main editor's local CSS pixels. Never let the floating rail
// overlap the measured obstruction rectangles; a temporary orientation/length fit
// does not overwrite the user's preferred docking choice.
const validRect=r=>r&&[r.left,r.top,r.right,r.bottom].every(Number.isFinite)&&r.right>r.left&&r.bottom>r.top;
const intersect=(a,b)=>({left:Math.max(a.left,b.left),top:Math.max(a.top,b.top),right:Math.min(a.right,b.right),bottom:Math.min(a.bottom,b.bottom)});
const width=r=>r.right-r.left,height=r=>r.bottom-r.top;
const overlap=(a,b)=>validRect(intersect(a,b));
const contain=(a,b)=>a.left<=b.left&&a.top<=b.top&&a.right>=b.right&&a.bottom>=b.bottom;
export function toolbarFreeRects(bounds,obstacles=[],gap=6){
 if(!validRect(bounds))return [];
 let free=[bounds];
 for(const raw of obstacles.filter(validRect)){
  const obstacle={left:raw.left-gap,top:raw.top-gap,right:raw.right+gap,bottom:raw.bottom+gap};
  const next=[];
  for(const r of free){
   const c=intersect(r,obstacle);
   if(!validRect(c)){next.push(r);continue;}
   next.push({left:r.left,top:r.top,right:c.left,bottom:r.bottom},{left:c.right,top:r.top,right:r.right,bottom:r.bottom},{left:r.left,top:r.top,right:r.right,bottom:c.top},{left:r.left,top:c.bottom,right:r.right,bottom:r.bottom});
  }
  const distinct=[...new Map(next.filter(validRect).map(r=>[[r.left,r.top,r.right,r.bottom].join(','),r])).values()];
  free=distinct.filter((r,i)=>!distinct.some((x,j)=>i!==j&&contain(x,r))).sort((a,b)=>width(b)*height(b)-width(a)*height(a)).slice(0,64);
 }
 return free;
}
export function fitToolbar(bounds,obstacles,pref,{side=62,minLength=90}={}){
 const p=normaliseToolbarLayout(pref),free=toolbarFreeRects(bounds,obstacles);
 if(!validRect(bounds))return null;
 for(const orientation of [p.orientation,p.orientation==='vertical'?'horizontal':'vertical']){
  let best=null;
  for(const area of free){
   const vertical=orientation==='vertical',cross=vertical?width(area):height(area),along=vertical?height(area):width(area);
   if(cross<side||along<minLength)continue;
   const len=Math.min(p.length,along),w=vertical?side:len,h=vertical?len:side;
   let wantX=bounds.left+p.x*Math.max(0,width(bounds)-w),wantY=bounds.top+p.y*Math.max(0,height(bounds)-h);
   if(p.edge==='left')wantX=bounds.left;
   if(p.edge==='right')wantX=bounds.right-w;
   if(p.edge==='top')wantY=bounds.top;
   if(p.edge==='bottom')wantY=bounds.bottom-h;
   const x=clamp(wantX,area.left,area.right-w),y=clamp(wantY,area.top,area.bottom-h);
   const edgeDistance=p.edge==='left'?x-bounds.left:p.edge==='right'?bounds.right-x-w:p.edge==='top'?y-bounds.top:p.edge==='bottom'?bounds.bottom-y-h:0;
   // Prefer position and requested edge, then use as much requested length as fits.
   const score=2*edgeDistance+Math.hypot(x-wantX,y-wantY)+(p.length-len)*.65;
   if(!best||score<best.score)best={x,y,width:w,height:h,length:len,orientation,score};
  }
  if(best){delete best.score;return best;}
 }
 return null;
}
export function fitToolbarPopup(bounds,obstacles,anchor,wanted={width:240,height:280}){
 const candidates=toolbarFreeRects(bounds,obstacles);
 let best=null;
 for(const area of candidates){
  if(width(area)<110||height(area)<76)continue;
  const w=Math.min(wanted.width,width(area)),h=Math.min(wanted.height,height(area));
  for(const [wx,wy] of [[anchor.right+6,anchor.top],[anchor.left-w-6,anchor.top],[anchor.left,anchor.bottom+6],[anchor.left,anchor.top-h-6]]){
   const x=clamp(wx,area.left,area.right-w),y=clamp(wy,area.top,area.bottom-h);
   const score=Math.hypot(x-wx,y-wy)+(wanted.width-w+wanted.height-h)*.55;
   if(!best||score<best.score)best={x,y,width:w,height:h,score};
  }
 }
 if(best)delete best.score;return best;
}
// A single tap selects a tool. Another activation of that same selected tool
// opens its options without resetting the selected sub-tool.
export function railActivation({id,selected,last,hasMenu,open}){
 return hasMenu&&id===selected&&last===id?{select:false,open:!open,last:id}:{select:!hasMenu||id!==selected,open:false,last:id};
}
export function installToolbarGestures(element,{hasMenu,isSelected,openMenu,onStart=()=>{},onCancel=()=>{},isMenuOpen=()=>false}){
 let pending=null,hover=null,suppressUntil=0;
 const release=()=>{if(pending){const p=pending;pending=null;clearTimeout(p.timer);try{if(p.button.hasPointerCapture?.(p.id))p.button.releasePointerCapture(p.id);}catch{}}};
 const clearHover=()=>{if(hover)clearTimeout(hover.timer);hover=null;};
 const suppress=()=>{suppressUntil=Date.now()+500;};
 element.addEventListener('contextmenu',e=>{if(e.target.closest('[data-tool]'))e.preventDefault();});
 element.addEventListener('pointerdown',e=>{
  const b=e.target.closest('[data-tool]');if(!b||e.button>0||!e.isPrimary)return;
  clearHover();release();suppressUntil=0;onStart();
  pending={button:b,id:e.pointerId,x:e.clientX,y:e.clientY,top:element.scrollTop,left:element.scrollLeft,moved:false,held:false};
  b.setPointerCapture?.(e.pointerId);
  if(hasMenu(b.dataset.tool))pending.timer=setTimeout(()=>{if(pending?.button!==b||pending.moved)return;pending.held=true;suppress();openMenu(b.dataset.tool,{focus:false});},460);
 });
 element.addEventListener('pointermove',e=>{
  if(!pending||e.pointerId!==pending.id)return;
  if(Math.hypot(e.clientX-pending.x,e.clientY-pending.y)>9){
   clearTimeout(pending.timer);if(pending.held){onCancel();pending.held=false;}pending.moved=true;suppress();element.scrollTop=pending.top+pending.y-e.clientY;element.scrollLeft=pending.left+pending.x-e.clientX;e.preventDefault();
  }
 },{passive:false});
 element.addEventListener('pointerup',e=>{if(!pending||e.pointerId!==pending.id)return;if(pending.moved||pending.held)suppress();release();});
 element.addEventListener('pointercancel',e=>{if(pending&&e.pointerId===pending.id){if(pending.held)onCancel();suppress();release();}});
 element.addEventListener('lostpointercapture',e=>{if(pending&&e.pointerId===pending.id){if(pending.held)onCancel();suppress();release();}});
 element.addEventListener('click',e=>{if(Date.now()<suppressUntil&&e.detail!==0){e.preventDefault();e.stopImmediatePropagation();}},true);
 element.addEventListener('pointerover',e=>{
  const b=e.target.closest('[data-tool]');if(e.pointerType!=='mouse'||!b||e.relatedTarget?.closest?.('[data-tool]')===b||!hasMenu(b.dataset.tool)||!isSelected(b.dataset.tool)||isMenuOpen())return;
  clearHover();hover={button:b,timer:setTimeout(()=>{if(hover?.button===b&&!pending&&isSelected(b.dataset.tool))openMenu(b.dataset.tool,{focus:false});hover=null;},650)};
 });
 element.addEventListener('pointerout',e=>{if(hover&&e.target.closest('[data-tool]')===hover.button&&e.relatedTarget?.closest?.('[data-tool]')!==hover.button)clearHover();});
 element.addEventListener('keydown',e=>{const b=e.target.closest('[data-tool]');if(!b||!hasMenu(b.dataset.tool))return;if(e.key==='ArrowDown'||(e.shiftKey&&e.key==='F10')){e.preventDefault();clearHover();openMenu(b.dataset.tool,{focus:true});}});
 return {cancel:()=>{release();clearHover();}};
}
export const reverseToolbarResize=(orientation,edge)=>orientation==='vertical'&&edge==='bottom'||orientation==='horizontal'&&edge==='right';
export function resizedToolbarPreference(prior,actual,dx,dy){
 const delta=(actual.orientation==='vertical'?dy:dx)*(reverseToolbarResize(actual.orientation,prior.edge)?-1:1);
 return normaliseToolbarLayout({...prior,length:actual.length+delta});
}
export function toolbarCanvasInsets(view,rail,edge,base){
 const result={...base};
 if(!validRect(rail)||edge==='float'||!['left','right','top','bottom'].includes(edge))return result;
 // Only reserve the strip on the requested edge if the fitted rail is near
 // that edge; a displaced/floating rail mustn't collapse the map viewport.
 const gap=18;
 if(edge==='left'&&rail.left<=view.left+base.left+gap)result.left=Math.max(base.left,rail.right-view.left);
 else if(edge==='right'&&rail.right>=view.right-base.right-gap)result.right=Math.max(base.right,view.right-rail.left);
 else if(edge==='top'&&rail.top<=view.top+base.top+gap)result.top=Math.max(base.top,rail.bottom-view.top);
 else if(edge==='bottom'&&rail.bottom>=view.bottom-base.bottom-gap)result.bottom=Math.max(base.bottom,view.bottom-rail.top);
 return result;
}
export function installToolbarLayout({main,rail,tools,handle,resize,popup,obstacles,onOptions,onStart=()=>{},onUnavailable=()=>{}}){
 let preferred=toolbarLayoutPreferences(),frame=0,current=null,bounds=null,blocked=[],drag=null,skipClick=false;
 const local=r=>{const m=main.getBoundingClientRect();return {left:r.left-m.left,top:r.top-m.top,right:r.right-m.left,bottom:r.bottom-m.top};};
 const visible=el=>el&&!el.hidden&&el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden'&&getComputedStyle(el).display!=='none';
 function apply(el,r){for(const [k,v] of Object.entries({left:r.x,top:r.y,width:r.width,height:r.height}))el.style.setProperty('--rail-'+k,Math.round(v)+'px');}
 function refreshNow(){
  frame=0;if(!main.isConnected)return;
  const m=main.getBoundingClientRect(),vv=window.visualViewport,style=getComputedStyle(main);
  const pad=name=>Math.max(8,parseFloat(style.getPropertyValue(name))||0);
  bounds={left:Math.max(0,(vv?.offsetLeft||0)-m.left)+pad('--rail-safe-left'),top:Math.max(0,(vv?.offsetTop||0)-m.top)+pad('--rail-safe-top'),right:Math.min(m.width,(vv?vv.offsetLeft+vv.width:innerWidth)-m.left)-pad('--rail-safe-right'),bottom:Math.min(m.height,(vv?vv.offsetTop+vv.height:innerHeight)-m.top)-pad('--rail-safe-bottom')};
  blocked=obstacles().filter(visible).map(el=>local(el.getBoundingClientRect())).filter(validRect);
  rail.dataset.layoutManaged='true';
  current=fitToolbar(bounds,blocked,preferred);
  rail.dataset.railUnavailable=String(!current);
  if(!current){if(!popup.hidden)onUnavailable();return;}
  rail.dataset.orientation=current.orientation;rail.dataset.dockEdge=preferred.edge;rail.dataset.resizeReverse=String(reverseToolbarResize(current.orientation,preferred.edge));apply(rail,current);
  if(!popup.hidden){
   const anchor={left:current.x,top:current.y,right:current.x+current.width,bottom:current.y+current.height};
   popup.dataset.layoutManaged='true';
   const r=fitToolbarPopup(bounds,[...blocked,anchor],anchor,{width:Math.max(140,Math.min(460,popup.scrollWidth||230)),height:Math.max(90,Math.min(360,popup.scrollHeight||250))});
   if(!r){onUnavailable();return;}apply(popup,r);
  }
 }
 const refresh=()=>{if(!frame)frame=requestAnimationFrame(refreshNow);};
 const refreshPreferences=()=>{preferred=toolbarLayoutPreferences();refresh();};
 const ro=window.ResizeObserver?new ResizeObserver(refresh):null;
 for(const el of [main,...obstacles()])if(el)ro?.observe(el);
 window.addEventListener('resize',refresh);window.visualViewport?.addEventListener('resize',refresh);window.visualViewport?.addEventListener('scroll',refresh);
 // Handle movement never propagates to map painting. Pointer capture means leaving
 // the rail during a drag cannot accidentally start a map gesture.
 handle.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button>0||!current||!bounds)return;onStart();skipClick=false;drag={id:e.pointerId,x:e.clientX,y:e.clientY,start:{...current},prior:{...preferred},moved:false};
  handle.setPointerCapture?.(e.pointerId);e.stopPropagation();
 });
 handle.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.id)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(!drag.moved&&Math.hypot(dx,dy)<7)return;
  drag.moved=true;skipClick=true;e.preventDefault();e.stopPropagation();
  const x=(drag.start.x+dx-bounds.left)/Math.max(1,width(bounds)-drag.start.width),y=(drag.start.y+dy-bounds.top)/Math.max(1,height(bounds)-drag.start.height);
  preferred=normaliseToolbarLayout({...preferred,edge:'float',x,y});refresh();
 });
 function end(e,cancel=false){if(!drag||e.pointerId!==drag.id)return;const d=drag;drag=null;try{if(handle.hasPointerCapture?.(e.pointerId))handle.releasePointerCapture(e.pointerId);}catch{}if(cancel){preferred=d.prior;skipClick=true;}else if(d.moved){saveToolbarLayout(preferred);skipClick=true;}refresh();}
 handle.addEventListener('pointerup',e=>end(e));handle.addEventListener('pointercancel',e=>end(e,true));handle.addEventListener('lostpointercapture',e=>end(e,true));
 handle.addEventListener('click',e=>{if(skipClick&&e.detail!==0){skipClick=false;e.preventDefault();return;}onOptions();});
 // Resize grip has its own capture and never forwards a map gesture.
 let sizing=null;
 if(resize){
  resize.addEventListener('pointerdown',e=>{if(!e.isPrimary||e.button>0||!current)return;onStart();sizing={id:e.pointerId,x:e.clientX,y:e.clientY,start:{...current},prior:{...preferred}};resize.setPointerCapture?.(e.pointerId);e.preventDefault();e.stopPropagation();});
  resize.addEventListener('pointermove',e=>{if(!sizing||e.pointerId!==sizing.id)return;preferred=resizedToolbarPreference(sizing.prior,sizing.start,e.clientX-sizing.x,e.clientY-sizing.y);refresh();e.preventDefault();e.stopPropagation();});
  const finishSize=(e,cancel=false)=>{if(!sizing||e.pointerId!==sizing.id)return;const s=sizing;sizing=null;if(cancel)preferred=s.prior;else saveToolbarLayout(preferred);try{if(resize.hasPointerCapture?.(e.pointerId))resize.releasePointerCapture(e.pointerId);}catch{}refresh();};
  resize.addEventListener('pointerup',e=>finishSize(e));resize.addEventListener('pointercancel',e=>finishSize(e,true));resize.addEventListener('lostpointercapture',e=>finishSize(e,true));
  resize.addEventListener('keydown',e=>{if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;const delta=['ArrowRight','ArrowDown'].includes(e.key)?20:-20;preferred=saveToolbarLayout({...preferred,length:e.key==='Home'?100:e.key==='End'?900:preferred.length+delta});e.preventDefault();refresh();});
  resize.addEventListener('click',e=>e.preventDefault());
 }
 refresh();return {refresh,refreshPreferences};
}
export const SUBTOOLS={
 brush:[['brush','Paint'],['rect','Area'],['fill','Fill'],['erase','Erase'],['pick','Pick']],
 brushes:[['terrain','Terrain'],['paths','Paths'],['texture','Textures'],['tree','Trees'],['wall','Walls'],['room','Rooms'],['ledge','Ledges']],
 stamp:[['objects','Objects'],['buildings','Buildings'],['interiors','Interiors'],['doors','Doors'],['gates','Gates']],
 rules:[['rules','Paint'],['rulesRect','Area'],['rulesFill','Fill'],['inspect','Inspect']],
 event:[['eventManager','Manage / import JSON'],['scene','Scenes'],['actors','NPCs'],['event','Basic event'],['field','HM objects'],['story','Story']]
};
