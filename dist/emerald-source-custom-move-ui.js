import {SOURCE_MOVE_EFFECTS,SOURCE_MOVE_CONDITIONS,supportsSourceMoveEffects} from './source-move-effects.js';
import {CUSTOM_MOVE_ANIMATIONS,CUSTOM_MOVE_TYPES,CUSTOM_MOVE_TEMPLATE,CUSTOM_MOVE_CATEGORIES,CUSTOM_MOVE_LEARNERS,customMoveProfile,compactCustomMoveProfile,supportsCustomSourceMove} from './emerald-source-custom-move.js';

export function customSourceMoveUI({api,settings,files,content,actions,button,render,review}){
 const esc=api.esc,$=q=>content.querySelector(q),get=q=>$.call(null,'#'+q).value;
 const has=settings.customSourceMove!==undefined;
 const can=supportsCustomSourceMove(files,settings.engine);
 if(!can){
  content.innerHTML='<p>Creating a move is locked for this source. Import the supported Emerald Expansion source to use it.</p>';
  actions(has?button('customMoveRemove','Remove queued move'):'');
 }else{
  const b=customMoveProfile(settings.customSourceMove||CUSTOM_MOVE_TEMPLATE);
  const canRules=supportsSourceMoveEffects(files,settings.engine);
  let rules=structuredClone(b.rules||[]);
  const options=(list,value)=>list.map(k=>`<option value="${k}" ${k===value?'selected':''}>${k[0]+k.slice(1).toLowerCase()}</option>`).join('');
  content.innerHTML=`<p>Make one new single-target damaging move from the Stone Tap template, without replacing an existing move. Choose which starter learns it by levelling up. Category determines the damage stats; contact is independent of category. Requires a source rebuild.</p>
   <label>Name<input id="customMoveName" maxlength="16" value="${esc(b.name)}"></label>
   <label>Type<select id="customMoveType">${options(CUSTOM_MOVE_TYPES,b.type)}</select></label>
   <label>Power<input id="customMovePower" type="number" min="1" max="250" step="1" value="${b.power}"></label>
   <label>PP<input id="customMovePP" type="number" min="1" max="40" step="1" value="${b.pp}"></label>
   <label>Accuracy (%)<input id="customMoveAccuracy" type="number" min="1" max="100" step="1" required value="${b.accuracy}"></label>
   <label>Damage category<select id="customMoveCategory">${options(CUSTOM_MOVE_CATEGORIES,b.category)}</select></label>
   <label>Makes contact <input id="customMoveContact" type="checkbox"${b.contact?' checked':''}></label>
   <label>Learner<select id="customMoveLearner">${options(CUSTOM_MOVE_LEARNERS,b.learner)}</select></label>
   <label>Learn at level<input id="customMoveLevel" type="number" min="1" max="100" step="1" required value="${b.level}"></label>
   <label>Existing animation<select id="customMoveAnimation">${options(Object.keys(CUSTOM_MOVE_ANIMATIONS),b.animation)}</select></label>
   <h3>Additional effects</h3>
   <p>${canRules?'Optional: apply up to three effects in order after a hit.':'Additional effects are locked: this battle runtime has not been verified.'}</p>
   <div id="customMoveRules"></div>
   <p>${has?'Queued for build: '+esc(b.name):'No new move queued.'}</p>
   <p>One new move per project. The existing move effects and ROM editors are separate. Older game builds cannot read this new move.</p>`;
  actions(button('customMoveSave',has?'Update queued move':'Queue new move','class="primary"')+(has?button('customMoveRemove','Remove queued move'):''));
  const ruleBox=$('#customMoveRules');
  const choice=(entries,value)=>Object.entries(entries).map(([key,label])=>`<option value="${key}"${value===key?' selected':''}>${esc(Array.isArray(label)?label[0]:label)}</option>`).join('');
  const syncRules=()=>{for(const el of ruleBox.querySelectorAll('[data-field]')){
   const {row,field}=el.dataset; rules[+row][field]=field==='chance'?Number(el.value):el.value;
  }};
  function renderRules(){
   if(!canRules){
    ruleBox.innerHTML=rules.length?'<button type="button" id="customMoveClearRules">Clear queued effects</button>':'';
    if(rules.length)$('#customMoveClearRules').onclick=()=>{rules=[];renderRules();};
    return;
   }
   ruleBox.innerHTML=rules.map((r,i)=>`<fieldset><legend>Effect ${i+1}</legend>
    <label>If<select data-field="condition" data-row="${i}">${choice(SOURCE_MOVE_CONDITIONS,r.condition)}</select></label>
    <label>Then<select data-field="effect" data-row="${i}">${choice(SOURCE_MOVE_EFFECTS,r.effect)}</select></label>
    <label>Chance (%)<input data-field="chance" data-row="${i}" type="number" min="1" max="100" step="1" value="${esc(String(r.chance))}"></label>
    <button type="button" data-earlier="${i}" ${i?'':'disabled'}>Move earlier</button>
    <button type="button" data-delete="${i}">Remove effect</button></fieldset>`).join('')
    +`<button type="button" id="customMoveAddRule" ${rules.length<3?'':'disabled'}>Add effect</button>`;
   $('#customMoveAddRule').onclick=()=>{syncRules();rules.push({condition:'hit',effect:'burn',chance:30});renderRules();};
   ruleBox.querySelectorAll('[data-earlier]').forEach(e=>e.onclick=()=>{syncRules();const i=+e.dataset.earlier;[rules[i-1],rules[i]]=[rules[i],rules[i-1]];renderRules();});
   ruleBox.querySelectorAll('[data-delete]').forEach(e=>e.onclick=()=>{syncRules();rules.splice(+e.dataset.delete,1);renderRules();});
  }
  renderRules();
  content.ownerDocument.querySelector('#customMoveSave').onclick=()=>{try{
   syncRules();
   const next=compactCustomMoveProfile({name:get('customMoveName').trim(),type:get('customMoveType'),power:Number(get('customMovePower')),pp:Number(get('customMovePP')),animation:get('customMoveAnimation'),accuracy:Number(get('customMoveAccuracy')),category:get('customMoveCategory'),contact:$('#customMoveContact').checked,learner:get('customMoveLearner'),level:Number(get('customMoveLevel')),...(rules.length?{rules:structuredClone(rules)}:{})});
   review(next);api.change(()=>settings.customSourceMove=next);api.refresh();render();
  }catch(e){api.error(e);}};
 }
 if(has)content.ownerDocument.querySelector('#customMoveRemove').onclick=()=>{api.change(()=>delete settings.customSourceMove);api.refresh();render();};
}
