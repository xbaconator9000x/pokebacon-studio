import{sortItemChoices,itemSearchMatch}from'./item-picker-order.js';
// Generalised held-item rule authoring. Source allocation and compilation are
// separately reviewed; a saved draft never means an executable rule.
const MAX_RULES=16,MAX_EFFECTS=4,MAX_MATCHES=100;
const selectorKinds=[['species','Specific Pokémon or form'],['line','Evolutionary line'],['all','All Pokémon']];
const effectKinds=[['type','Change type'],['species','Change Pokémon / form']];
const slots=[['primary','Primary type'],['secondary','Secondary type'],['both','Both types']];
const newEffect=()=>({kind:'type',slot:'primary',type:''});
const newRule=()=>({id:globalThis.crypto.randomUUID(),selector:{kind:'species',ref:''},item:'',effects:[newEffect()]});
export const heldRuleDraftReason=rule=>rule.selector.kind!=='species'&&rule.effects.some(e=>e.kind==='species')?'Replacing an entire evolutionary line or all Pokémon is draft-only.':'';
export function describeHeldRule(rule,options){
 const name=(kind,ref)=>options[kind].find(([id])=>id===ref)?.[1]||ref||'Not selected';
 const subject=rule.selector.kind==='all'?'any Pokémon':rule.selector.kind==='line'?'a Pokémon in the evolutionary line of '+name('species',rule.selector.ref):name('species',rule.selector.ref);
 const effects=rule.effects.map(e=>e.kind==='species'?'Change to '+name('species',e.ref):'Set '+slots.find(([k])=>k===e.slot)?.[1].toLowerCase()+' to '+name('types',e.type));
 return {condition:'If '+subject+' holds '+name('items',rule.item),effects};
}
export function sourceHeldRulesUI({api,settings,files,content,helpers,review,render,status}){
 const {heldRuleOptions,validateHeldRules,heldRuleSourceSupported}=helpers,esc=api.esc;
 const options=heldRuleOptions(files,api.project());
 const available=heldRuleSourceSupported(files,settings.engine);
 let rules=structuredClone(settings.heldRules||[]),reviewing=false;
 const queries=new Map(),$=q=>content.querySelector(q);
 const val=(id,label,selected)=>`<option value="${esc(id)}"${id===selected?' selected':''}>${esc(label)}</option>`;
 const choices=(entries,current,placeholder='Choose…')=>val('',placeholder,current)+entries.map(([id,label])=>val(id,label,current)).join('')+(current&&!entries.some(([id])=>id===current)?val(current,'Unavailable: '+current,current):'');
 const fixed=(field,entries,current,attrs='')=>`<label>${esc(field)}<select ${attrs}>${entries.map(([id,label])=>val(id,label,current)).join('')}</select></label>`;
 const picker=(label,dataKey,kind,current)=>{
   const q=queries.get(dataKey)||'',all=options[kind],matches=all.filter(([id,name])=>kind==='items'?itemSearchMatch(q,name,id):(id+' '+name).toLowerCase().includes(q.toLowerCase()));
   let entries=kind==='items'?matches:matches.slice(0,MAX_MATCHES);
   const existing=all.find(([id])=>id===current);if(existing&&!entries.some(([id])=>id===current))entries=[existing,...entries];if(kind==='items')entries=sortItemChoices(entries,r=>r[1],r=>r[0]);
   return `<label>Search ${esc(label)}<input type="search" data-held-search="${esc(dataKey)}" value="${esc(q)}" placeholder="Name or ID" autocomplete="off"></label><label>${esc(label)}<select data-held-pick="${esc(dataKey)}" data-held-kind="${kind}">${choices(entries,current)}</select></label><small data-held-results="${esc(dataKey)}">${kind!=='items'&&matches.length>MAX_MATCHES?`Showing first ${MAX_MATCHES} of ${matches.length}; search to narrow.`:`${matches.length} choices`}</small>`;
 };
 const identify=key=>{const [r,e]=key.split(':');return {rule:rules[+r],effect:e===undefined?null:rules[+r].effects[+e]};};
 function getPicker(key){const [r,e,field]=key.split(':');const rule=rules[+r];if(field==='target')return rule.effects[+e].ref;if(e==='item')return rule.item;if(e==='selector')return rule.selector.ref;return '';}
 function setPicker(key,value){const [r,e,field]=key.split(':');const rule=rules[+r];if(field==='target')rule.effects[+e].ref=value;else if(e==='item')rule.item=value;else if(e==='selector')rule.selector.ref=value;}
 function syncSearch(el){
   const key=el.dataset.heldSearch,pick=content.querySelector('[data-held-pick="'+key+'"]'),q=el.value;
   queries.set(key,q);const current=getPicker(key),kind=pick.dataset.heldKind,all=options[kind],matches=all.filter(([id,name])=>kind==='items'?itemSearchMatch(q,name,id):(id+' '+name).toLowerCase().includes(q.toLowerCase()));
   let entries=kind==='items'?matches:matches.slice(0,MAX_MATCHES),existing=all.find(([id])=>id===current);
   if(existing&&!entries.some(([id])=>id===current))entries=[existing,...entries];if(kind==='items')entries=sortItemChoices(entries,r=>r[1],r=>r[0]);
   pick.innerHTML=choices(entries,current);
   content.querySelector('[data-held-results="'+key+'"]').textContent=kind!=='items'&&matches.length>MAX_MATCHES?'Showing first '+MAX_MATCHES+' of '+matches.length+'; search to narrow.':matches.length+' choices';
 }
 const move=(entries,i,dir)=>{const j=i+dir;if(j>=0&&j<entries.length)[entries[i],entries[j]]=[entries[j],entries[i]];};
 function draw(){
   reviewing=false;
   content.innerHTML=`<h3>Custom held-item rules</h3>
   <p>If a Pokémon holds a chosen item, change its type or form. Rules run from top to bottom: the first matching rule wins, and its additional effects run in order. Removing the item restores normal behaviour on supported native builds. For a full evolutionary line, select any member.</p>
   <p class="callout">${available?'The attached source matches a reviewed native adapter. Native party/box Give/Take, cold saves, Dex preservation and controlled battle damage are proven for bounded fixtures; all battle, encounter and Dex interactions are not yet proven. Specific species/form, evolutionary line and all Pokémon can be selected for type changes; form replacement requires a specific species without conflicting native forms or growth-rate changes. In-battle transfer of species-changing items is restricted. General rules require an external source build. The complete selection will be checked before saving.':'Draft-only for this source. You can design and save rules, but native export/build will refuse unsupported rules.'}</p>
   <p>Any item or Pokémon listed by this source can be searched by name or constant. Imported Pokémon and project-created items use stable project references. Reviewed source can allocate up to four complete hold-only item designs; custom use and held-effect templates need additional support.</p>
   <div id="heldRulesRows">${rules.map((r,i)=>`<fieldset class="held-rule-record"><legend>Rule ${i+1}</legend>
     ${fixed('If Pokémon',selectorKinds,r.selector.kind,`data-held-selector="${i}"`)}
     ${r.selector.kind==='all'?'<p>Applies to all Pokémon.</p>':picker(r.selector.kind==='line'?'Evolutionary line (select any member)':'Pokémon or form',i+':selector','species',r.selector.ref)}
     ${picker('Held item',i+':item','items',r.item)}
     ${r.item?.startsWith('item:')?'<p class="studio-status needs-attention">Project item: source review checks the item is hold-only, has a complete icon, and can be allocated.</p>':''}
     <h4>Then</h4>
     ${r.effects.map((e,j)=>`<fieldset class="held-rule-record"><legend>Effect ${j+1}</legend>
       ${fixed('Effect',effectKinds,e.kind,`data-held-effect="${i}:${j}"`)}
       ${e.kind==='type'?fixed('Type to change',slots,e.slot,`data-held-slot="${i}:${j}"`)+`<label>Type<select data-held-type="${i}:${j}">${choices(options.types,e.type)}</select></label>`:picker('Target Pokémon or form',i+':'+j+':target','species',e.ref)}
       <div class="held-rule-controls"><button type="button" data-held-effect-up="${i}:${j}" ${j?'':'disabled'}>Earlier</button><button type="button" data-held-effect-down="${i}:${j}" ${j+1<r.effects.length?'':'disabled'}>Later</button><button type="button" data-held-effect-remove="${i}:${j}" ${r.effects.length>1?'':'disabled'}>Remove effect</button></div>
     </fieldset>`).join('')}
     <button type="button" data-held-effect-add="${i}" ${r.effects.length<MAX_EFFECTS?'':'disabled'}>Add effect</button>
     ${heldRuleDraftReason(r)?`<p class="studio-status needs-attention">${esc(heldRuleDraftReason(r))}</p>`:''}
     <div class="held-rule-controls"><button type="button" data-held-rule-up="${i}" ${i?'':'disabled'}>Earlier rule</button><button type="button" data-held-rule-down="${i}" ${i+1<rules.length?'':'disabled'}>Later rule</button><button type="button" data-held-rule-remove="${i}">Delete rule</button></div>
   </fieldset>`).join('')||'<p>No custom rules yet.</p>'}</div>
   <div class="held-rule-controls"><button type="button" id="heldRulesAdd" ${rules.length<MAX_RULES?'':'disabled'}>Add held-item rule</button><button type="button" id="heldRulesReview" class="primary">Review custom rules</button></div>`;
   const bind=(query,handler)=>content.querySelectorAll(query).forEach(el=>handler(el));
   const redraw=()=>{queries.clear();draw();};
   bind('[data-held-search]',el=>{el.oninput=()=>syncSearch(el);el.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();e.stopPropagation();syncSearch(el);}});});
   bind('[data-held-pick]',el=>el.onchange=()=>{setPicker(el.dataset.heldPick,el.value);if(el.dataset.heldKind==='items')draw();});
   bind('[data-held-selector]',el=>el.onchange=()=>{const r=rules[+el.dataset.heldSelector];r.selector=el.value==='all'?{kind:'all'}:{kind:el.value,ref:r.selector.ref||''};redraw();});
   bind('[data-held-effect]',el=>el.onchange=()=>{const {rule}=identify(el.dataset.heldEffect),j=+el.dataset.heldEffect.split(':')[1];rule.effects[j]=el.value==='type'?newEffect():{kind:'species',ref:''};redraw();});
   bind('[data-held-slot]',el=>el.onchange=()=>identify(el.dataset.heldSlot).effect.slot=el.value);
   bind('[data-held-type]',el=>el.onchange=()=>identify(el.dataset.heldType).effect.type=el.value);
   bind('[data-held-rule-up]',el=>el.onclick=()=>{move(rules,+el.dataset.heldRuleUp,-1);redraw();});
   bind('[data-held-rule-down]',el=>el.onclick=()=>{move(rules,+el.dataset.heldRuleDown,1);redraw();});
   bind('[data-held-rule-remove]',el=>el.onclick=()=>{rules.splice(+el.dataset.heldRuleRemove,1);redraw();});
   bind('[data-held-effect-add]',el=>el.onclick=()=>{const r=rules[+el.dataset.heldEffectAdd];if(r.effects.length<MAX_EFFECTS)r.effects.push(newEffect());redraw();});
   for(const [name,dir] of [['Up',-1],['Down',1]])bind('[data-held-effect-'+name.toLowerCase()+']',el=>el.onclick=()=>{const [i,j]=el.dataset['heldEffect'+name].split(':').map(Number);move(rules[i].effects,j,dir);redraw();});
   bind('[data-held-effect-remove]',el=>el.onclick=()=>{const [i,j]=el.dataset.heldEffectRemove.split(':').map(Number);if(rules[i].effects.length>1)rules[i].effects.splice(j,1);redraw();});
   $('#heldRulesAdd').onclick=()=>{if(rules.length<MAX_RULES)rules.push(newRule());redraw();};
   $('#heldRulesReview').onclick=reviewRules;
 }
 function reviewRules(){
   try{validateHeldRules({...settings,heldRules:rules});}catch(e){api.error(e);return;}
   let problem=rules.map(heldRuleDraftReason).find(Boolean)||'';
   if(rules.length&&!available)problem='This source does not match the reviewed native adapter.';
   if(!problem&&rules.length){try{review(structuredClone(rules));}catch(e){problem=e.message||String(e);}}
   reviewing=true;
   content.innerHTML=`<h3>Review custom held-item rules</h3><p>${rules.length?rules.length+' ordered rule(s). First matching rule wins.':'All custom held-item rules will be removed.'}</p>
   ${problem?`<p class="studio-status needs-attention">Draft only. ${esc(problem)} Native export/build is blocked until resolved.</p>`:'<p class="callout">Source review passed. Save these source settings, export source and rebuild externally. This review does not itself prove native gameplay.</p>'}
   ${rules.map((r,i)=>{const d=describeHeldRule(r,options);return `<fieldset class="held-rule-record"><legend>Rule ${i+1}</legend><p>${esc(d.condition)}</p><ol>${d.effects.map(e=>`<li>${esc(e)}</li>`).join('')}</ol></fieldset>`;}).join('')}
   <div class="held-rule-controls"><button type="button" id="heldRulesBack">Back to edit</button><button type="button" id="heldRulesConfirm" class="primary">${problem?'Save draft only':'Save custom rules'}</button></div>`;
   $('#heldRulesBack').onclick=draw;content.scrollIntoView({block:'start'});
   $('#heldRulesConfirm').onclick=()=>{if(!reviewing)return;reviewing=false;api.change(()=>settings.heldRules=structuredClone(rules));api.refresh();render();status?.(problem?'Custom held-item rules saved as draft only. Native export is blocked.':'Custom held-item rules saved. Rebuild to use them.');};
 }
 draw();
}
