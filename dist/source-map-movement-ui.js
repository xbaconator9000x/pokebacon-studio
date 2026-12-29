import {inspectSourceMovements,queueSourceMovementEdit,lockedMovementStep,movementDelta} from './source-map-movements.js';
const title=k=>k.replace(/^.*?_Movement_/,'').replace(/_/g,' ').replace(/([a-z0-9])([A-Z])/g,'$1 $2');
const same=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
export function sourceMovementUI(api,{files,settings,content,actions,button,state,status}){
 const profiles=inspectSourceMovements(files,settings.engine),esc=api.esc;
 if(!profiles.length){content.innerHTML='<p class="callout">No reviewed native source movement sequences found.</p>';actions('');return;}
 let profile=profiles.find(p=>p.path===state.movementPath)||profiles[0],row=profile.rows.find(r=>r.label===state.movementLabel)||profile.rows[0],steps=[],baseline=[];
 const active=()=>settings.sourceMovementEdits?.find(r=>r.path===profile.path&&r.label===row.label);
 const canLeave=()=>{if(!same(steps,baseline))throw Error('Queue movement changes, or discard the unqueued steps before leaving.');};
 state.movementCanLeave=canLeave;
 content.innerHTML=`<p>Edit reviewed source actor movements one step at a time. Movement labels, event references and the final terminator are preserved. The native game controls collision and timing; this is not a pathfinding or gameplay test.</p>
 <label>Map<select id="sourceMovementMap">${profiles.map(p=>`<option value="${esc(p.path)}" ${p.path===profile.path?'selected':''}>${esc(p.name)}</option>`).join('')}</select></label>
 <label>Movement sequence<select id="sourceMovementLabel"></select></label><p id="sourceMovementIdentity" class="hint-line"></p>
 <div class="field-row"><label>Action<select id="sourceMovementAction"></select></label><label>Insert before<select id="sourceMovementPosition"></select></label></div><button type="button" id="sourceMovementInsert">Insert step</button>
 <p id="sourceMovementDelta" class="hint-line"></p><div id="sourceMovementRows"></div><small>Locked native macro, visibility and jump actions cannot be deleted or reordered relative to each other. step_end is always generated.</small>`;
 const $=sel=>content.querySelector(sel);
 function draw(){
  const position=$('#sourceMovementPosition'),old=Number(position.value);position.innerHTML=steps.map((step,i)=>`<option value="${i}">${i+1}. ${esc(title(step))}</option>`).join('')+`<option value="${steps.length}">End</option>`;position.value=String(Number.isInteger(old)&&old<=steps.length?old:steps.length);
  $('#sourceMovementRows').innerHTML=steps.map((step,i)=>`<article class="studio-record"><span><b>${i+1}. ${esc(title(step))}</b>${lockedMovementStep(step)?'<small>Locked native action</small>':''}</span>
  ${lockedMovementStep(step)?'':`<button type="button" data-move-up="${i}" ${i===0?'disabled':''} aria-label="Move step up">↑</button><button type="button" data-move-down="${i}" ${i===steps.length-1?'disabled':''} aria-label="Move step down">↓</button><button type="button" data-move-remove="${i}" aria-label="Remove step">Remove</button>`}</article>`).join('')||'<p>No actions. The movement terminator is preserved.</p>';
  const original=movementDelta(row.steps),current=movementDelta(steps),dx=current.x-original.x,dy=current.y-original.y;
  $('#sourceMovementDelta').textContent='Change from original: '+(dx>=0?'+':'')+dx+' horizontal, '+(dy>=0?'+':'')+dy+' vertical tiles (down is positive).';
  for(const [attribute,offset]of [['moveUp',-1],['moveDown',1]])for(const b of content.querySelectorAll(attribute==='moveUp'?'[data-move-up]':'[data-move-down]'))b.onclick=()=>{const i=Number(b.dataset[attribute]),j=i+offset;if(j<0||j>=steps.length||lockedMovementStep(steps[i]))return;[steps[i],steps[j]]=[steps[j],steps[i]];draw();};
  for(const b of content.querySelectorAll('[data-move-remove]'))b.onclick=()=>{const i=Number(b.dataset.moveRemove);if(!lockedMovementStep(steps[i]))steps.splice(i,1);draw();};
 }
 function show(){state.movementPath=profile.path;state.movementLabel=row.label;baseline=[...(active()?.steps||row.steps)];steps=[...baseline];$('#sourceMovementLabel').innerHTML=profile.rows.map(r=>`<option value="${esc(r.label)}" ${r.label===row.label?'selected':''}>${esc(title(r.label))}</option>`).join('');$('#sourceMovementAction').innerHTML=profile.choices.map(c=>`<option value="${esc(c)}">${esc(title(c))}</option>`).join('');$('#sourceMovementIdentity').textContent=row.label+(active()?' · queued':' · original');draw();$('#sourceMovementPosition').value=String(steps.length);}
 function select(fn,restore){try{canLeave();fn();show();}catch(e){restore();api.error(e);}}
 $('#sourceMovementMap').onchange=e=>select(()=>{profile=profiles.find(p=>p.path===e.target.value)||profile;row=profile.rows[0];},()=>{e.target.value=profile.path;});
 $('#sourceMovementLabel').onchange=e=>select(()=>{row=profile.rows.find(r=>r.label===e.target.value)||row;},()=>{e.target.value=row.label;});
 $('#sourceMovementInsert').onclick=()=>{if(steps.length>=128){api.error(Error('Use at most 128 steps.'));return;}const action=$('#sourceMovementAction').value,i=Number($('#sourceMovementPosition').value);if(profile.choices.includes(action)&&Number.isInteger(i)&&i>=0&&i<=steps.length){steps.splice(i,0,action);draw();$('#sourceMovementPosition').value=String(i+1);}};
 actions(button('sourceMovementQueue','Queue movement','class="primary"')+button('sourceMovementRestore','Restore original')+button('sourceMovementDiscard','Discard unqueued'));
 document.querySelector('#sourceMovementQueue').onclick=()=>{try{const edits=queueSourceMovementEdit(settings,files,settings.engine,profile.path,row.label,steps);api.change(()=>{if(edits.length)settings.sourceMovementEdits=edits;else delete settings.sourceMovementEdits;});api.refresh();show();status('Movement queued. Review & build to export.');}catch(e){api.error(e);}};
 document.querySelector('#sourceMovementRestore').onclick=()=>{try{const edits=(settings.sourceMovementEdits||[]).filter(e=>e.path!==profile.path||e.label!==row.label);api.change(()=>{if(edits.length)settings.sourceMovementEdits=edits;else delete settings.sourceMovementEdits;});api.refresh();show();status('Original movement restored.');}catch(e){api.error(e);}};
 document.querySelector('#sourceMovementDiscard').onclick=()=>show();show();
}
