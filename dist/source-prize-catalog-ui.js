import{prizeProfile,applySourcePrizeCatalog}from'./source-prize-catalog.js';
export function sourcePrizeCatalogUI(api,opts,back){
 const{files,settings,content,actions,button,state,status}=opts,p=prizeProfile(files),esc=api.esc;
 if(!p||p.installed){api.error(Error('No editable reviewed Celadon prize profile attached.'));return;}
 let rows=structuredClone(settings.sourcePrizeCatalog?.rows||[]),baseline=JSON.stringify(rows);
 content.innerHTML='<h3>Game Corner prizes</h3><p>Set each reward, coin price, level and availability. Scrolling menus and native purchase checks are generated on export. Supported fossil prizes include inventory-based revival source changes; native verification is required.</p><button type="button" id="prizeBack">Back to PokéMart stock</button><label>Import catalogue JSON<input id="prizeImport" type="file" accept=".json,application/json"></label><p id="prizeCounts"></p><datalist id="prizeSpecies"></datalist><datalist id="prizeItems"></datalist><datalist id="prizeTMs"></datalist><div id="prizeRows"></div><button type="button" id="prizeAdd">Add prize</button>';
 const $=x=>content.querySelector('#'+x), labels={mon:'Pokémon',tm:'TM',held:'Battle item',evolution:'Evolution item',fossil:'Fossil'};
 for(const [id,values] of [['prizeSpecies',p.species],['prizeItems',p.items],['prizeTMs',p.tm.keys()]])$(id).innerHTML=[...values].sort().map(v=>'<option value="'+esc(v)+'"></option>').join('');
 function draw(){
  $('prizeCounts').textContent=rows.filter(r=>!r.late).length+' initial prizes · '+rows.length+' after Johto unlock';
  $('prizeRows').innerHTML=rows.map((r,i)=>'<details><summary>'+esc(r.name)+' · '+esc(String(r.coins))+' coins'+(r.late?' · Johto':'')+'</summary><label>Category<select data-i="'+i+'" data-k="kind">'+['mon','tm','held','evolution','fossil'].map(k=>'<option value="'+k+'" '+(r.kind===k?'selected':'')+'>'+labels[k]+'</option>').join('')+'</select></label><label>Name<input data-i="'+i+'" data-k="name" value="'+esc(r.name)+'"></label><label>Native ID<input list="'+(r.kind==='mon'?'prizeSpecies':r.kind==='tm'?'prizeTMs':'prizeItems')+'" data-i="'+i+'" data-k="id" value="'+esc(r.id)+'"></label><label>Coins<input data-i="'+i+'" data-k="coins" type="number" min="1" max="9999" value="'+esc(String(r.coins))+'"></label>'+(r.kind==='mon'?'<label>Level<input data-i="'+i+'" data-k="level" type="number" min="1" max="100" value="'+(r.level||1)+'"></label>':'')+'<label><input type="checkbox" data-i="'+i+'" data-k="late" '+(r.late?'checked':'')+'>After Johto unlock</label><button type="button" data-remove="'+i+'">Remove</button></details>').join('');
  $('prizeRows').querySelectorAll('[data-k]').forEach(e=>e.onchange=()=>{const r=rows[+e.dataset.i],k=e.dataset.k;r[k]=e.type==='checkbox'?e.checked:e.type==='number'?Number(e.value):e.value;if(k==='kind'){if(r.kind==='mon')r.level=1;else delete r.level;draw();}else{e.closest('details').querySelector('summary').textContent=r.name+' · '+r.coins+' coins'+(r.late?' · Johto':'');$('prizeCounts').textContent=rows.filter(r=>!r.late).length+' initial prizes · '+rows.length+' after Johto unlock';}});
  $('prizeRows').querySelectorAll('[data-remove]').forEach(e=>e.onclick=()=>{rows.splice(+e.dataset.remove,1);draw()});
 }
 const leave=()=>{if(JSON.stringify(rows)!==baseline)throw Error('Queue or discard Game Corner catalogue changes first.');};
 state.martCanLeave=leave;
 $('prizeBack').onclick=()=>{try{leave();back();}catch(e){api.error(e);}};
 $('prizeAdd').onclick=()=>{rows.push({kind:'mon',id:'ABRA',name:'Abra',coins:230,level:15,late:false});draw();};
 $('prizeImport').onchange=async e=>{try{const f=e.target.files[0];if(!f)return;const v=JSON.parse(await f.text());if(!Array.isArray(v.rows))throw Error('Expected a catalogue with rows.');rows=v.rows;draw();}catch(err){api.error(err);}finally{e.target.value='';}};
 actions(button('prizeQueue','Queue catalogue','class="primary"')+button('prizeDiscard','Discard unqueued changes'));
 document.getElementById('prizeQueue').onclick=()=>{try{const candidate={version:1,rows:structuredClone(rows)};applySourcePrizeCatalog(files,files,{sourcePrizeCatalog:candidate});api.change(()=>settings.sourcePrizeCatalog=candidate);baseline=JSON.stringify(rows);api.refresh();status('Prize catalogue queued. Export and native playtest required.');}catch(e){api.error(e);}};
 document.getElementById('prizeDiscard').onclick=()=>{rows=JSON.parse(baseline);draw();};draw();
}
