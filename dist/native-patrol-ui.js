import {nativePatrolPreview} from './native-patrol.js';
const $=s=>document.querySelector(s);
export function openNativePatrolEditor({name,route,context,modal,esc,drawMap,drawSprites,save,restore,back}){
 const spawn={...context.center},draft=structuredClone(route??{pattern:'pingpong',points:[spawn]});
 let viewport;
 const body='<p>Draw a route from the blue spawn tile by tapping the next adjacent tile or dragging in cardinal directions. Loop returns to the spawn; back and forth reverses the route. Green is reviewed ground; red is blocked. NPCs may wait if another character gets in the way.</p><label>Patrol style<select id="nativePatrolPattern"><option value="pingpong">Back and forth</option><option value="loop">Loop (return to spawn)</option></select></label><div style="display:flex;gap:.5rem;flex-wrap:wrap"><button type="button" id="nativePatrolUndo">Undo step</button><button type="button" id="nativePatrolClear">Clear route</button><button type="button" id="nativePatrolZoom">Wider view</button></div><canvas id="nativePatrolPreview" aria-label="Tap the actual map to draw a cardinal patrol" style="display:block;width:min(100%,340px);height:auto;image-rendering:pixelated;border:1px solid var(--line);border-radius:6px;margin:8px auto;touch-action:none"></canvas><p id="nativePatrolStatus" role="status" aria-live="polite"></p><button type="button" id="nativePatrolBack">'+(restore?'Restore original movement':'Back to wandering options')+'</button><p class="hint-line">Source build required. Only this reviewed movement engine is supported; the route does not modify saved Pokémon or scene scripts.</p>';
 modal('Draw patrol · '+name,body,async()=>{const r=nativePatrolPreview(context,draft);if(!r.valid)throw Error(r.error);await save({kind:'set',route:structuredClone(draft)});},'Save patrol');
 const mode=$('#nativePatrolPattern'),canvas=$('#nativePatrolPreview'),status=$('#nativePatrolStatus'),submit=$('#submitDialog'),zoom=$('#nativePatrolZoom');mode.value=draft.pattern;
 let wide=false;
 function render(message=''){
  const review=nativePatrolPreview(context,draft),max=Math.max(4,...draft.points.map(p=>Math.max(Math.abs(p.x-spawn.x),Math.abs(p.y-spawn.y))+1)),radius=wide?16:Math.min(16,max);
  viewport={left:spawn.x-radius,top:spawn.y-radius,cols:radius*2+1,rows:radius*2+1};
  canvas.width=viewport.cols*16;canvas.height=viewport.rows*16;const g=canvas.getContext('2d');g.imageSmoothingEnabled=false;
  g.fillStyle='#82918b';g.fillRect(0,0,canvas.width,canvas.height);g.save();g.translate(-viewport.left*16,-viewport.top*16);drawMap(g);
  review.cells.forEach((p,i)=>{g.fillStyle=p.legal?'rgba(21,153,80,.45)':'rgba(219,47,54,.65)';g.fillRect(p.x*16,p.y*16,16,16);if(i){const prev=review.cells[i-1];g.strokeStyle='#144d30';g.lineWidth=2;g.beginPath();g.moveTo(prev.x*16+8,prev.y*16+8);g.lineTo(p.x*16+8,p.y*16+8);g.stroke();}});
  g.strokeStyle='#087fde';g.lineWidth=2;g.strokeRect(spawn.x*16+1,spawn.y*16+1,14,14);
  const end=draft.points.at(-1);g.strokeStyle='#fce36b';g.lineWidth=2;g.strokeRect(end.x*16+2,end.y*16+2,12,12);drawSprites?.(g);g.restore();
  submit.disabled=!review.valid;status.textContent=message||(review.valid?'Route is clear · '+review.compiled.steps+' steps in each cycle.':draft.points.length===1?'Tap the first adjacent tile.':review.error);status.className=review.firstBlocked?'callout':'hint-line';zoom.textContent=wide?'Closer view':'Wider view';
 }
 let drawing=false;
 function addAt(e){
  const rect=canvas.getBoundingClientRect(),x=viewport.left+Math.floor((e.clientX-rect.left)/rect.width*viewport.cols),y=viewport.top+Math.floor((e.clientY-rect.top)/rect.height*viewport.rows),last=draft.points.at(-1);
  if(x===last.x&&y===last.y)return;
  if(x!==last.x&&y!==last.y){render('Draw along horizontal or vertical tiles.');return;}
  const dx=Math.sign(x-last.x),dy=Math.sign(y-last.y),count=Math.abs(x-last.x)+Math.abs(y-last.y);
  if(draft.points.length+count>65||Math.abs(x-spawn.x)>15||Math.abs(y-spawn.y)>15){render('The maximum route is 15 tiles from spawn and 64 steps per cycle.');return;}
  for(let n=1;n<=count;n++)draft.points.push({x:last.x+dx*n,y:last.y+dy*n});render();
 }
 canvas.onpointerdown=e=>{if(e.button!==0)return;e.preventDefault();drawing=true;canvas.setPointerCapture(e.pointerId);addAt(e);};
 canvas.onpointermove=e=>{if(drawing)addAt(e);};
 canvas.onpointerup=canvas.onpointercancel=()=>{drawing=false;};
 mode.onchange=()=>{draft.pattern=mode.value;render();};$('#nativePatrolUndo').onclick=()=>{if(draft.points.length>1)draft.points.pop();render();};$('#nativePatrolClear').onclick=()=>{draft.points=[{...spawn}];render();};zoom.onclick=()=>{wide=!wide;render();};
 $('#nativePatrolBack').onclick=async()=>{if(restore){if(confirm('Restore this NPC’s original movement and remove its drawn patrol?'))await restore();}else back();};
 render();
}
