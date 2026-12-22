import {sourceMoveEffectMoves,SOURCE_MOVE_CONDITIONS,SOURCE_MOVE_EFFECTS,validateSourceMoveRules} from './source-move-effects.js';
const fresh=()=>({condition:'hit',effect:'burn',chance:30});
export function sourceMoveEffectsUI({api,files,settings,content,actions,button,review,render}){
 const esc=api.esc,$=q=>content.querySelector(q);
 const moves=sourceMoveEffectMoves(files,settings.engine);
 if(!moves.length){content.innerHTML='<p>Native move effects are locked for this source. Attach the supported Emerald Expansion source to add executable effects. The ROM move editor’s extra-effect plans remain notes.</p>';actions('');return;}
 const queued=settings.moveEffects||[];
 content.innerHTML=`<p>Add up to three ordered secondary effects to an existing plain damaging move. Rebuild to play. Already-scripted, status and multi-target moves are not replaced.</p>
 <label>Search move names or IDs<input id="sourceMoveSearch" type="search"></label>
 <label>Move<select id="sourceMovePick"></select></label>
 <div id="sourceMoveRows"></div>
 <h3>Queued native moves</h3>${queued.map(b=>`<p><b>${esc(b.move)}</b> · ${b.rules.length} ordered effect${b.rules.length===1?'':'s'} <button type="button" data-remove-native-move="${esc(b.move)}">Remove</button></p>`).join('')||'<p>No changes queued.</p>'}
 <p>Each row is checked in order by the engine. Type and ability immunities, target protection and the engine’s usual secondary-effect rules still apply.</p>`;
 actions(button('sourceMoveSave','Queue native effects','class="primary"'));
 let rules=[fresh()];
 function list(){
  const s=$('#sourceMoveSearch').value.toLowerCase(),select=$('#sourceMovePick'),prior=select.value;
  select.innerHTML=moves.filter(m=>(m.id+' '+m.name).toLowerCase().includes(s)).map(m=>`<option value="${esc(m.id)}">${esc(m.name)} · ${esc(m.id)}</option>`).join('');
  if([...select.options].some(o=>o.value===prior))select.value=prior;
  if(select.value!==prior)load();
 }
 function load(){rules=structuredClone(queued.find(b=>b.move===$('#sourceMovePick').value)?.rules||[fresh()]);draw();}
 function choose(k,rs,value){return Object.entries(rs).map(([key,text])=>`<option value="${key}" ${value===key?'selected':''}>${esc(k==='effect'?text[0]:text)}</option>`).join('');}
 function draw(){
  $('#sourceMoveRows').innerHTML=rules.map((r,i)=>`<fieldset><legend>Effect ${i+1}</legend>
   <label>If<select data-key="condition" data-row="${i}">${choose('condition',SOURCE_MOVE_CONDITIONS,r.condition)}</select></label>
   <label>Then<select data-key="effect" data-row="${i}">${choose('effect',SOURCE_MOVE_EFFECTS,r.effect)}</select></label>
   <label>Chance (%)<input data-key="chance" data-row="${i}" type="number" min="1" max="100" step="1" value="${r.chance}"></label>
   <button type="button" data-move-up="${i}" ${i?'':'disabled'}>Move earlier</button>
   <button type="button" data-move-delete="${i}" ${rules.length>1?'':'disabled'}>Remove effect</button></fieldset>`).join('')
    +`<button type="button" id="sourceMoveAdd" ${rules.length<3?'':'disabled'}>Add effect</button>`;
  content.querySelectorAll('[data-key]').forEach(e=>e.onchange=()=>sync(e));
  $('#sourceMoveAdd').onclick=()=>{syncAll();rules.push(fresh());draw();};
  content.querySelectorAll('[data-move-up]').forEach(e=>e.onclick=()=>{syncAll();const i=+e.dataset.moveUp;[rules[i-1],rules[i]]=[rules[i],rules[i-1]];draw();});
  content.querySelectorAll('[data-move-delete]').forEach(e=>e.onclick=()=>{syncAll();rules.splice(+e.dataset.moveDelete,1);draw();});
  content.ownerDocument.querySelector('#sourceMoveSave').disabled=!$('#sourceMovePick').value;
 }
 function sync(e){const k=e.dataset.key;rules[+e.dataset.row][k]=k==='chance'?Number(e.value):e.value;}
 function syncAll(){content.querySelectorAll('[data-key]').forEach(sync);}
 $('#sourceMoveSearch').oninput=list;
 $('#sourceMovePick').onchange=load;list();load();
 content.ownerDocument.querySelector('#sourceMoveSave').onclick=()=>{try{
  const move=$('#sourceMovePick').value;syncAll();validateSourceMoveRules(rules);
  const next=[...queued.filter(b=>b.move!==move),{move,rules:structuredClone(rules)}];
  review(next);api.change(()=>settings.moveEffects=next);api.refresh();render();
 }catch(e){api.error(e);}};
 content.querySelectorAll('[data-remove-native-move]').forEach(e=>e.onclick=()=>{const next=queued.filter(b=>b.move!==e.dataset.removeNativeMove);api.change(()=>settings.moveEffects=next);api.refresh();render();});
}
