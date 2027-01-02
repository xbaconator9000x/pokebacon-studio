import {createNPC} from './npc-mixer.js';
import {npcTemplates} from './npc.js';
import {authoring,conditionIssues} from './authoring-model.js';
import {uid} from './model.js';
import {npcBattleImage,suggestNpcBattleTarget,npcBattleArtStatus} from './npc-battle-art.js';
import {inspectTrainerArtwork,projectedTrainerArtwork,queueTrainerArtwork} from './source-trainer-artwork.js';
import {makeSpriteGroup,studioData,validateSpriteStudio,VIEW_NAMES,VIEW_SIZES,ensureOptionalCharacterMugshot,spriteViewPalette} from './sprite-workbench.js';
import {nativeTrainerId} from './native-trainer-bridge.js';


// Use the sprite group's existing role names so Sprite Workshop and portable
// group exports see the same art. In character groups "portrait" is the
// canonical trainer battle front; imported front views remain editable.
const NPC_ART_LABELS={overworld:'Overworld · standing & walking',portrait:'Trainer front',front:'Trainer front',back:'Battle backsprite'};
const npcArtGroup=(project,actor)=>project.spriteStudio?.groups.find(g=>g.id===actor.spriteGroupId);
const characterArt=g=>g?.kind==='character'&&!g.portableSpecies;
export function npcArtRoles(group,kind){
 const slots=['overworld'];
 if(kind==='trainer'||group?.views.portrait||group?.views.front||group?.views.back){
  slots.push(!group?.views.portrait&&group?.views.front?'front':'portrait','back');
 }else if(characterArt(group)||!group){slots.push('portrait','back');}
 if(characterArt(group)||!group)slots.push('mugshot');
 for(const role of Object.keys(group?.views||{}))if(!slots.includes(role))slots.push(role);
 return slots.filter(role=>!group||characterArt(group)||Object.hasOwn(group.views,role)).map(role=>({
  role,label:role==='front'&&group?.views.portrait?'Front (additional view)':NPC_ART_LABELS[role]||VIEW_NAMES[role]||role,
  optional:role!=='overworld',exists:!!group?.views[role],frames:group?.views[role]?.frames.length||0,
 }));
}
const blankView=role=>{const[w,h,n]=VIEW_SIZES[role];return{width:w,height:h,frames:Array.from({length:n},()=>Array(w*h).fill(0))};};
function validateArtCandidate(project,group,original){
 const studio=project.spriteStudio||{version:1,groups:[],palettes:[],drafts:{}};
 const groups=original?studio.groups.map(g=>g===original?group:g):[...studio.groups,group];
 validateSpriteStudio({...project,spriteStudio:{...studio,groups}},new Set((project.assets||[]).map(a=>a.id)));
}
export function ensureNpcArtRole(project,actor,role,nativeTemplate=null){
 let group=npcArtGroup(project,actor);
 if(group&&Object.hasOwn(group.views,role))return group;
 if(!['overworld','portrait','back','mugshot'].includes(role))throw Error('Choose an NPC sprite page.');
 if(group&&!characterArt(group))throw Error('Use a character sprite group to add NPC art. Linked Pokémon artwork is unchanged.');
 if(group){
  if(role==='mugshot'){ensureOptionalCharacterMugshot(project,group.id);return group;}
  const next={...group,views:{...group.views,[role]:blankView(role)}};
  validateArtCandidate(project,next,group);group.views=next.views;return group;
 }
 if(actor.native&&!nativeTemplate)throw Error('Open the matching source ROM to copy this native appearance, or choose a different appearance.');
 const opts=nativeTemplate?{palette:nativeTemplate.colours,shiny:nativeTemplate.colours}:{};
 group=makeSpriteGroup(actor.name,{human:true,...opts});delete group.creature;
 group.views={overworld:nativeTemplate?{width:nativeTemplate.width,height:nativeTemplate.height,
  frames:(nativeTemplate.frames||[nativeTemplate.indices]).map(frame=>Array.from(frame))}:group.views.overworld};
 if(role!=='overworld')group.views[role]=blankView(role);if(role==='mugshot'){group.views.mugshot.normal=[...group.normal];group.views.mugshot.shiny=[...group.normal];}
 validateArtCandidate(project,group);studioData(project).groups.push(group);actor.spriteGroupId=group.id;return group;
}

export function appendNpcBackFrame(project,actor,duplicateFrom=null){
 const group=npcArtGroup(project,actor),view=group?.views.back;
 if(!characterArt(group)||!view)throw Error('Add a character backsprite before creating frames.');
 if(view.frames.length>=64)throw Error('A sprite view can hold up to 64 frames.');
 if(duplicateFrom!==null&&(!Number.isInteger(duplicateFrom)||duplicateFrom<0||duplicateFrom>=view.frames.length))throw Error('Choose an existing frame to duplicate.');
 const next={...group,views:{...group.views,back:{...view,frames:[...view.frames,duplicateFrom===null?Array(view.width*view.height).fill(0):[...view.frames[duplicateFrom]]]}}};
 validateArtCandidate(project,next,group);group.views=next.views;return view.frames.length;
}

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
  api.modal('NPC Workshop',`<p>Build an ordinary character or a trainer. Attach source for full trainer creation, or open a supported matching Yellow GBA alongside your map JSON.</p><button id="nwNew" class="primary" type="button">＋ Create character / trainer</button><button id="nwCompiledTrainer" type="button">Trainer battle · matching GBA</button><button id="nwSourceTrainer" type="button">Trainer workshop · attached source</button><button id="nwSourceTeams" type="button">Edit source trainer teams</button><div id="nwRows">${rows.map(a=>`<article class="studio-record"><span><b>${esc(a.name)}</b><small>${a.npcWorkshop?.kind==='trainer'?'Trainer':'Ordinary NPC'} · ${a.spriteGroupId||a.native?'Appearance linked':'Appearance required'}</small></span><button data-nw-open="${esc(a.id)}" type="button">Open workshop</button></article>`).join('')||'<p>No characters yet.</p>'}</div>`);
  $('#nwCompiledTrainer').onclick=()=>api.events().startCompiledTrainer();$('#nwNew').onclick=()=>api.actors().editActor();$('#nwSourceTrainer').onclick=()=>api.source().open('sourceTrainerPlacement');$('#nwSourceTeams').onclick=()=>api.source().open('sourceTrainerTeams');
  document.querySelectorAll('[data-nw-open]').forEach(b=>b.onclick=()=>edit(b.dataset.nwOpen));
 }
 function edit(id){
  const actor=data().actors.find(a=>a.id===id);if(!actor){open();return;}
  const p=structuredClone(actor.npcWorkshop||newNpcPlan());
  const placed=api.project().maps.flatMap(m=>m.markers.filter(n=>n.npc?.actorId===id).map(n=>({m,n})));
  const available=()=>!!(npcArtGroup(api.project(),actor)?.views.overworld||actor.native);
  const status=()=>available()?'Appearance linked':'Choose an overworld appearance first';
  api.modal('NPC Workshop · '+actor.name,`<p><b>1. Identity & artwork</b> · <span id="nwAppearanceStatus">${status()}</span></p><div class="studio-actions"><button id="nwAppearance" type="button">Edit character & sprites</button><button id="nwMix" type="button">NPC Creator · swap heads & bodies</button></div><h3>Sprite set</h3><p class="hint-line">Edit opens Sprite Workshop for this character; Back returns here. Battle art and portraits are optional.</p><div id="nwArt" data-restore></div><button id="nwMakeTrainer" type="button">Make this a trainer (adds optional battle art)</button><div id="nwBattle"></div>
  <p><b>2. Role</b></p><label>Character type<select id="nwKind"><option value="npc">Ordinary NPC</option><option value="trainer">Trainer</option></select></label><div id="nwTrainer" hidden><p>Teams refer to existing native trainer slots. Editing a slot also affects every original trainer using it. New native slots and arbitrary AI behaviour are not allocated here.</p>
  <label>Default trainer ID<input id="nwFallback" type="number" min="1" max="65535" value="${esc(String(p.fallback||''))}"></label><button id="nwEditTeam" type="button">Edit native default team, items & portrait</button><label>Battle intro<textarea id="nwIntro">${esc(p.intro)}</textarea></label><label>Defeat dialogue<textarea id="nwDefeat">${esc(p.defeat)}</textarea></label>
  <h3>Conditional teams (first match wins)</h3><p>Use an existing project variable/option or flag to select a separate native team. A custom difficulty or starter choice must first be recorded as project state. Original ROM starter flags are not inferred.</p><div id="nwVariants"></div><button id="nwAdd" type="button">＋ Add conditional team</button>
  <label>AI / behaviour notes (design draft only)<textarea id="nwAI">${esc(p.aiNotes||'')}</textarea></label><p class="hint-line">AI notes are saved but do not change battle AI. Native team editor supports actual team, held items, moves, level, IV quality, trainer items and double battles; unsupported mechanics remain unchanged.</p></div>
  <p><b>3. Validate & place</b></p><p id="nwIssues"></p><div class="studio-actions"><button id="nwPlace" type="button">Save role & place on current map</button><button id="nwBack" type="button">Back to characters</button></div><h3>Export</h3><p>Use the existing Engine & source tools for source projects, or the existing ROM export for compiled native edits. Support depends on your source profile; unplaced design drafts are not executable.</p><div class="studio-actions"><button id="nwSource" type="button">Engine & source · ZIP / build</button><button id="nwExport" type="button">Compiled ROM export</button></div><h3>Placed instances</h3>${placed.map(({m,n})=>`<button type="button" data-nw-scene="${esc(n.id)}">${esc(m.name)} · ${n.x}, ${n.y} · edit actual scene</button>`).join('')||'<p>No placed instances.</p>'}<p class="hint-line">Appearance and role changes affect new placements. Existing scenes keep their own art and behaviour; open a placed scene to change its appearance deliberately.</p>`,()=>{save();},'Save role');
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
  function renderArt(){
   const group=npcArtGroup(api.project(),actor);
   $('#nwAppearanceStatus').textContent=status();
   const kind=$('#nwKind').value;$('#nwMakeTrainer').hidden=kind==='trainer';
   $('#nwArt').innerHTML=npcArtRoles(group,kind).filter(row=>kind==='trainer'||row.exists||!['portrait','front','back'].includes(row.role)).map(row=>`<article class="studio-record"><span><b>${esc(row.label)}</b><small>${row.optional?'Optional · ':''}${row.exists?row.frames+' frame'+(row.frames===1?'':'s')+(group.views[row.role].frames.some(f=>f.some(Boolean))?'':' · empty'):row.role==='overworld'&&actor.native?'Native appearance · copy to edit independently':'Not added'}</small></span>${row.exists?'<canvas data-nw-thumb="'+esc(row.role)+'" aria-hidden="true" style="width:48px;height:48px;object-fit:contain;image-rendering:pixelated"></canvas>':''}<button type="button" data-nw-art="${esc(row.role)}">${row.exists?'Edit':row.role==='overworld'&&actor.native?'Copy & edit':'Add & edit'}</button></article>${row.role==='back'&&row.exists&&characterArt(group)?`<div class="studio-actions"><button type="button" data-nw-back-add ${row.frames>=64?'disabled':''}>Add blank frame</button><label>Copy from<select id="nwBackFrame" aria-label="Back frame to duplicate">${Array.from({length:row.frames},(_,i)=>'<option value="'+i+'"'+(i===row.frames-1?' selected':'')+'>Frame '+(i+1)+'</option>').join('')}</select></label><button type="button" data-nw-back-duplicate ${row.frames>=64?'disabled':''}>Duplicate frame</button></div>`:''}`).join('');
   for(const canvas of $('#nwArt').querySelectorAll('[data-nw-thumb]'))paint(canvas,group,canvas.dataset.nwThumb);
   renderBattle().catch(api.error);
   const append=async duplicate=>{
    try{
     const from=duplicate?Number($('#nwBackFrame').value):null;
     save();let frame;api.change(()=>{frame=appendNpcBackFrame(api.project(),actor,from);});api.refresh();renderArt();
     await api.sprites().open({kind:'custom',id:actor.spriteGroupId,side:'back',shiny:false},{frame,keepParent:true});
    }catch(e){api.error(e);}
   };
   if($('[data-nw-back-add]'))$('[data-nw-back-add]').onclick=()=>append(false);
   if($('[data-nw-back-duplicate]'))$('[data-nw-back-duplicate]').onclick=()=>append(true);
   $('#nwArt').querySelectorAll('[data-nw-art]').forEach(button=>button.onclick=async()=>{
    const role=button.dataset.nwArt;
    try{
     save();
     let g=npcArtGroup(api.project(),actor);
     if(!g||!Object.hasOwn(g.views,role)){
      const session=api.session(), native=actor.native;
      const template=native&&session?.id===native.sourceId?npcTemplates(session.reader).find(t=>t.graphics===native.graphics):null;
      api.change(()=>{g=ensureNpcArtRole(api.project(),actor,role,template);});api.refresh();renderArt();
     }
     await api.sprites().open({kind:'custom',id:g.id,side:role,shiny:false},{keepParent:true});
    }catch(e){api.error(e);}
   });
  }
  function paint(canvas,group,role){
   const view=group.views[role],ctx=canvas.getContext?.('2d');if(!view||!ctx)return;
   const palette=spriteViewPalette(group,role);canvas.width=view.width;canvas.height=view.height;
   const image=ctx.createImageData(view.width,view.height);
   view.frames[0].forEach((n,i)=>{const c=parseInt(palette[n].slice(1),16);image.data.set([c>>>16,c>>>8&255,c&255,n?255:0],i*4);});
   ctx.putImageData(image,0,0);
  }
  // Shown only when the attached source has reviewed trainer picture slots.
  async function renderBattle(){
   const host=$('#nwBattle'),tools=api.source?.(),project=api.project(),settings=project.sourceEngine;
   if(!host)return;host.innerHTML='';
   if(!settings||!tools?.attached||$('#nwKind').value!=='trainer')return;
   const attached=await tools.attached();
   if($('#nwBattle')!==host||api.project()!==project||project.sourceEngine!==settings||$('#nwKind').value!=='trainer')return;
   if(!attached){host.innerHTML='<p class="hint-line">Reattach the matching source to use native trainer artwork. Your editable art is still saved in this character.</p>';return;}
   const files=tools.state.files;let found;
   const current=()=>$('#nwBattle')===host&&api.project()===project&&project.sourceEngine===settings&&tools.state.files===files;
   try{found=inspectTrainerArtwork(projectedTrainerArtwork(files,settings.engine,settings),settings.engine);}catch(e){host.innerHTML='<p class="callout">'+esc(e.message)+'</p>';return;}
   const group=npcArtGroup(project,actor);
   if(!found){host.innerHTML='<p class="hint-line">This source has no reviewed native trainer artwork adapter. The character art remains editable and portable.</p>';return;}
   const roles=[['front','Opponent front'],['back','Battle partner back']];
   host.innerHTML='<h3>Use in the attached source</h3><p class="hint-line">Queue this art for one reviewed trainer only, then Review &amp; build to export it.</p>'+roles.map(([role,label])=>{
    const available=found.candidates.filter(c=>c.role===role);
    if(!available.length)return '<p class="hint-line"><strong>'+esc(label)+'</strong> · No reviewed '+(role==='front'?'opponent':'battle partner')+' picture slot in this attached source. Artwork stays editable and portable.</p>';
    const chosen=suggestNpcBattleTarget(found.candidates,role,actor,p),queued=settings.sourceTrainerArtwork?.rows.find(r=>r.role===role&&r.target===chosen),installed=found.rows.find(r=>r.role===role&&r.target===chosen);
    let state='Not queued',ready=true;
    try{const image=npcBattleImage(group,role);state=npcBattleArtStatus(image,queued,installed);}catch(e){state=e.message;ready=false;}
    if(p.battle?.[role]&&!chosen)state='Previous target is no longer available. Choose a reviewed '+(role==='front'?'trainer.':'battle partner.');
    return '<label>'+label+'<select data-nw-target="'+role+'"><option value="">Choose the trainer</option>'+available.map(c=>'<option value="'+esc(c.target)+'" '+(c.target===chosen?'selected':'')+'>'+esc(c.name+' · '+c.target.replace(/^(TRAINER_PB_CUSTOM_|PARTNER_)/,'').replaceAll('_',' '))+'</option>').join('')+'</select></label><p class="hint-line" role="status">'+esc(state)+'</p><button type="button" data-nw-queue="'+role+'" '+(ready&&chosen?'':'disabled')+'>'+(queued?'Update queued ':installed?'Update installed ':'Queue ')+(role==='front'?'front picture':'backsprite')+'</button>';
   }).join('');
   host.querySelectorAll('[data-nw-target]').forEach(select=>select.onchange=()=>{try{if(!current())throw Error('Source changed. Reopen this character workshop.');collect();p.battle={...p.battle,[select.dataset.nwTarget]:select.value};save();renderBattle().catch(api.error);}catch(e){api.error(e);}});
   host.querySelectorAll('[data-nw-queue]').forEach(button=>button.onclick=()=>{try{
    if(!current())throw Error('Source changed. Reopen this character workshop.');
    const role=button.dataset.nwQueue,target=host.querySelector('[data-nw-target="'+role+'"]').value;
    const queue=queueTrainerArtwork(files,settings.engine,settings.sourceTrainerArtwork,role,target,npcBattleImage(npcArtGroup(api.project(),actor),role),settings);
    collect();p.battle={...p.battle,[role]:target};save();api.change(()=>{settings.sourceTrainerArtwork=queue;});api.refresh();renderBattle().catch(api.error);api.toast('Battle art queued for export.');
   }catch(e){api.error(e);}});
  }
  function update(){collect();$('#nwTrainer').hidden=p.kind!=='trainer';$('#nwIssues').textContent=npcPlanIssues(api.project(),p).join(' ')||'Role requirements satisfied. Native export still checks source and slots.';}
  function render(){
   const vars=data().variables.map(v=>['variable',v.id,v.name]),flags=(api.project().questFlags||[]).filter(f=>!f.hidden).map(f=>['flag',f.id,f.name]),choices=[...vars,...flags];
   $('#nwVariants').innerHTML=p.variants.map((v,i)=>`<article data-nw-variant="${i}" class="studio-record"><div><label>Condition<select><option value="">Choose project state</option>${choices.map(([k,id,name])=>`<option value="${k}:${esc(id)}" ${(v.condition?.variableId||v.condition?.flagId)===id?'selected':''}>${esc(name)}</option>`).join('')}</select></label><label>Equals (flag: 0 off, 1 on)<input data-value type="number" min="0" max="65535" value="${Number(v.condition?.value||0)}"></label><label>Trainer ID<input data-team type="number" min="1" max="65535" value="${v.trainerId||''}"></label><button data-edit-variant="${i}" type="button">Edit native team</button><button data-remove-variant="${i}" type="button">Remove</button></div></article>`).join('');
   document.querySelectorAll('[data-remove-variant]').forEach(b=>b.onclick=()=>{collect();p.variants.splice(+b.dataset.removeVariant,1);render();update();});
   document.querySelectorAll('[data-edit-variant]').forEach(b=>b.onclick=()=>{collect();openTeam(p.variants[+b.dataset.editVariant].trainerId);});
   $('#nwVariants').oninput=update;
  }
  async function openTeam(slot){try{nativeTrainerId(slot);save();await api.game().openTrainer(slot,{onSaved:()=>edit(id),expectedSourceId:api.map().rom?.sourceId});}catch(e){api.toast(e.message);}}
  $('#nwKind').onchange=()=>{update();renderArt();};$('#nwFallback').oninput=update;$('#nwEditTeam').onclick=()=>{collect();openTeam(p.fallback);};
  $('#nwAdd').onclick=()=>{collect();if(p.variants.length>=12)return; p.variants.push({trainerId:0,condition:null});render();update();};
  $('#nwAppearance').onclick=()=>{save();api.actors().editActor(actor);};
  $('#nwMix').onclick=()=>{save();const session=api.session();createNPC(api,{templates:session?npcTemplates(session.reader):[],onPick:appearance=>{api.change(()=>Object.assign(actor,appearance));api.refresh();edit(id);},onBack:()=>edit(id)}).catch(api.error);};

  $('#nwBack').onclick=()=>{save();open();};
  $('#nwSource').onclick=()=>{save();api.source().open();};$('#nwExport').onclick=()=>{save();api.exportROM();};
  $('#nwPlace').onclick=()=>{collect();const errors=npcPlanIssues(api.project(),p);if(errors.length||!available()){api.toast(errors.join(' ')||status());return;}save();api.actors().beginPlace(id);};
  document.querySelectorAll('[data-nw-scene]').forEach(b=>b.onclick=()=>{save();const e=placed.find(e=>e.n.id===b.dataset.nwScene);api.loadMap(e.m.id);api.scenes().edit(e.n);});
  $('#nwMakeTrainer').onclick=()=>{$('#nwKind').value='trainer';update();renderArt();};
  $('#nwArt')._onRestore=renderArt;
  render();update();renderArt();
 }
 return{open,edit};
}