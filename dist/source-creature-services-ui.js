import {inspectSourceCreatureServices,queueSourceCreatureServices,SERVICE_DIALOGUE_KEYS,serviceDefaults} from './source-creature-services.js';
import {trainerStatMarkup,bindTrainerStats,mountTrainerMoves} from './source-trainer-party-ui.js';
import {sourceEncounterAvatar,paintEncounterAvatar} from './encounter-avatars.js';
const nice=x=>x?.replace(/^(SPECIES|ITEM|NATURE|ABILITY|OBJ_EVENT_GFX)_/,'').toLowerCase().replace(/_/g,' ').replace(/\b[a-z]/g,c=>c.toUpperCase())||'None';
const labels={gift:'Gift Pokémon',trade:'Trade Pokémon',tradeback:'Trade-back evolution service'};
export function sourceCreatureServicesUI(api,{files,settings,content,actions,button,status,state}){
 let v;const esc=api.esc,$=id=>content.querySelector('#'+id);try{v=inspectSourceCreatureServices(files,settings.engine);}catch(e){content.innerHTML='<p class="callout">'+esc(e.message)+'</p>';actions('');return;}
 if(!v){content.innerHTML='<p class="callout">Attach a verified native Yellow/H&S source ZIP. A map JSON or compiled GBA alone does not support these native Pokémon services.</p>';actions('');return;}
 const project=api.project(),key='pokebacon:creature-service:'+JSON.stringify([project.id,settings.archiveId]);
 let queued=structuredClone(settings.sourceCreatureServices?.entries||[]),editIndex=null,dirty=false,stored=false;
 const initial=state.creatureServiceTile||{},kind=state.creatureServiceKind||'gift';delete state.creatureServiceTile;delete state.creatureServiceKind;
 const preferred=v.catalog.species.includes('SPECIES_PIKACHU')?'SPECIES_PIKACHU':v.catalog.species[0];
 const newDraft=(k=kind)=>({slot:v.entries.length+queued.length,kind:k,name:labels[k],map:v.catalog.maps.has(initial.map)?initial.map:[...v.catalog.maps.keys()][0],x:initial.x??0,y:initial.y??0,gfx:v.catalog.gfx.find(x=>x==='OBJ_EVENT_GFX_GENTLEMAN')||v.catalog.gfx[0],facing:'down',once:k!=='tradeback',fee:k==='tradeback'?500:0,dialogue:serviceDefaults(k),...(k==='tradeback'?{}:{member:k==='gift'?{species:preferred,level:5}:{species:preferred,ivs:[15,15,15,15,15,15],ability:0,nature:'NATURE_HARDY'}}),...(k==='trade'?{requested:v.catalog.species.includes('SPECIES_RATTATA')?'SPECIES_RATTATA':v.catalog.species[0],nickname:'PIKA',otName:'TRADER',otGender:'MALE'}:{})});
 let draft=newDraft();
 try{const saved=JSON.parse(localStorage.getItem(key));if(saved&&saved.draft&&saved.draft.map===initial.map&&saved.draft.x===initial.x&&saved.draft.y===initial.y&&v.catalog.maps.has(saved.draft.map)&&labels[saved.draft.kind]&&(saved.editIndex===null||queued[saved.editIndex])){draft=saved.draft;editIndex=saved.editIndex;dirty=true;stored=true;}}catch{}
 const saveDraft=()=>{dirty=true;try{localStorage.setItem(key,JSON.stringify({draft,editIndex}));stored=true;}catch{stored=false;status('Draft is retained in this editor only. Queue or discard before leaving.');}};
 const clearDraft=()=>{try{localStorage.removeItem(key);}catch{}dirty=false;stored=false;editIndex=null;};
 state.creatureServiceCanLeave=()=>{if(dirty&&!stored)throw Error('Queue or discard the unqueued Pokémon service before leaving.');};
 const select=(id,label,choices,value,blank=null)=>'<label>'+esc(label)+'<select id="'+id+'">'+(blank?'<option value="">'+esc(blank)+'</option>':'')+choices.map(([k,n])=>'<option value="'+esc(String(k))+'"'+(String(k)===String(value)?' selected':'')+'>'+esc(n)+'</option>').join('')+'</select></label>';
 const input=(id,label,value,min=null,max=null)=>'<label>'+esc(label)+'<input id="'+id+'" value="'+esc(String(value??''))+'" '+(min===null?'maxlength="50"':'type="number" inputmode="numeric" min="'+min+'" max="'+max+'" step="1"')+'></label>';
 const selectSpecies=(id,label,value)=>select(id,label,v.catalog.species.map(x=>[x,nice(x)]),value);
 function render(){
  content.innerHTML='<h3>Pokémon gifts &amp; trades</h3><p>Place a native NPC on the attached source map. Gift Pokémon use the native party/PC grant. Normal trades use the real trade scene. Trade-back evolves your exact existing party Pokémon using the native trade-evolution rules and returns it to you; no replacement Pokémon is manufactured.</p>'+
  (dirty?'<p class="callout">Unqueued draft restored or in progress.</p>':'')+
  select('csKind','Service type',Object.entries(labels),draft.kind)+input('csName','NPC name (editor label)',draft.name)+'<p><b>Map:</b> '+esc(draft.map)+' · selected tile ('+draft.x+', '+draft.y+')</p>'+
  
  select('csGfx','NPC graphic',v.catalog.gfx.map(x=>[x,nice(x)]),draft.gfx)+select('csFace','Facing',['up','down','left','right'].map(x=>[x,nice(x)]),draft.facing)+
  (draft.kind==='gift'?'<label><input type="checkbox" id="csOnce" '+(draft.once?'checked':'')+'> One-time gift (saved flag after successful receipt)</label><label><input type="checkbox" id="csFriendship" '+(draft.maxFriendship?'checked':'')+'> Require maximum happiness of any non-egg Pokémon in party</label>'+(draft.maxFriendship?'<label>Not yet eligible<textarea id="csLocked" rows="2">'+esc(draft.lockedDialogue||'Your Pokémon do not trust you completely yet.')+'</textarea></label>':'')+'':'')+
  (draft.kind==='tradeback'?input('csFee','Trade-back fee (0 = free)',draft.fee,0,9999999)+'<p class="hint-line">No fee for decline, lack of funds, invalid Pokémon or no valid native trade evolution. A full party is allowed: your own slot is retained. Partner-specific trades and randomised evolution methods are not available with this service.</p>':'<div id="csMember"></div>')+
  '<h4>Dialogue</h4>'+visibleDialogue().map(k=>'<label>'+esc(nice(k))+'<textarea data-cs-dialogue="'+k+'" maxlength="420" rows="2">'+esc(draft.dialogue[k])+'</textarea></label>').join('')+
  '<h4>Queued NPCs ('+queued.length+')</h4><div id="csQueued"></div><p class="hint-line">Installed source records: '+v.entries.length+' / 16 reserved service slots. Export and rebuild the reviewed matching source to install. Previously installed services are retained.</p>';
  actions(button('csQueue','Queue service','class="primary"')+button('csDiscard','Discard draft'));
  for(const [id,k]of [['csName','name'],['csGfx','gfx'],['csFace','facing']])$(id).oninput=()=>{draft[k]=$(id).value;saveDraft();};
  for(const [id,k]of [['csX','x'],['csY','y'],['csFee','fee']])if($(id))$(id).oninput=()=>{draft[k]=$(id).valueAsNumber;saveDraft();};
  if($('csOnce'))$('csOnce').onchange=()=>{draft.once=$('csOnce').checked;saveDraft();};
  if($('csFriendship'))$('csFriendship').onchange=()=>{draft.maxFriendship=$('csFriendship').checked;if(draft.maxFriendship)draft.lockedDialogue??='Your Pokémon do not trust you completely yet.';else delete draft.lockedDialogue;saveDraft();render();};if($('csLocked'))$('csLocked').oninput=()=>{draft.lockedDialogue=$('csLocked').value;saveDraft();};
  $('csKind').onchange=()=>{const old=draft,n=newDraft($('csKind').value);Object.assign(n,{slot:old.slot,map:old.map,x:old.x,y:old.y,gfx:old.gfx,facing:old.facing});draft=n;saveDraft();render();};
  content.querySelectorAll('[data-cs-dialogue]').forEach(el=>el.oninput=()=>{draft.dialogue[el.dataset.csDialogue]=el.value;saveDraft();});
  if(draft.kind!=='tradeback')renderMember();
  $('csQueued').innerHTML=queued.map((e,i)=>'<article class="studio-record"><span><b>'+esc(e.name)+'</b><small>'+esc(labels[e.kind]+' · '+e.map+' ('+e.x+', '+e.y+')')+'</small></span><button type="button" data-cs-edit="'+i+'">Edit queued service</button><button type="button" data-cs-remove="'+i+'">Remove from queue</button></article>').join('');
  content.querySelectorAll('[data-cs-edit]').forEach(b=>b.onclick=()=>{if(dirty){api.error(Error('Queue or discard your current draft first.'));return;}editIndex=+b.dataset.csEdit;draft=structuredClone(queued[editIndex]);render();});
  content.querySelectorAll('[data-cs-remove]').forEach(b=>b.onclick=()=>{try{if(dirty)throw Error('Queue or discard your current draft first.');const entries=queued.filter((_,i)=>i!==+b.dataset.csRemove).map((e,i)=>({...e,slot:v.entries.length+i}));api.change(()=>{if(entries.length)settings.sourceCreatureServices=queueSourceCreatureServices(files,settings.engine,entries);else delete settings.sourceCreatureServices;});queued=entries;draft=newDraft();api.refresh();render();}catch(e){api.error(e);}});
  document.getElementById('csQueue').onclick=()=>{try{if(project.sourceEngine!==settings)throw Error('Active source changed.');const entries=structuredClone(queued);if(editIndex===null)entries.push(draft);else entries[editIndex]=draft;const q=queueSourceCreatureServices(files,settings.engine,entries);api.change(()=>{settings.sourceCreatureServices=q;});queued=structuredClone(q.entries);clearDraft();draft=newDraft();api.refresh();render();status('Native NPC service queued. Review and export to rebuild.');}catch(e){api.error(e);}};
  document.getElementById('csDiscard').onclick=()=>{if(dirty&&!confirm('Discard this unqueued NPC draft?'))return;clearDraft();draft=newDraft();render();};
 }
 function visibleDialogue(){return draft.kind==='gift'?['offer','decline','party','pc','full',...(draft.once?['after']:[])]:draft.kind==='trade'?['offer','decline','wrong','success','after']:['offer','confirm','decline','notEvo','funds','success'];}
 function renderMember(){
  const m=draft.member,c=v.catalog.trainer,gift=draft.kind==='gift',slots=v.catalog.slots.get(m.species)||new Map(),wrap=$('csMember');
  wrap.innerHTML='<h4>'+(gift?'Gift Pokémon':'Pokémon offered by this NPC')+'</h4><div style="display:grid;grid-template-columns:40px minmax(0,1fr);align-items:center;gap:.45rem"><canvas id="csAvatar" width="32" height="32" style="width:40px;image-rendering:pixelated"></canvas>'+selectSpecies('csSpecies','Pokémon',m.species)+'</div>'+
  (gift?input('csLevel','Level',m.level,1,100):'<p class="hint-line">Native trade receives a Pokémon at the level of the one you hand over, with the NPC as its original trainer.</p>'+selectSpecies('csRequested','Pokémon requested',draft.requested)+input('csNickname','Offered nickname',draft.nickname)+input('csOtName','Original trainer name',draft.otName)+select('csOtGender','Original trainer gender',[['MALE','Male'],['FEMALE','Female']],draft.otGender))+
  select('csHeld','Held item',[...c.items.keys()].sort().filter(x=>gift||!x.includes('MAIL')).map(x=>[x,nice(x)]),m.item,'None')+
  select('csNature','Nature',[...c.nature.keys()].map(x=>[x,nice(x)]),m.nature,gift?'Native generated':null)+
  select('csAbility','Ability',[...slots].map(([n,id])=>[n,nice(id)+(n===2?' (hidden)':'')]),m.ability,gift?'Native generated':null)+
  (gift?'<label><input type="checkbox" id="csSetIv" '+(m.ivs?'checked':'')+'> Set exact IVs (otherwise native generated)</label><label><input type="checkbox" id="csSetEv" '+(m.evs?'checked':'')+'> Set EVs (otherwise native defaults)</label>':'<p class="hint-line">Native fixed trade IVs; game challenge settings may override them.</p>')+'<div id="csStats">'+trainerStatMarkup(m,esc)+'</div>'+
  (gift?select('csShiny','Shininess',[['native','Native generated'],['always','Always shiny'],['never','Never shiny']],m.shiny||'native')+'<div id="csMoves"></div>':'<p class="hint-line">Normal trades retain the engine-selected level-up moves and native trade animation.</p>');
  const avatar=$('csAvatar');paintEncounterAvatar(avatar,null,nice(m.species));sourceEncounterAvatar(files,m.species).then(icon=>{if(avatar.isConnected)paintEncounterAvatar(avatar,icon,nice(m.species));});
  $('csSpecies').onchange=()=>{m.species=$('csSpecies').value;delete m.moves;delete m.allowNonstandard;delete m.ability;if(!gift){m.ability=[...(v.catalog.slots.get(m.species)||new Map()).keys()][0]??0;draft.nickname=nice(m.species).replace(/[^A-Za-z0-9 ]/g,'').slice(0,12).toUpperCase();}saveDraft();renderMember();};
  for(const [id,k]of [['csHeld','item'],['csNature','nature'],['csAbility','ability'],['csShiny','shiny']])if($(id))$(id).onchange=()=>{const val=$(id).value;if(!val||val==='native')delete m[k];else m[k]=k==='ability'?Number(val):val;saveDraft();};
  if(gift)$('csLevel').oninput=()=>{m.level=$('csLevel').valueAsNumber;movePanel?.refreshLevel();saveDraft();};
  else for(const [id,k]of [['csRequested','requested'],['csNickname','nickname'],['csOtName','otName'],['csOtGender','otGender']])$(id).oninput=()=>{draft[k]=['nickname','otName'].includes(k)?$(id).value.toUpperCase():$(id).value;saveDraft();};
  for(const kind of ['ivs','evs']){const checkbox=$('csSet'+(kind==='ivs'?'Iv':'Ev'));if(checkbox)checkbox.onchange=()=>{if(checkbox.checked)m[kind]=Array(6).fill(kind==='ivs'?15:0);else delete m[kind];saveDraft();renderMember();};
   for(const el of wrap.querySelectorAll('[data-party-stat="'+kind+'"]')){el.disabled=!m[kind];if(!gift&&kind==='evs')el.closest('label').hidden=true;}}
  if(!gift)wrap.querySelector('[data-party-ev-total]').hidden=true;
  bindTrainerStats($('csStats'),m,saveDraft);
  const movePanel=gift?mountTrainerMoves($('csMoves'),{member:m,catalog:c,esc,onChange:saveDraft}):null;
 }
 render();
}
