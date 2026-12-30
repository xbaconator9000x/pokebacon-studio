import {berryStripSource,composeBerryStrip} from './berry-soil-brush.js';
import {uid} from './model.js';
export function berryBrushDialog(api,selected=null){
 const $=s=>document.querySelector(s),items=[],seen=new Set();
 for(const p of [selected,...api.map().objects,...api.prefabs()].filter(Boolean)){
  try{berryStripSource(p,api.asset(p.assetId));if(!seen.has(p.id)){seen.add(p.id);items.push(p);}}catch{}
 }
 if(!items.length)throw Error('First clean a soil object in the Object editor: 3–16 × 2 tiles, with transparent corners, left and right caps and a repeatable middle.');
 let serial=0,plan=null,asset=null,recipe=null;
 api.modal('Berry soil brush',`<p>Use your own cleaned soil artwork. The outer cap columns stay intact; the middle repeats without resizing or recolouring pixels.</p><label>Soil object<select id="berryBrushSource">${items.map((p,i)=>`<option value="${i}">${api.esc(p.name||'Soil object')}</option>`).join('')}</select></label><div class="field-row"><label>Berries across<input id="berryBrushWidth" type="number" min="1" max="12" step="1" value="3"></label><label>Plantable row<select id="berryBrushRow"><option value="0">Top row</option><option value="1">Bottom row</option></select></label></div><div class="button-row"><button type="button" data-berry-width="1">1 berry</button><button type="button" data-berry-width="2">2 berries</button><button type="button" data-berry-width="3">3 berries</button></div><label>Orientation<select id="berryBrushRotation"><option value="0">Horizontal</option><option value="90">Vertical (clockwise)</option><option value="180">Horizontal (reversed)</option><option value="270">Vertical (anticlockwise)</option></select></label><canvas id="berryBrushPreview" aria-label="Soil preview with planting cell outlines" style="width:100%;max-width:320px;max-height:240px;object-fit:contain;image-rendering:pixelated"></canvas><p id="berryBrushStatus" class="hint-line" role="status"></p><p class="hint-line">The outlined cells receive Berry soil (1 / 3 / A0); caps and the other row keep their original walkable ground. Tap to place this preset strip, or drag between the first and last planting cells for 1–12 berries. No berry-tree events or save slots are created. Use the reviewed native source berry tool to install actual plants.</p>`,async()=>{
  if(!plan||!asset)throw Error('Choose a valid cleaned soil object.');
  api.activate(plan,asset,recipe);
 },'Use berry brush');
 async function preview(){
  const n=++serial;plan=asset=recipe=null;$('#submitDialog').disabled=true;const p=items[+$('#berryBrushSource').value],status=$('#berryBrushStatus');
  try{
   const a=api.asset(p.assetId),r=berryStripSource(p,a),im=await api.image(a.id);if(n!==serial||!status.isConnected)return;
   const c=document.createElement('canvas');c.width=r.w;c.height=r.h;const cx=c.getContext('2d',{willReadFrequently:true});cx.imageSmoothingEnabled=false;cx.drawImage(im,r.sx,r.sy,r.w,r.h,0,0,r.w,r.h);
   const src=cx.getImageData(0,0,r.w,r.h),plotRow=+$('#berryBrushRow').value,rotation=+$('#berryBrushRotation').value,next=composeBerryStrip(src,+$('#berryBrushWidth').value,plotRow,rotation),out=document.createElement('canvas');out.width=next.width;out.height=next.height;out.getContext('2d').putImageData(new ImageData(next.data,next.width,next.height),0,0);
   const v=$('#berryBrushPreview');v.width=next.width;v.height=next.height;const vc=v.getContext('2d');vc.drawImage(out,0,0);vc.strokeStyle='#efffa0';vc.lineWidth=1;for(const q of next.plots)vc.strokeRect(q.x*16+.5,q.y*16+.5,15,15);
   plan=next;recipe={src,plotRow,rotation};asset={id:uid(),name:'Berry soil · '+next.plots.length+' plots',width:next.width,height:next.height,tileSize:16,category:'Imported',data:out.toDataURL('image/png')};status.textContent=next.plots.length+' planting cells · '+next.width/16+' × '+next.height/16+' tiles. Original colours and transparency retained.';$('#submitDialog').disabled=false;
  }catch(e){if(n===serial&&status.isConnected){status.textContent=e.message;const v=$('#berryBrushPreview');v.getContext('2d').clearRect(0,0,v.width,v.height);}}
 }
 for(const q of ['berryBrushSource','berryBrushWidth','berryBrushRow','berryBrushRotation'])$('#'+q).onchange=preview;
 document.querySelectorAll('[data-berry-width]').forEach(b=>b.onclick=()=>{$('#berryBrushWidth').value=b.dataset.berryWidth;preview();});preview();
}
