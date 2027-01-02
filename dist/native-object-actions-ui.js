// Ordered action cards for the ordinary Map Maker native Events inspector.
import {dialogueComposerMarkup,mountDialogueComposer,readFieldDialogueMetrics,dialoguePreviewSteps,assertFieldDialogueLayout} from './native-dialogue-composer.js';
import {validateDialogueText} from './source-map-dialogue.js';
import {validateNativeObjectActions} from './native-object-actions-format.js';

const $=s=>document.querySelector(s);
const names={facePlayer:'Face player',cry:'Play Pokémon cry',seen:'Add Pokémon to seen Pokédex',say:'Show dialogue',wait:'Wait'};
const speciesName=s=>String(s).replace(/^SPECIES_/,'').replaceAll('_',' ').toLowerCase().replace(/\b\w/g,c=>c.toUpperCase());
export function nativeObjectActionDescription(a){
 if(a.type==='facePlayer')return 'Faces the player.';
 if(a.type==='cry')return 'Plays '+speciesName(a.species)+'’s cry.';
 if(a.type==='seen')return 'Marks '+speciesName(a.species)+' as seen in the Pokédex if the player has received it.';
 if(a.type==='say')return 'Shows dialogue: '+dialoguePreviewSteps(a.text).map(r=>r.text).join(' / ');
 if(a.type==='wait')return 'Waits '+a.frames+' frames.';
 return 'Unknown action.';
}
export function openNativeObjectActionsEditor({name,actions,species,files,modal,restore,esc,save,error,toast}){
 const draft=structuredClone(actions),metrics=readFieldDialogueMetrics(files),charmap=new TextDecoder().decode(files.get('charmap.txt'));
 const sorted=[...species].sort((a,b)=>speciesName(a).localeCompare(speciesName(b)));
 const defaultSpecies=draft.find(a=>a.species)?.species||sorted[0];
 const title='Edit interaction · '+name;
 const edit=(i,initial)=>{
  let a=structuredClone(initial??draft[i]);const isNew=initial!==undefined;
  let childOpen=false;const commit=v=>{if(isNew)draft.splice(i,0,v);else draft[i]=v;if(childOpen)restore();render(true);};
  const back='<button type="button" id="nativeActionBack">← Back to actions</button>';
  const appendBack=()=>$('#nativeActionBack').onclick=restore;
  if(a.type==='facePlayer'){commit(a);return;}
  if(a.type==='say'){
   let composer;childOpen=true;modal(names[a.type]+' · '+name,back+'<p>Write the dialogue and preview each box using this source game’s native font.</p>'+dialogueComposerMarkup,()=>{try{const text=composer.read();validateDialogueText(text,charmap);assertFieldDialogueLayout(text,metrics);commit({type:'say',text});return false;}catch(e){error(e);return false;}},'Save action');
   composer=mountDialogueComposer($('#nativeDialogueComposer'),v=>validateDialogueText(v,charmap),metrics);composer.set(a.text);appendBack();return;
  }
  if(a.type==='wait'){
   childOpen=true;modal(names[a.type]+' · '+name,back+'<label>Frames (1–300)<input id="nativeActionWait" type="number" min="1" max="300" value="'+a.frames+'"></label><p class="hint-line">60 frames is approximately one second in a GBA game.</p>',()=>{try{const frames=$('#nativeActionWait').valueAsNumber;validateNativeObjectActions([{type:'wait',frames}]);commit({type:'wait',frames});return false;}catch(e){error(e);return false;}},'Save action');appendBack();return;
  }
  const note=a.type==='seen'?'This marks the Pokémon as seen only if the player already has the Pokédex. It does not mark it as caught.':'Plays this native Pokémon’s cry, then waits for it to finish.';
  childOpen=true;modal(names[a.type]+' · '+name,back+'<p>'+esc(note)+'</p><label>Find Pokémon<input id="nativeActionSpeciesSearch" type="search" placeholder="Search Pokémon" autocomplete="off"></label><label>Pokémon<select id="nativeActionSpecies"></select></label>',()=>{const v=$('#nativeActionSpecies').value;if(!sorted.includes(v)){toast('Choose a Pokémon from this source.');return false;}commit({type:a.type,species:v});return false;},'Save action');
  let selected=a.species;const draw=()=>{const q=$('#nativeActionSpeciesSearch').value.trim().toLowerCase(),rows=sorted.filter(s=>s===selected||speciesName(s).toLowerCase().includes(q));$('#nativeActionSpecies').innerHTML=rows.map(s=>'<option value="'+esc(s)+'" '+(s===selected?'selected':'')+'>'+esc(speciesName(s))+'</option>').join('');};
  $('#nativeActionSpecies').onchange=()=>{selected=$('#nativeActionSpecies').value;};
  $('#nativeActionSpeciesSearch').oninput=draw;draw();appendBack();
 };
 function render(replace){
  const controlStyle='style="min-width:0;min-height:44px;width:100%;padding:6px;white-space:nowrap;font-size:12px"';
  const entries=draft.map((a,i)=>'<article class="studio-record" style="display:block;padding:9px 10px;margin:7px 0"><b>'+(i+1)+'. '+esc(names[a.type])+'</b>'+(a.type==='facePlayer'?'':'<p style="margin:4px 0 6px;line-height:1.35">'+esc(nativeObjectActionDescription(a))+'</p>')+'<div class="studio-actions" style="display:grid;grid-template-columns:repeat('+(a.type==='facePlayer'?3:4)+',minmax(0,1fr));gap:5px;max-width:none;width:100%;margin-top:6px">'+(a.type==='facePlayer'?'':'<button type="button" '+controlStyle+' data-native-action-edit="'+i+'">Edit</button>')+'<button type="button" '+controlStyle+' data-native-action-up="'+i+'" '+(i===0?'disabled':'')+' aria-label="Move action '+(i+1)+' up">↑ Up</button><button type="button" '+controlStyle+' data-native-action-down="'+i+'" '+(i===draft.length-1?'disabled':'')+' aria-label="Move action '+(i+1)+' down">↓ Down</button><button type="button" '+controlStyle+' data-native-action-remove="'+i+'">Remove</button></div></article>').join('');
  const body='<p style="margin:0 0 6px">Actions run in order. Add, edit or reorder them; the NPC stays in place.</p><div style="position:sticky;top:0;z-index:2;background:var(--paper);padding:6px 0 8px"><div style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:7px;align-items:end"><label style="min-width:0;margin:0">Action<select id="nativeActionType" style="min-height:44px;width:100%">'+Object.entries(names).map(([k,v])=>'<option value="'+k+'">'+esc(v)+'</option>').join('')+'</select></label><button id="nativeAddAction" type="button" style="min-height:44px;white-space:nowrap" '+(draft.length>=16?'disabled':'')+'>＋ Add action</button></div></div><div id="nativeActionRows">'+(entries||'<p>No actions. Interacting will do nothing.</p>')+'</div><p class="hint-line">These native actions are reviewed for this source. Movement routes, trainer battles, custom conditions and item rewards use their own reviewed tools; complex original scripts are not overwritten here.</p>';
  const submit=async()=>{validateNativeObjectActions(draft);await save(structuredClone(draft));};
  (replace?modal.replace:modal)(title,body,submit,'Save interaction');
  document.querySelectorAll('[data-native-action-edit]').forEach(b=>b.onclick=()=>edit(+b.dataset.nativeActionEdit));
  document.querySelectorAll('[data-native-action-remove]').forEach(b=>b.onclick=()=>{draft.splice(+b.dataset.nativeActionRemove,1);render(true);});
  for(const [attr,delta] of [['up',-1],['down',1]])document.querySelectorAll('[data-native-action-'+attr+']').forEach(b=>b.onclick=()=>{const i=+b.dataset[attr==='up'?'nativeActionUp':'nativeActionDown'],j=i+delta;if(j<0||j>=draft.length)return;[draft[i],draft[j]]=[draft[j],draft[i]];render(true);});
  $('#nativeAddAction').onclick=()=>{const type=$('#nativeActionType').value;if(draft.length>=16)return;const a=type==='facePlayer'?{type}:type==='say'?{type,text:'Hello there!'}:type==='wait'?{type,frames:30}:{type,species:defaultSpecies};if((type==='cry'||type==='seen')&&!defaultSpecies){toast('Native Pokémon catalog is unavailable.');return;}edit(draft.length,a);};
 }
 render(false);
}
