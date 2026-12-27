import{buildPokemonReference,statReferenceControls,abilityReferenceControls}from'./pokemon-reference.js';
// Guided portable Pokémon authoring: no second species database or sprite canvas.
import {PACK_ROLES,exportSpeciesPack,speciesMissing,updatePortableSpecies,validatePortableSpeciesProject} from './species-pack.js';
import {VIEW_SIZES,VIEW_NAMES,validateSpriteStudio} from './sprite-workbench.js';
const STATS=['hp','attack','defense','speed','specialAttack','specialDefense'];
const LABELS=['HP','Attack','Defence','Speed','Sp. Attack','Sp. Defence'];
const TYPES=['normal','fighting','flying','poison','ground','rock','bug','ghost','steel','fire','water','grass','electric','psychic','ice','dragon','dark','fairy'];
const LEARN=['levelUp','tm','hm','tutor','egg'];
const STEPS=[['art','Sprites'],['identity','Identity & stats'],['evolution','Evolution & forms'],['drops','EVs & item drops'],['learn','Learnsets'],['breeding','Breeding & Pokédex'],['review','Review & install']];
const group=(p,id)=>p.spriteStudio?.groups.find(g=>g.id===id&&g.portableSpecies);
const linked=p=>p.spriteStudio?.groups.filter(g=>g.portableSpecies)||[];
export function workshopProgress(p,id){
 const g=group(p,id);if(!g)throw Error('Choose an existing portable Pokémon.');
 const m=exportSpeciesPack([g]).species[0],missing=speciesMissing(m,new Set(linked(p).map(g=>g.portableSpecies.key)));
 const required=['front','back','icon',m.art.follower||g.views.follower?'follower':'overworld'];
 const art=PACK_ROLES.map(role=>{const v=g.views[role],n=VIEW_SIZES[role][2],painted=v?.frames.filter(f=>f.some(Boolean)).length||0;
   return{role,required:required.includes(role),exists:!!v,painted,expected:n,frames:v?.frames.length||0,shiny:!!m.art[role]?.shiny,complete:!!v&&painted===v.frames.length&&painted>=n&&!!m.art[role]?.shiny};});
 const sections={art:art.filter(a=>a.required&&!a.complete).map(a=>VIEW_NAMES[a.role]),identity:['kind','types','stats','abilities'],evolution:['evolutions','parent species key'],drops:['evYield','heldItems'],learn:['learnsets'],breeding:['breeding','dex','catchRate','baseExperience','friendship','growthRate']};
 const issues={art:sections.art};for(const k of Object.keys(sections).filter(k=>k!=='art'))issues[k]=missing.missing.filter(n=>sections[k].some(x=>n===x||n.startsWith(x+'.')));
 if(m.kind==='alternate'&&!m.formCriteria)issues.evolution.push('form criteria not recorded');
 if(!Object.hasOwn(m,'drops'))issues.drops.push('item drops not reviewed');
 if(!m.abilities?.primary)issues.identity.push('primary ability');
 if(m.learnsets?.levelUp?.length===0)issues.learn.push('no level-up move');
 if(m.evYield&&Object.values(m.evYield).reduce((a,b)=>a+b,0)>3)issues.drops.push('EV yield exceeds 3 for reviewed native source');
 if(missing.unresolved.length)issues.evolution.push(...missing.unresolved.map(k=>'unresolved '+k));
 const blockers=[];if(m.art.overworld)blockers.push('Reviewed Emerald source requires 32×32 six-frame follower art; overworld walking art is not supported.');
 if(m.heldItems?.length)blockers.push('Wild held-item odds are portable data only.');if(m.drops?.length)blockers.push('Custom item drops are portable data only.');
 if(m.formCriteria&&m.formCriteria.method!=='heldItem')blockers.push('Custom form criteria need a native adapter.');
 if(m.evolutions?.some(e=>e.method!=='level'||e.condition||e.item)||m.evolutions?.length>1)blockers.push('Only a single direct level evolution is supported by the reviewed source candidate.');
 if(m.kind==='regional')blockers.push('Regional form installation requires a separate native adapter.');
 if(m.art.follower&&(m.art.follower.width!==32||m.art.follower.height!==32||m.art.follower.frames.length!==6))blockers.push('Follower dimensions or frame count differ from reviewed native requirements.');
 return{mon:m,art,issues,blockers,missing,done:Object.values(issues).filter(a=>!a.length).length,total:6};
}
export function ensureWorkshopRole(p,id,role){
 const g=group(p,id);if(!g||!PACK_ROLES.includes(role))throw Error('Choose a Pokémon art page.');if(g.views[role])return;
 const[w,h,n]=VIEW_SIZES[role],next={...g,views:{...g.views,[role]:{width:w,height:h,frames:Array.from({length:n},()=>Array(w*h).fill(0))}}};
 const temp={...p,spriteStudio:{...p.spriteStudio,groups:p.spriteStudio.groups.map(x=>x===g?next:x)}};validateSpriteStudio(temp,new Set((p.assets||[]).map(a=>a.id)));validatePortableSpeciesProject(temp);g.views=next.views;
}
export function confirmWorkshopShiny(p,id,role,confirmed){
 const g=group(p,id);if(!g?.views[role]||!g.views[role].frames.some(f=>f.some(Boolean)))throw Error('Paint this sprite before confirming shiny colours.');
 g.portableShinyRoles=confirmed?[...new Set([...g.portableShinyRoles,role])]:g.portableShinyRoles.filter(r=>r!==role);
}
export function workshopTools(api,{detail,editMetadata,browser,context=()=>null}){
 const $=s=>document.querySelector(s),esc=api.esc,P=()=>api.project();
 const cap=s=>s[0].toUpperCase()+s.slice(1),opt=(a,v)=>a.map(x=>`<option value="${esc(x)}" ${x===v?'selected':''}>${esc(cap(x))}</option>`).join('');
 function show(id,step='art'){
  try{const g=group(P(),id),pr=workshopProgress(P(),id),m=pr.mon;const {art,...meta}=m;
   const input=(key,label,value='',type='text',min,max)=>`<label>${esc(label)}<input id="pw-${key}" type="${type}" value="${esc(value??'')}" ${min!==undefined?`min="${min}" max="${max}"`:''}></label>`;
   const select=(key,label,values,value)=>`<label>${esc(label)}<select id="pw-${key}"><option value="">Not set</option>${opt(values,value)}</select></label>`;
   const area=(key,label,value)=>`<label>${esc(label)}<textarea id="pw-${key}" rows="4">${esc(value??'')}</textarea></label>`;
   const field=(k)=>$('#pw-'+k)?.value??'',num=k=>field(k).trim()===''?undefined:Number(field(k));
   const text=k=>field(k).trim()||undefined,lines=k=>field(k).split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
   const set=(o,k,v)=>{if(v===undefined)delete o[k];else o[k]=v;};
   const known=linked(P()).filter(x=>x.id!==id),keyList=`<datalist id="pw-key-options">${known.map(x=>`<option value="${esc(x.portableSpecies.key)}">${esc(x.name)}</option>`).join('')}</datalist>`;
   const keyField=(k,label,v)=>`<label>${esc(label)}<input id="pw-${k}" value="${esc(v??'')}" list="pw-key-options" placeholder="region:species"></label>`;
   let body='',save=null,statUI=null,abilityUI=null;
   if(step==='art'){
    body=`<p>Paint every frame using the existing Sprite Workshop. Normal and shiny share indexed artwork; edit the shiny palette separately or explicitly confirm an identical palette. Native Emerald Expansion uses front/back, two icon frames and six 32×32 follower frames; the nine-frame human-style overworld is an optional portable page.</p><div class="creature-cards">${pr.art.map(a=>`<article><b>${esc(VIEW_NAMES[a.role])} · ${a.required?'Required':'Optional'}</b><small>${a.exists?a.painted+'/'+a.frames+' frames painted':'Not created'} · ${a.complete?'Ready':a.shiny?'Shiny reviewed':'Shiny not reviewed'}</small><div class="smart-actions"><button type="button" data-pw-art="${a.role}">🎨 ${a.exists?'Normal':'Create'}</button><button type="button" data-pw-shiny="${a.role}">Shiny palette</button>${a.painted?`<label class="check"><input type="checkbox" data-pw-confirm="${a.role}" ${a.shiny?'checked':''}> Shiny reviewed</label>`:''}</div></article>`).join('')}</div>`;
   }else if(step==='identity'){
    const catalog=buildPokemonReference(context());statUI=statReferenceControls(api,catalog,'pw-stat',STATS.map(k=>'pw-'+k));abilityUI=abilityReferenceControls(api,catalog,'pw-ability',meta,{inputId:k=>'pw-'+k});
    body=input('name','Display name',m.name)+select('type1','Primary type',TYPES,m.types?.[0])+select('type2','Secondary type (optional)',TYPES,m.types?.[1])+`<div class="creature-stats">${STATS.map((k,i)=>input(k,LABELS[i],m.stats?.[k],'number',1,255)).join('')}</div>${statUI.html}<p>Pick standard abilities or copy an Ability Maker recipe into the portable design.</p>${['primary','secondary','hidden'].map(k=>abilityUI.render(k,cap(k)+' ability')).join('')}<button type="button" id="pw-custom">Complete definition editor</button>`;
    save=()=>{set(meta,'name',text('name'));const types=[text('type1'),text('type2')].filter(Boolean);if(types.length)meta.types=types;else delete meta.types;meta.stats={};for(const k of STATS)set(meta.stats,k,num(k));abilityUI.apply(meta);};
   }else if(step==='evolution'){
    const ev=m.evolutions||[],incoming=known.flatMap(x=>(x.portableSpecies.evolutions||[]).filter(e=>e.target===m.key).map(e=>x.name+' → '+m.name+' ('+e.method+')'));
    body=select('kind','Species kind',['new','evolution','regional','alternate'],m.kind)+keyField('parent','Parent / base species key',m.parent)+keyList+`<h3>Evolution tree</h3><p>${esc(incoming.join(' · ')||'No incoming evolution recorded.')}<br>${esc(m.name)}${ev.length?' → '+esc(ev.map(e=>known.find(x=>x.portableSpecies.key===e.target)?.name||e.target).join(' / ')):' · No outgoing evolution recorded.'}</p><label class="check"><input type="checkbox" id="pw-evo-reviewed" ${m.evolutions!==undefined&&m.evolutions!==null?'checked':''}> Evolution pathway reviewed (empty means no evolution)</label><div id="pw-evolutions"></div><button type="button" id="pw-add-evolution">＋ Add evolution branch</button><h3>Alternative form trigger</h3>${select('formMethod','Trigger',['heldItem','custom'],m.formCriteria?.method)}${input('formItem','Held item name',m.formCriteria?.item)}${area('formCondition','Custom condition (portable draft)',m.formCriteria?.condition)}<p>Alternative form rules are portable. Native review supports only a selected paired base and a reviewed held item; other criteria remain drafts.</p>`;
    save=()=>{set(meta,'kind',text('kind'));set(meta,'parent',text('parent'));if($('#pw-evo-reviewed').checked||$('#pw-evolutions').children.length){meta.evolutions=[...$('#pw-evolutions').children].map(row=>{const read=k=>row.querySelector('[data-field="'+k+'"]').value.trim(),e={method:read('method'),target:read('target')};if(read('level'))e.level=Number(read('level'));if(read('item'))e.item=read('item');if(read('condition'))e.condition=read('condition');return e;});}else delete meta.evolutions;const method=text('formMethod');if(method){meta.formCriteria={method};if(text('formItem'))meta.formCriteria.item=text('formItem');if(text('formCondition'))meta.formCriteria.condition=text('formCondition');}else delete meta.formCriteria;};
   }else if(step==='drops'){
    body=`<p>EVs awarded on defeat. Wild held items are separate from materials awarded on capture or defeat.</p><div class="creature-stats">${STATS.map((k,i)=>input(k,LABELS[i]+' EV yield',m.evYield?.[k],'number',0,3)).join('')}</div><button id="pw-zero-ev" type="button">Set all EV yields to zero</button><h3>Wild held items</h3><label class="check"><input type="checkbox" id="pw-held-reviewed" ${Array.isArray(m.heldItems)?'checked':''}> Reviewed (empty = none)</label><div id="pw-held"></div><button id="pw-add-held" type="button">＋ Add held item</button><h3>Item drops (portable draft)</h3><label class="check"><input type="checkbox" id="pw-drops-reviewed" ${Array.isArray(m.drops)?'checked':''}> Reviewed (empty = none)</label><div id="pw-drops"></div><button id="pw-add-drop" type="button">＋ Add item drop</button><p>Custom drop rules and wild held-item odds need a matching native adapter. No unsupported rule is silently installed.</p>`;
    save=()=>{meta.evYield={};for(const k of STATS)set(meta.evYield,k,num(k));for(const [k,key]of [['held','heldItems'],['drops','drops']]){const div=$('#pw-'+k);if(!div.children.length&&!$('#pw-'+k+'-reviewed').checked){delete meta[key];continue;}meta[key]=[...div.children].map(row=>{const get=x=>row.querySelector('[data-field="'+x+'"]').value.trim(),r={item:get('item'),chance:Number(get('chance'))};if(!get('chance'))throw Error('Enter a drop chance.');if(k==='drops'){r.on=get('on');r.quantity=Number(get('quantity'));}return r;});}};
   }else if(step==='learn'){
    body=`<p>Enter move names, not numeric IDs. Each list can be intentionally empty. The target compiler checks native TM/HM/tutor compatibility.</p>${LEARN.map(k=>`<section><label class="check"><input id="pw-reviewed-${k}" type="checkbox" ${Array.isArray(m.learnsets?.[k])?'checked':''}> ${esc(k==='levelUp'?'Level-up':k.toUpperCase())} reviewed</label>${area(k,k==='levelUp'?'Level-up (level: move per line)':k.toUpperCase()+' moves (one per line)',m.learnsets?.[k]?.map(v=>typeof v==='string'?v:v.level+': '+v.move).join('\n'))}</section>`).join('')}`;
    save=()=>{meta.learnsets??={};for(const k of LEARN){const a=lines(k);if(!a.length&&!$('#pw-reviewed-'+k).checked){delete meta.learnsets[k];continue;}meta.learnsets[k]=k==='levelUp'?a.map(s=>{const match=s.match(/^(\d+)\s*:\s*(.+)$/);if(!match)throw Error('Use level: move, e.g. 7: Tackle.');return{level:Number(match[1]),move:match[2]};}):a;}};
   }else if(step==='breeding'){
    body=input('eggGroups','Egg groups (comma-separated)',m.breeding?.eggGroups?.join(', '))+input('genderRatio','Female percentage or genderless',m.breeding?.genderRatio)+input('eggCycles','Egg cycles',m.breeding?.eggCycles,'number',0,255)+keyField('hatchSpecies','Hatch species key (optional)',m.breeding?.hatchSpecies)+keyList+input('category','Dex category',m.dex?.category)+area('entry','Pokédex entry',m.dex?.entry)+input('heightDm','Height (decimetres)',m.dex?.heightDm,'number',0,65535)+input('weightHg','Weight (hectograms)',m.dex?.weightHg,'number',0,65535)+input('catchRate','Catch rate',m.catchRate,'number',0,255)+input('baseExperience','Base experience',m.baseExperience,'number',0,65535)+input('friendship','Friendship',m.friendship,'number',0,255)+input('growthRate','Growth rate',m.growthRate);
    save=()=>{meta.breeding??={};meta.dex??={};set(meta.breeding,'eggGroups',text('eggGroups')?.split(',').map(x=>x.trim()).filter(Boolean));set(meta.breeding,'genderRatio',text('genderRatio')?.toLowerCase()==='genderless'?'genderless':num('genderRatio'));set(meta.breeding,'eggCycles',num('eggCycles'));set(meta.breeding,'hatchSpecies',text('hatchSpecies'));for(const k of ['category','entry'])set(meta.dex,k,text(k));for(const k of ['heightDm','weightHg'])set(meta.dex,k,num(k));for(const k of ['catchRate','baseExperience','friendship'])set(meta,k,num(k));set(meta,'growthRate',text('growthRate'));};
   }else{
    body=`<h3>Completion checklist</h3>${Object.entries(pr.issues).map(([k,v])=>`<p><b>${esc(STEPS.find(s=>s[0]===k)?.[1]||k)}:</b> ${esc(v.length?v.join(' · '):'Reviewed')}</p>`).join('')}<h3>Reviewed native source limitations</h3>${pr.blockers.map(x=>`<p class="callout">${esc(x)}</p>`).join('')||'<p>No guided preflight blocker detected. The exact source adapter still validates all fields, palette sharing, moves, evolution links and source identity before queuing an install.</p>'}<p>Export portable JSON or ZIP even if incomplete. Native installation is a separate reviewed transaction on the exact Emerald Expansion source and requires a fresh save.</p><button id="pw-detail" type="button">Open Pokémon definition & export</button>${api.source?'<button id="pw-native" type="button">Review native species installer</button>':''}`;
   }
   const index=STEPS.findIndex(x=>x[0]===step);
   api.modal('Pokémon Workshop · '+g.name,`<p><b>${esc(m.key)}</b> · ${pr.done}/${pr.total} sections reviewed</p><div class="smart-actions" style="flex-wrap:wrap">${STEPS.map(([k,label],i)=>`<button type="button" data-pw-step="${k}" ${k===step?'class="primary" aria-current="step"':''}>${i+1}. ${esc(label)}${k!=='review'&&!pr.issues[k]?.length?' ✓':''}</button>`).join('')}</div><h3>${esc(STEPS[index][1])}</h3>${body}<div class="smart-actions">${save?'<button type="button" id="pw-save" class="primary">Save section</button>':''}${index>0?'<button type="button" id="pw-prev">Previous</button>':''}${index<STEPS.length-1?'<button type="button" id="pw-next" class="primary">Save & next</button>':''}<button id="pw-back" type="button">All Pokémon</button></div>`);
   statUI?.bind();abilityUI?.bind();
   function commit(){if(save){save();api.change(()=>updatePortableSpecies(P(),id,meta));api.refresh();}}
   function go(next){try{commit();show(id,next);}catch(e){api.error(e);}}
   $('#pw-back').onclick=()=>{try{commit();browser();}catch(e){api.error(e);}};
   document.querySelectorAll('[data-pw-step]').forEach(b=>b.onclick=()=>go(b.dataset.pwStep));if($('#pw-save'))$('#pw-save').onclick=()=>go(step);if($('#pw-next'))$('#pw-next').onclick=()=>go(STEPS[index+1][0]);if($('#pw-prev'))$('#pw-prev').onclick=()=>go(STEPS[index-1][0]);
   document.querySelectorAll('[data-pw-art],[data-pw-shiny]').forEach(b=>b.onclick=()=>{try{const role=b.dataset.pwArt||b.dataset.pwShiny;if(!group(P(),id).views[role]){api.change(()=>ensureWorkshopRole(P(),id,role));api.refresh();}api.sprites().open({kind:'custom',id,side:role,shiny:!!b.dataset.pwShiny});}catch(e){api.error(e);}});
   document.querySelectorAll('[data-pw-confirm]').forEach(b=>b.onchange=()=>{try{api.change(()=>confirmWorkshopShiny(P(),id,b.dataset.pwConfirm,b.checked));api.refresh();show(id,step);}catch(e){api.error(e);}});
   if($('#pw-custom'))$('#pw-custom').onclick=()=>{try{commit();editMetadata(group(P(),id));}catch(e){api.error(e);}};
   if($('#pw-detail'))$('#pw-detail').onclick=()=>detail(group(P(),id));if($('#pw-native'))$('#pw-native').onclick=()=>api.source().open('species');
   function add(container,r,fields){const row=document.createElement('article');row.className='studio-record';row.innerHTML=fields.map(([k,label,type])=>`<label>${esc(label)}${Array.isArray(type)?`<select data-field="${k}">${opt(type,r[k])}</select>`:`<input data-field="${k}" type="${type||'text'}" value="${esc(r[k]??'')}" ${k==='target'?'list="pw-key-options"':''}>`}</label>`).join('')+'<button type="button" data-remove>Remove row</button>';row.querySelector('[data-remove]').onclick=()=>row.remove();$('#pw-'+container).append(row);}
   if(step==='evolution'){const fields=[['method','Method',['level','item','trade','friendship','custom']],['target','Target species key'],['level','Level (optional)','number'],['item','Item (optional)'],['condition','Custom condition (optional)']];for(const r of m.evolutions||[]){if(!fields[0][2].includes(r.method))fields[0][2].push(r.method);add('evolutions',r,fields);}$('#pw-add-evolution').onclick=()=>add('evolutions',{method:'level'},fields);}
   if(step==='drops'){const held=[['item','Item name'],['chance','Chance (%)','number']],drops=[...held,['on','When',['defeat','capture','both']],['quantity','Quantity','number']];for(const r of m.heldItems||[])add('held',r,held);for(const r of m.drops||[])add('drops',r,drops);$('#pw-add-held').onclick=()=>add('held',{},held);$('#pw-add-drop').onclick=()=>add('drops',{on:'both',quantity:1},drops);$('#pw-zero-ev').onclick=()=>STATS.forEach(k=>$('#pw-'+k).value='0');}
  }catch(e){api.error(e);}
 }
 return{show};
}
