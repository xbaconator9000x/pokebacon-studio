import{prizeProfile}from'./source-prize-catalog.js';
import{sourcePrizeCatalogUI}from'./source-prize-catalog-ui.js';
import{sortItemChoices,itemSearchMatch}from'./item-picker-order.js';
import{applySourceMartEdits,martItemName}from'./source-marts.js';
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const human=s=>s.replace(/_(?:Frlg|hns)$/i,'').replace(/_/g,' ').replace(/([a-z])([A-Z])/g,'$1 $2');
export function sourceMartsUI(api,{catalog,files,settings,content,actions,button,state,status}){
 const esc=api.esc, {items,meta,shops,existingOnly}=catalog;
 const prize=prizeProfile(files);
 if(!shops.length){content.innerHTML='<p>No supported PokéMart script was found in this source attachment. No files changed.</p>';actions('');return;}
 let shop=shops.find(c=>c.key===state.martShop)||shops.find(c=>c.stock)||shops[0],draft=[],baseline=[],scope='isolated',baseScope='isolated',slot=0,urls=new Map();
 const name=id=>meta.get(id)?.name||martItemName(id);
 content.innerHTML='<h3>PokéMart stock</h3><p>Change what a clerk sells without changing the item’s price. Choose a clerk or shared badge tier, then pick the items you want to sell. <a href="pokemart-stock-guide.html" target="_blank" rel="noopener">See the guide</a>.</p><label>Find a shop<input id="martFind" type="search" placeholder="Map, clerk or shop"></label><label>Shop and stock branch<select id="martShop"></select></label><p id="martInfo" aria-live="polite"></p><fieldset id="martFields"><legend>Stock</legend><label>Apply to<select id="martScope"><option value="isolated">Just this stock branch (make a copy)</option><option value="shared">Original table (all linked branches)</option></select></label><div id="martStock"></div><label>Find a native item<input id="martItemFind" type="search" placeholder="Potion, Poké Ball…"></label><label>Item<select id="martItem"></select></label><p><button type="button" id="martReplace">Replace selected</button> <button type="button" id="martAdd">Add to end</button></p><p><button type="button" id="martUp">Move up</button> <button type="button" id="martDown">Move down</button> <button type="button" id="martRemove">Remove selected</button></p></fieldset>';
 actions(button('martQueue','Queue stock change','class="primary"')+button('martDiscard','Discard unqueued change')+button('martRestore','Remove queued change'));
 const $=id=>content.querySelector('#'+id), a=id=>document.getElementById(id);
 const active=()=>settings.sourceMartEdits?.find(e=>e.key===shop.key);
 const shared=()=>settings.sourceMartEdits?.find(e=>e.arg===shop.arg&&e.scope==='shared');
 const dirty=()=>!same(draft,baseline)||(scope!==baseScope&&(!same(draft,shop.stock)||!!active()));
 const leave=()=>{if(dirty())throw Error('Queue or discard the PokéMart change before leaving.');for(const url of urls.values())URL.revokeObjectURL(url);urls=new Map();};
 state.martCanLeave=leave;
 const title=c=>c.dynamicTier?'Shared Johto stock · '+human(c.label.replace('sShopInventory_','').replace(/_PC$/,'') )+(c.label.endsWith('_PC')?' · Pokémon Center challenge':' · Normal'):human(c.map||c.path.split('/').pop().replace(/\.inc$/,''))+(c.actors.length?' · '+c.actors.map(a=>(a.map!==c.map?human(a.map)+' ':'')+'NPC '+a.number+' ('+a.x+', '+a.y+')').join(', '):'')+' · '+human(c.label)+(c.stock?'':' · read-only');
 function shopsList(){const q=$('martFind').value.toLowerCase();$('martShop').innerHTML=shops.filter(c=>c===shop||(title(c)+' '+c.arg).toLowerCase().includes(q)).map(c=>'<option value="'+esc(c.key)+'">'+esc(title(c))+'</option>').join('');$('martShop').value=shop.key;}
 function itemList(){const q=$('martItemFind').value,current=$('martItem').value,ids=sortItemChoices([...items.keys()].filter(id=>(!existingOnly.has(id)||shop.stock?.includes(id))&&itemSearchMatch(q,name(id),id)),name,id=>id);$('martItem').innerHTML=ids.map(id=>'<option value="'+esc(id)+'">'+esc(name(id))+'</option>').join('');if(ids.includes(current))$('martItem').value=current;}
 function icon(id){const p=meta.get(id)?.icon;if(!p||!files.get(p))return '';if(!urls.has(p))urls.set(p,URL.createObjectURL(new Blob([files.get(p)],{type:'image/png'})));return '<img width="24" height="24" alt="" style="image-rendering:pixelated;vertical-align:middle" src="'+esc(urls.get(p))+'"> ';}
 function enable(){const v=!!shop.stock, hasItem=!!$('martItem').value;$('martReplace').disabled=!v||!hasItem;$('martAdd').disabled=!v||!hasItem||draft.length>=50;$('martRemove').disabled=draft.length<=1;$('martUp').disabled=slot===0;$('martDown').disabled=slot>=draft.length-1;a('martQueue').disabled=!v||!dirty();a('martDiscard').disabled=!dirty();a('martRestore').disabled=!active();}
 function draw(){$('martStock').innerHTML=draft.map((id,i)=>'<button type="button" data-mart-row="'+i+'" aria-pressed="'+(i===slot)+'" style="display:block;text-align:left;width:100%">'+icon(id)+esc(name(id))+'</button>').join('');$('martStock').querySelectorAll('[data-mart-row]').forEach(n=>n.onclick=()=>{slot=+n.dataset.martRow;draw();$('martStock').querySelector('[data-mart-row="'+slot+'"]')?.focus();});enable();}
 function show(){state.martShop=shop.key;const q=active(),s=shared();baseline=[...(q?.after||s?.after||shop.stock||[])];draft=[...baseline];baseScope=scope=q?.scope||(shop.dynamicTier?'shared':'isolated');slot=0;shopsList();$('martFields').hidden=!shop.stock;$('martScope').value=scope;$('martScope').disabled=!!(shop.dynamicTier||shop.dynamicFixed);itemList();$('martInfo').textContent=shop.reason||(shop.dynamicTier?'Changes this badge tier for every clerk using shared Johto stock. Badge and challenge switching stay intact.':shop.dynamicFixed?'Starts with the zero-badge list. A queued change gives just this clerk branch a fixed list, replacing its badge and challenge variation. Other script branches are unaffected.':null)||(shop.linked===1?'One native stock branch':shop.linked+' native stock branches share this table')+(s&&s!==q?' · A linked stock edit is queued':'')+(q?' · Stock change queued':'')+'.';if(shop.actors.length>1)$('martInfo').textContent+=' '+shop.actors.length+' NPCs call this same script branch; all will see a local stock edit to it.';draw();}
 function save(restore=false){if(api.project().sourceEngine!==settings)throw Error('Active source changed. Reopen PokéMart stock.');const edits=(settings.sourceMartEdits||[]).filter(e=>e.key!==shop.key);if(!restore&&(!same(draft,shop.stock)||!!shared()&&scope==='isolated'))edits.push({key:shop.key,arg:shop.arg,before:shop.stock,after:[...draft],scope});applySourceMartEdits(files,files,{sourceMartEdits:edits.length?edits:undefined});api.change(()=>{if(edits.length)settings.sourceMartEdits=edits;else delete settings.sourceMartEdits;});api.refresh();show();status('PokéMart stock saved to this project. Review & build to export.');}
 $('martFind').oninput=shopsList;
 $('martShop').onchange=e=>{try{leave();shop=shops.find(c=>c.key===e.target.value)||shop;show();}catch(err){shopsList();api.error(err);}};
 $('martItemFind').oninput=()=>{itemList();enable();};$('martItemFind').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();e.stopPropagation();itemList();enable();}});$('martItem').onchange=enable;
 $('martScope').onchange=e=>{scope=e.target.value;enable();};
 $('martReplace').onclick=()=>{draft[slot]=$('martItem').value;draw();};
 $('martAdd').onclick=()=>{draft.push($('martItem').value);slot=draft.length-1;draw();};
 $('martRemove').onclick=()=>{draft.splice(slot,1);slot=Math.min(slot,draft.length-1);draw();};
 const move=d=>{const to=slot+d;if(to<0||to>=draft.length)return;[draft[to],draft[slot]]=[draft[slot],draft[to]];slot=to;draw();};
 $('martUp').onclick=()=>move(-1);$('martDown').onclick=()=>move(1);
 a('martQueue').onclick=()=>{try{save();}catch(e){api.error(e);}};
 a('martDiscard').onclick=show;
 a('martRestore').onclick=()=>{try{save(true);}catch(e){api.error(e);}};
 itemList();show();
 if(prize&&!prize.installed){const b=document.createElement('button');b.type='button';b.textContent='Game Corner prizes';b.onclick=()=>{try{leave();sourcePrizeCatalogUI(api,{catalog,files,settings,content,actions,button,state,status},()=>sourceMartsUI(api,{catalog,files,settings,content,actions,button,state,status}));}catch(e){api.error(e);}};content.prepend(b);}
}
