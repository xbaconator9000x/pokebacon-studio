// Position existing More/Tools disclosures without assuming their trigger
// always sits on the right. Keep deliberately inline disclosures in flow.
const clamp=(n,min,max)=>Math.min(Math.max(n,min),Math.max(min,max));
export function menuPlacement(anchor,viewport,naturalWidth,naturalHeight,preferAbove=false,gap=6,inset=8){
 const left=viewport.left+inset,top=viewport.top+inset,right=viewport.left+viewport.width-inset,bottom=viewport.top+viewport.height-inset;
 const width=Math.max(1,Math.min(naturalWidth,right-left)),x=clamp(anchor.right-width,left,right-width);
 const above=Math.max(0,anchor.top-gap-top),below=Math.max(0,bottom-anchor.bottom-gap);
 const useAbove=preferAbove?(above>=naturalHeight||above>=below):(below<naturalHeight&&above>below);
 const room=Math.max(1,useAbove?above:below),height=Math.min(naturalHeight,room);
 const y=clamp(useAbove?anchor.top-gap-height:anchor.bottom+gap,top,bottom-height);
 return {left:x,top:y,width,maxHeight:room};
}
const detailsSelector='details.more-drop,details.story-more';
const listSelector=':scope > .more-drop-list,:scope > .story-more-list';
const managedProperties=['position','left','right','top','bottom','width','min-width','max-width','max-height','margin','overflow-y','box-sizing','z-index'];
export function installViewportMenus(win=window,doc=win.document){
 const originals=new WeakMap();let pending=false;
 function restore(menu){const previous=originals.get(menu);if(!previous)return;for(const [key,value,priority] of previous){if(value)menu.style.setProperty(key,value,priority);else menu.style.removeProperty(key);}menu.classList.remove('viewport-menu');originals.delete(menu);}
 function set(menu,values){for(const [key,value] of Object.entries(values))menu.style.setProperty(key,value,'important');}
 function place(details){
  const menu=details.querySelector(listSelector),summary=details.querySelector(':scope > summary');if(!menu||!summary)return;
  const scroll=menu.scrollTop;restore(menu);
  if(!details.open||!details.isConnected||!summary.getClientRects().length)return;
  const base=win.getComputedStyle(menu);if(base.position!=='absolute'&&base.position!=='fixed')return;
  const preferAbove=base.bottom!=='auto'&&base.top==='auto',anchor=summary.getBoundingClientRect(),v=win.visualViewport;
  const viewport={left:v?.offsetLeft||0,top:v?.offsetTop||0,width:v?.width||win.innerWidth,height:v?.height||win.innerHeight};
  if(anchor.right<=viewport.left||anchor.left>=viewport.left+viewport.width||anchor.bottom<=viewport.top||anchor.top>=viewport.top+viewport.height){details.open=false;return;}
  const naturalWidth=menu.getBoundingClientRect().width;if(!naturalWidth)return;
  originals.set(menu,managedProperties.map(key=>[key,menu.style.getPropertyValue(key),menu.style.getPropertyPriority(key)]));
  menu.classList.add('viewport-menu');
  const p=menuPlacement(anchor,viewport,naturalWidth,1,preferAbove);
  // Measure after narrowing, since wrapping long labels can increase height.
  set(menu,{position:'fixed',left:`${p.left}px`,right:'auto',top:'0px',bottom:'auto',width:`${p.width}px`,'min-width':'0','max-width':`${p.width}px`,'max-height':'none',margin:'0','overflow-y':'auto','box-sizing':'border-box','z-index':'20'});
  const border=menu.offsetHeight-menu.clientHeight;
  const fit=menuPlacement(anchor,viewport,naturalWidth,menu.scrollHeight+Math.max(0,border),preferAbove);
  set(menu,{left:`${fit.left}px`,top:`${fit.top}px`,'max-height':`${fit.maxHeight}px`});
  menu.scrollTop=scroll;
 }
 function layout(){pending=false;for(const details of doc.querySelectorAll('details.more-drop[open],details.story-more[open]'))place(details);}
 function schedule(){if(!pending){pending=true;if(win.requestAnimationFrame)win.requestAnimationFrame(layout);else win.setTimeout(layout,0);}}
 doc.addEventListener('toggle',event=>{const details=event.target;if(!details.matches?.(detailsSelector))return;if(details.open)place(details);else{const menu=details.querySelector(listSelector);if(menu)restore(menu);}},true);
 win.addEventListener('resize',schedule,{passive:true});win.addEventListener('orientationchange',schedule,{passive:true});
 win.visualViewport?.addEventListener('resize',schedule,{passive:true});win.visualViewport?.addEventListener('scroll',schedule,{passive:true});
 doc.addEventListener('scroll',event=>{if(!event.target?.closest?.('.viewport-menu'))schedule();},{capture:true,passive:true});
}
