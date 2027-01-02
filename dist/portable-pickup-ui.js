import {sortItemChoices,itemSearchMatch} from './item-picker-order.js';
import {PICKUP_PRESETS,pickupSequence,validatePortablePickup} from './portable-pickup.js';
import {uid} from './model.js';
export async function editPortablePickup(api,map,old,x,y,kind='visible'){
 const $=s=>document.querySelector(s),esc=api.esc;
 if(old?.runtime?.action!=='pickup'&&(old?.rom||old?.npc))throw Error('Place a pickup on an empty tile rather than replacing a native event.');
 if(map.markers.some(n=>n.id!==old?.id&&n.x===x&&n.y===y)||(map.fieldObjects||[]).some(n=>n.x===x&&n.y===y))throw Error('Choose an empty tile, not a field object or another event.');
 const initial=old?.runtime?.pickup||{version:1,kind,item:{name:'',symbol:''},quantity:1,pre:[],post:[]};
 const attached=await api.source?.().portablePickupChoices?.().catch(()=>[])||[];
 if(!api.project().maps.includes(map))return;
 const choices=[...attached,...PICKUP_PRESETS.filter(p=>!attached.some(i=>i.symbol===p.symbol))];
 const bound=!!initial.binding;
 api.modal(old?'Edit item pickup':'Place item pickup',`<p>${esc(map.name)} · ${x}, ${y} · Collected once per saved game</p>
 <label>Event type<select id="pickupKind"><option value="visible">Visible item (Poké Ball)</option><option value="hidden">Hidden item (invisible)</option></select></label>
 <label>Find item<input id="pickupSearch" type="search" placeholder="e.g. Bottle Cap" autocomplete="off"></label>
 <label>Item suggestion<select id="pickupChoice"><option value="">Custom item / name</option></select></label>
 <label>Item name<input id="pickupName" maxlength="120" value="${esc(initial.item.name)}" placeholder="Required"></label>
 <details><summary>Exact source symbol (optional)</summary><label>Item symbol<input id="pickupSymbol" maxlength="105" value="${esc(initial.item.symbol||'')}" placeholder="ITEM_BOTTLE_CAP"></label></details>
 <label>Quantity<input id="pickupQuantity" type="number" min="1" max="127" value="${initial.quantity}"></label>
 <div id="pickupExtras"><label>Extra dialogue before collection<textarea id="pickupPre" rows="2" placeholder="Optional, one box per line">${esc(initial.pre.join('\n'))}</textarea></label><label>Extra dialogue after successful collection<textarea id="pickupPost" rows="2" placeholder="Optional, one box per line">${esc(initial.post.join('\n'))}</textarea></label></div>
 <h4>Event sequence</h4><ol id="pickupSequence"></ol>
 <p class="hint-line">${bound?'Native binding reviewed. Source queue owns this version; remove the linked review before editing.':'No ROM needed. This is a portable item name, not a guessed native numeric ID. Attach matching source to review the item, pocket and collection flag before native export.'}</p>
 <p id="pickupReviewStatus" role="status"></p>
 ${old?'<div class="smart-actions"><button type="button" id="pickupReview">Review matching source</button><button type="button" id="pickupRemove">Remove pickup</button>'+(bound?'<button type="button" id="pickupUnqueue">Edit draft (remove source review)</button>':'')+'</div>':''}`,()=>{
   if(bound)return;
   const p=collect(),runtime={action:'pickup',trigger:'interact',enabled:true,blocksMovement:false,itemAppearance:p.kind,pickup:p};
   validatePortablePickup(runtime);
   const n={id:old?.id||uid(),x,y,kind:'event',title:p.item.name+(p.quantity>1?' ×'+p.quantity:''),text:'',runtime};
   api.change(()=>{if(old)Object.assign(old,n);else map.markers.push(n);});api.refresh();api.toast('Item pickup saved. Native binding is pending source review.');
 },bound?'Close':'Save pickup');
 const kindField=$('#pickupKind'),name=$('#pickupName'),symbol=$('#pickupSymbol'),qty=$('#pickupQuantity'),search=$('#pickupSearch'),sel=$('#pickupChoice');
 kindField.value=initial.kind;
 const collect=()=>({version:1,kind:kindField.value,item:{name:name.value.trim(),...(symbol.value.trim()?{symbol:symbol.value.trim()}: {})},quantity:qty.valueAsNumber,pre:kindField.value==='visible'?$('#pickupPre').value.split('\n').map(s=>s.trim()).filter(Boolean):[],post:kindField.value==='visible'?$('#pickupPost').value.split('\n').map(s=>s.trim()).filter(Boolean):[]});
 const draw=()=>{const p=collect(),choice=attached.find(i=>i.symbol===p.item.symbol);$('#pickupExtras').hidden=p.kind==='hidden';$('#pickupSequence').replaceChildren(...pickupSequence({...p,item:{name:p.item.name||'selected item'}},choice?.pocket).map(t=>{const li=document.createElement('li');li.textContent=t;return li;}));};
 const filter=()=>{const q=search.value;const list=sortItemChoices(choices.filter(i=>i.symbol===symbol.value||itemSearchMatch(q,i.name,i.symbol)),i=>i.name,i=>i.symbol);sel.replaceChildren(new Option('Custom item / name',''),...list.map(i=>new Option(i.name+(i.pocket?' · '+i.pocket:''),i.symbol)));sel.value=symbol.value;};
 search.oninput=filter;search.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();e.stopPropagation();filter();}});sel.onchange=()=>{const i=choices.find(i=>i.symbol===sel.value);if(i){name.value=i.name;symbol.value=i.symbol;}else symbol.value='';draw();};
 for(const el of [kindField,name,symbol,qty,$('#pickupPre'),$('#pickupPost')])el.oninput=draw;
 filter();draw();
 if(bound)for(const el of [kindField,name,symbol,qty,search,sel,$('#pickupPre'),$('#pickupPost')])el.disabled=true;
 if(old){
  $('#pickupReview').onclick=async()=>{try{const message=await api.source().reviewPortablePickup(map,old);$('#pickupReviewStatus').textContent=message;api.refresh();api.close();api.toast(message);}catch(e){$('#pickupReviewStatus').textContent=e.message;}};
  if(bound)$('#pickupUnqueue').onclick=async()=>{try{await api.source().removePortablePickup(map,old);api.refresh();await editPortablePickup(api,map,old,x,y);}catch(e){$('#pickupReviewStatus').textContent=e.message;}};
  $('#pickupRemove').onclick=async()=>{try{if(bound)await api.source().removePortablePickup(map,old);api.change(()=>{map.markers=map.markers.filter(n=>n.id!==old.id);});api.close();api.refresh();}catch(e){$('#pickupReviewStatus').textContent=e.message;}};
 }
}
