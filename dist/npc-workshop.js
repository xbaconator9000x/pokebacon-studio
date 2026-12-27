import {createNPC} from './npc-mixer.js';
import {npcTemplates} from './npc.js';
import {authoring,conditionIssues} from './authoring-model.js';
import {uid} from './model.js';
import {nativeTrainerId} from './native-trainer-bridge.js';

// One reusable actor definition, not a second sprite or trainer database.
// The ordered rules are copied to native-capable scene actions when a character is placed.
export function newNpcPlan(){return{kind:'npc',fallback:0,variants:[],intro:'Let us battle!',defeat:'You won!',aiNotes:''};}
export function npcPlanIssues(project,plan){
 const errors=[];
 if(!plan||!['npc','trainer'].includes(plan.kind))return ['Choose NPC or trainer.'];
 if(plan.kind==='npc')return errors;
 const check=(id,label)=>{try{nativeTrainerId(id);}catch{errors.push(label+' must reference an existing native trainer slot.');}};
 check(plan.fallback,'Default team');
 if(!Array.isArray(plan.variants)||plan.variants.length>12)return [...errors,'Use up to twelve conditional teams.'];
 for(const [i,v] of plan.variants.entries()){
  check(v.trainerId,'Team '+(i+1));
  if(!v.condition)errors.push('Team '+(i+1)+' needs a condition.');
  else errors.push(...conditionIssues(v.condition,project,'Team '+(i+1)).map(x=>x.path+': '+x.message));
 }
 return errors;
}
export function npcPlanSteps(project,plan,newId=uid){
 if(plan?.kind!=='trainer')return null;
 const issues=npcPlanIssues(project,plan);if(issues.length)throw Error(issues.join(' '));
 const battle=id=>({id:newId(),type:'battle',trainerId:+id,intro:plan.intro||'Let us battle!',defeat:plan.defeat||'You won!'});
 let steps=[battle(plan.fallback)];
 for(const v of plan.variants.slice().reverse())steps=[{id:newId(),type:'if',conditions:[structuredClone(v.condition)],then:[battle(v.trainerId)],else:steps}];
 return steps;
}
export function npcWorkshop(api){
 const $=s=>document.querySelector(s),esc=api.esc,data=()=>authoring(api.project());
 function open(){
  const rows=data().actors;
  api.modal('NPC Workshop',`<p>Build an ordinary character or a trainer, using the same character, sprite, scene and native trainer editors. Save each step then return here.</p><button id="nwNew" class="primary" type="button">＋ Create character / trainer</button><div id="nwRows">${rows.map(a=>`<article class="studio-record"><span><b>${esc(a.name)}</b><small>${a.npcWorkshop?.kind==='trainer'?'Trainer':'Ordinary NPC'} · ${a.spriteGroupId||a.native?'Appearance linked':'Appearance required'}</small></span><button data-nw-open="${esc(a.id)}" type="button">Open workshop</button></article>`).join('')||'<p>No characters yet.</p>'}</div>`);
  $('#nwNew').onclick=()=>api.actors().editActor();
  document.querySelectorAll('[data-nw-open]').forEach(b=>b.onclick=()=>edit(b.dataset.nwOpen));
 }
 function edit(id){
  const actor=data().actors.find(a=>a.id===id);if(!actor){open();return;}
  const p=structuredClone(actor.npcWorkshop||newNpcPlan());
  const placed=api.project().maps.flatMap(m=>m.markers.filter(n=>n.npc?.actorId===id).map(n=>({m,n})));
  const available=api.project().spriteStudio?.groups.some(g=>g.id===actor.spriteGroupId&&g.views.overworld)||actor.native;
  const status=available?'Appearance linked':'Choose an overworld appearance first';
  api.modal('NPC Workshop · '+actor.name,`<p><b>1. Identity & artwork</b> · ${status}</p><div class="studio-actions"><button id="nwAppearance" type="button">Edit character & sprites</button><button id="nwMix" type="button">NPC Creator · swap heads & bodies</button>${actor.spriteGroupId?'<button id="nwSprite" type="button">Open Sprite Workshop</button>':''}</div>
  <p><b>2. Role</b></p><label>Character type<select id="nwKind"><option value="npc">Ordinary NPC</option><option value="trainer">Trainer</option></select></label><div id="nwTrainer" hidden><p>Teams refer to existing native trainer slots. Editing a slot also affects every original trainer using it. New native slots and arbitrary AI behaviour are not allocated here.</p>
  <label>Default trainer ID<input id="nwFallback" type="number" min="1" max="65535" value="${esc(String(p.fallback||''))}"></label><button id="nwEditTeam" type="button">Edit native default team, items & portrait</button><label>Battle intro<textarea id="nwIntro">${esc(p.intro)}</textarea></label><label>Defeat dialogue<textarea id="nwDefeat">${esc(p.defeat)}</textarea></label>
  <h3>Conditional teams (first match wins)</h3><p>Use an existing project variable/option or flag to select a separate native team. A custom difficulty or starter choice must first be recorded as project state. Original ROM starter flags are not inferred.</p><div id="nwVariants"></div><button id="nwAdd" type="button">＋ Add conditional team</button>
  <label>AI / behaviour notes (design draft only)<textarea id="nwAI">${esc(p.aiNotes||'')}</textarea></label><p class="hint-line">AI notes are saved but do not change battle AI. Native team editor supports actual team, held items, moves, level, IV quality, trainer items and double battles; unsupported mechanics remain unchanged.</p></div>
  <p><b>3. Validate & place</b></p><p id="nwIssues"></p><div class="studio-actions"><button id="nwPlace" type="button">Save role & place on current map</button><button id="nwBack" type="button">Back to characters</button></div><h3>Export</h3><p>Use the existing Engine & source tools for source projects, or the existing ROM export for compiled native edits. Support depends on your source profile; unplaced design drafts are not executable.</p><div class="studio-actions"><button id="nwSource" type="button">Engine & source · ZIP / build</button><button id="nwExport" type="button">Compiled ROM export</button></div><h3>Placed instances</h3>${placed.map(({m,n})=>`<button type="button" data-nw-scene="${esc(n.id)}">${esc(m.name)} · ${n.x}, ${n.y} · edit actual scene</button>`).join('')||'<p>No placed instances.</p>'}<p class="hint-line">Role changes apply to new placements only; existing scenes are edited separately to preserve custom work.</p>`,()=>{save();},'Save role');
  $('#nwKind').value=p.kind;
  function collect(){
   p.kind=$('#nwKind').value;p.fallback=+$('#nwFallback').value;p.intro=$('#nwIntro').value;p.defeat=$('#nwDefeat').value;p.aiNotes=$('#nwAI').value;
   for(const [i,row] of [...document.querySelectorAll('[data-nw-variant]')].entries()){
    const [kind,key]=row.querySelector('select').value.split(':');
    const value=+row.querySelector('[data-value]').value;
    p.variants[i]={trainerId:+row.querySelector('[data-team]').value,condition:!kind?null:kind==='flag'?{kind,flagId:key,value:!!value}:{kind:'variable',variableId:key,operator:'eq',value}};
   }
  }
  function save(){collect();api.change(()=>{actor.npcWorkshop=structuredClone(p);});api.refresh();}
  function update(){collect();$('#nwTrainer').hidden=p.kind!=='trainer';$('#nwIssues').textContent=npcPlanIssues(api.project(),p).join(' ')||'Role requirements satisfied. Native export still checks source and slots.';}
  function render(){
   const vars=data().variables.map(v=>['variable',v.id,v.name]),flags=(api.project().questFlags||[]).filter(f=>!f.hidden).map(f=>['flag',f.id,f.name]),choices=[...vars,...flags];
   $('#nwVariants').innerHTML=p.variants.map((v,i)=>`<article data-nw-variant="${i}" class="studio-record"><div><label>Condition<select><option value="">Choose project state</option>${choices.map(([k,id,name])=>`<option value="${k}:${esc(id)}" ${(v.condition?.variableId||v.condition?.flagId)===id?'selected':''}>${esc(name)}</option>`).join('')}</select></label><label>Equals (flag: 0 off, 1 on)<input data-value type="number" min="0" max="65535" value="${Number(v.condition?.value||0)}"></label><label>Trainer ID<input data-team type="number" min="1" max="65535" value="${v.trainerId||''}"></label><button data-edit-variant="${i}" type="button">Edit native team</button><button data-remove-variant="${i}" type="button">Remove</button></div></article>`).join('');
   document.querySelectorAll('[data-remove-variant]').forEach(b=>b.onclick=()=>{collect();p.variants.splice(+b.dataset.removeVariant,1);render();update();});
   document.querySelectorAll('[data-edit-variant]').forEach(b=>b.onclick=()=>{collect();openTeam(p.variants[+b.dataset.editVariant].trainerId);});
   $('#nwVariants').oninput=update;
  }
  async function openTeam(slot){try{nativeTrainerId(slot);save();await api.game().openTrainer(slot,{onSaved:()=>edit(id),expectedSourceId:api.map().rom?.sourceId});}catch(e){api.toast(e.message);}}
  $('#nwKind').onchange=update;$('#nwFallback').oninput=update;$('#nwEditTeam').onclick=()=>{collect();openTeam(p.fallback);};
  $('#nwAdd').onclick=()=>{collect();if(p.variants.length>=12)return; p.variants.push({trainerId:0,condition:null});render();update();};
  $('#nwAppearance').onclick=()=>{save();api.actors().editActor(actor);};
  $('#nwMix').onclick=()=>{save();const session=api.session();createNPC(api,{templates:session?npcTemplates(session.reader):[],onPick:appearance=>{api.change(()=>Object.assign(actor,appearance));api.refresh();edit(id);},onBack:()=>edit(id)}).catch(api.error);};
  if($('#nwSprite'))$('#nwSprite').onclick=()=>{save();api.sprites().open({kind:'custom',id:actor.spriteGroupId,side:'overworld'});};
  $('#nwBack').onclick=()=>{save();open();};
  $('#nwSource').onclick=()=>{save();api.source().open();};$('#nwExport').onclick=()=>{save();api.exportROM();};
  $('#nwPlace').onclick=()=>{collect();const errors=npcPlanIssues(api.project(),p);if(errors.length||!available){api.toast(errors.join(' ')||status);return;}save();api.actors().beginPlace(id);};
  document.querySelectorAll('[data-nw-scene]').forEach(b=>b.onclick=()=>{save();const e=placed.find(e=>e.n.id===b.dataset.nwScene);api.loadMap(e.m.id);api.scenes().edit(e.n);});
  render();update();
 }
 return{open,edit};
}
