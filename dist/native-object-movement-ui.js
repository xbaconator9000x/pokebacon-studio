import {NATIVE_NPC_MOVEMENT_OPTIONS,nativeMovementAxes,validateNativeNpcMovementRequest,nativeMovementRangePreview} from './native-object-movement.js';
const $=s=>document.querySelector(s);
export function openNativeNpcMovementEditor({name,movement,context,modal,esc,drawMap,drawSprites,save,drawPatrol}){
 const draft=structuredClone(movement);let viewport=null,preview=null;
 const body='<p>Choose how this character moves on its own. Wander bounds are shown on the actual map; the spawn tile stays the same.</p><label>Movement<select id="nativeNpcMovementMode">'+Object.entries(NATIVE_NPC_MOVEMENT_OPTIONS).map(([mode,label])=>'<option value="'+esc(mode)+'">'+esc(label)+'</option>').join('')+'</select></label><div class="field-row"><label>Horizontal range<input type="number" id="nativeNpcMovementRangeX" min="0" max="15" inputmode="numeric"></label><label>Vertical range<input type="number" id="nativeNpcMovementRangeY" min="0" max="15" inputmode="numeric"></label></div><p class="hint-line" id="nativeNpcMovementHint"></p><canvas id="nativeNpcMovementPreview" aria-label="Actual map movement bounds" style="display:block;width:min(100%,300px);height:auto;max-width:100%;margin:8px auto;image-rendering:pixelated;border:1px solid var(--line);border-radius:6px"></canvas><p class="hint-line" style="margin:5px 0"><span style="color:#168247">■</span> Reviewed range · <span style="color:#ce4545">■</span> Blocked · <span style="color:#1178c4">■</span> NPC spawn</p><p id="nativeNpcMovementStatus" role="status" aria-live="polite"></p><p class="hint-line">This is the native roaming extent, not a fixed walking path. Other NPCs and the player can still move around at runtime.</p>'+(drawPatrol?'<button type="button" id="nativeDrawPatrol">Draw patrol path</button>':'');
 modal('Edit movement · '+name,body,async()=>{validateNativeNpcMovementRequest(draft);const checked=nativeMovementRangePreview(context,draft);if(!checked.valid)throw Error('Blocked movement range at '+checked.firstBlocked.x+', '+checked.firstBlocked.y+': '+checked.firstBlocked.reason);await save(structuredClone(draft));},'Save movement');
 const mode=$('#nativeNpcMovementMode'),rx=$('#nativeNpcMovementRangeX'),ry=$('#nativeNpcMovementRangeY'),canvas=$('#nativeNpcMovementPreview'),status=$('#nativeNpcMovementStatus'),submit=$('#submitDialog'),hint=$('#nativeNpcMovementHint');
 function form(){
  mode.value=draft.mode;const axes=nativeMovementAxes(draft.mode);rx.disabled=!axes.x;ry.disabled=!axes.y;
  rx.min=axes.x?'1':'0';ry.min=axes.y?'1':'0';rx.value=draft.rx;ry.value=draft.ry;
  hint.textContent=axes.x||axes.y?'Set how far the NPC can wander in each direction. Tap a tile in the preview or enter the range.':'This movement type stays on its spawn tile.';
 }
 function render(){
  try{
   preview=nativeMovementRangePreview(context,draft);const c=context.center,rX=Math.max(3,draft.rx+1),rY=Math.max(3,draft.ry+1);
   viewport={left:c.x-rX,top:c.y-rY,cols:rX*2+1,rows:rY*2+1};
   canvas.width=viewport.cols*16;canvas.height=viewport.rows*16;const g=canvas.getContext('2d');g.imageSmoothingEnabled=false;
   g.fillStyle='#82918b';g.fillRect(0,0,canvas.width,canvas.height);g.save();g.translate(-viewport.left*16,-viewport.top*16);drawMap(g);
   for(const cell of preview.cells){g.fillStyle=cell.legal?'rgba(21,153,80,.35)':'rgba(219,47,54,.62)';g.fillRect(cell.x*16,cell.y*16,16,16);g.strokeStyle=cell.legal?'rgba(7,87,42,.9)':'#a82828';g.lineWidth=1;g.strokeRect(cell.x*16+.5,cell.y*16+.5,15,15);if(cell.center){g.strokeStyle='#087fde';g.lineWidth=2;g.strokeRect(cell.x*16+1,cell.y*16+1,14,14);}}
   drawSprites?.(g);g.restore();submit.disabled=!preview.valid;
   status.textContent=preview.valid?'Range is clear ('+preview.cells.length+' tile'+(preview.cells.length===1?'':'s')+').':'Blocked at '+preview.firstBlocked.x+', '+preview.firstBlocked.y+': '+preview.firstBlocked.reason+'.';
   status.className=preview.valid?'hint-line':'callout';
  }catch(e){submit.disabled=true;status.textContent=e.message;status.className='callout';}
 }
 mode.onchange=()=>{draft.mode=mode.value;const a=nativeMovementAxes(draft.mode);draft.rx=a.x?Math.max(1,draft.rx):0;draft.ry=a.y?Math.max(1,draft.ry):0;form();render();};
 rx.oninput=()=>{draft.rx=rx.valueAsNumber;render();};ry.oninput=()=>{draft.ry=ry.valueAsNumber;render();};
 canvas.onclick=e=>{if(!viewport)return;const a=nativeMovementAxes(draft.mode),rect=canvas.getBoundingClientRect();if(!a.x&&!a.y)return;const x=viewport.left+Math.floor((e.clientX-rect.left)/rect.width*viewport.cols),y=viewport.top+Math.floor((e.clientY-rect.top)/rect.height*viewport.rows);if(a.x)draft.rx=Math.min(15,Math.max(1,Math.abs(x-context.center.x)));if(a.y)draft.ry=Math.min(15,Math.max(1,Math.abs(y-context.center.y)));form();render();};
 if(drawPatrol)$('#nativeDrawPatrol').onclick=drawPatrol;
 form();render();
}
