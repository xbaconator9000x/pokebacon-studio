import {sortItemChoices} from './item-picker-order.js';
import {inspectSourceEvolutions,editableEvolutionSpecies,evolutionDisplay,evolutionLabels,evolutionMethodChoices,evolutionParamMode,evolutionItemChoices,applySourceEvolutionEdits} from './source-evolutions.js';
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function sourceEvolutionUI(api,{files,settings,state,actions}){
 const $=q=>document.querySelector(q),esc=api.esc,p=inspectSourceEvolutions(files,settings.engine);
 if(!p){$('#sourceContent').textContent='This source does not expose the reviewed stock evolution table.';actions('');return;}
 const names=[...p.species].sort((a,b)=>evolutionDisplay(a).localeCompare(evolutionDisplay(b)));
 const name=id=>esc(evolutionDisplay(id));
 const opts=(ids,value)=>ids.map(id=>'<option value="'+esc(id)+'" '+(id===value?'selected':'')+'>'+name(id)+'</option>').join('');
 const how=(value)=>evolutionMethodChoices(settings.engine).map(m=>'<option value="'+esc(m)+'" '+(m===value?'selected':'')+'>'+esc(evolutionLabels[m])+'</option>').join('');
 let selected=p.species.has(state.evolutionSpecies)?state.evolutionSpecies:'SPECIES_KADABRA';
 const read=s=>settings.evolutionEdits?.find(e=>e.species===s)?.rules||p.rows.get(s)||[];
 const store=(rules)=>{
  const before=p.rows.get(selected)||[],rest=(settings.evolutionEdits||[]).filter(e=>e.species!==selected);
  if(!equal(before,rules))rest.push({species:selected,before,rules});
  // Validate the whole queued graph and row ownership before committing history.
  applySourceEvolutionEdits(files,files,{...settings,evolutionEdits:rest});
  api.change(()=>{if(rest.length)settings.evolutionEdits=rest;else delete settings.evolutionEdits;});api.refresh();draw();
 };
 const errors=fn=>{try{fn();}catch(e){api.error(e);draw();}};
 const field=(m,v,attrs)=>{const kind=evolutionParamMode(m);
  return kind==='level'?'<label>Level <input '+attrs+' type="number" min="1" max="100" value="'+esc(v)+'"></label>':kind==='none'?'':('<label>Item <select '+attrs+'>'+opts(sortItemChoices(evolutionItemChoices(m),evolutionDisplay,id=>id),v)+'</select></label>');};
 const defaultParam=m=>evolutionParamMode(m)==='level'?'36':evolutionParamMode(m)==='none'?'0':evolutionItemChoices(m)[0];
 $('#sourceContent').innerHTML='<p>Reviewed FireRed and Emerald source. Edit native evolution rules, then review and rebuild. Special native evolution rows are read-only; FireRed’s original National Dex and day/night restrictions remain. Source features that change the evolution engine or item constants must be exported separately; review verifies this before building.</p><div class="field-row"><label>Find Pokémon<input type="search" id="sourceEvoSearch" placeholder="Kadabra"></label><label>Pokémon<select id="sourceEvoSpecies"></select></label></div><div id="sourceEvoRows"></div>';
 function search(){
  const q=$('#sourceEvoSearch').value.toLowerCase();const matches=names.filter(n=>evolutionDisplay(n).toLowerCase().includes(q)||n.toLowerCase().includes(q));if(!matches.includes(selected)&&matches.length)selected=matches[0];state.evolutionSpecies=selected;
  $('#sourceEvoSpecies').innerHTML=opts(matches,selected);$('#sourceEvoSpecies').disabled=!matches.length;
  if(matches.length)draw();else $('#sourceEvoRows').innerHTML='<p>No matching Pokémon.</p>';
 }
 function draw(){
  const before=p.rows.get(selected)||[],rules=read(selected),locked=!editableEvolutionSpecies(settings.engine,before);
  $('#sourceEvoRows').innerHTML='<h3>'+name(selected)+'</h3><p>'+rules.length+' / 5 native rules · '+(equal(before,rules)?'Original':'Edited')+' · '+(settings.evolutionEdits?.length||0)+' queued Pokémon</p>'+
   (locked?'<p class="callout">This Pokémon has special native behavior. Its full evolution row is read-only.</p>'+rules.map(r=>'<p>'+esc(evolutionLabels[r.method])+' '+(r.param==='0'?'':name(r.param))+' → '+name(r.target)+'</p>').join(''):
    rules.map((r,i)=>'<article class="source-feature"><div class="field-row"><label>Method<select data-evo-method="'+i+'">'+how(r.method)+'</select></label>'+field(r.method,r.param,'data-evo-param="'+i+'"')+'</div><label>Evolves into<select data-evo-target="'+i+'">'+opts(names.filter(s=>s!==selected),r.target)+'</select></label><button data-evo-remove="'+i+'" type="button">Remove rule</button></article>').join('')+
    (rules.length<5?'<details id="sourceEvoAdd"><summary>Add evolution rule</summary><div class="field-row"><label>Method<select id="sourceEvoNewMethod">'+how('EVO_LEVEL')+'</select></label><span id="sourceEvoNewParam">'+field('EVO_LEVEL','36','id="sourceEvoNewParamInput"')+'</span></div><label>Evolves into<select id="sourceEvoNewTarget"><option value="">Choose Pokémon</option>'+opts(names.filter(s=>s!==selected),'')+'</select></label><button id="sourceEvoAddRule" type="button">Add rule</button></details>':'')+
    '<button id="sourceEvoRestore" type="button" '+(equal(before,rules)?'disabled':'')+'>Restore imported evolution rules</button>');
  if(locked)return;
  for(const el of document.querySelectorAll('[data-evo-method]'))el.onchange=()=>errors(()=>{const i=+el.dataset.evoMethod,m=el.value;store(rules.map((r,j)=>i===j?{method:m,param:defaultParam(m),target:r.target}:r));});
  for(const el of document.querySelectorAll('[data-evo-param]'))el.onchange=()=>errors(()=>store(rules.map((r,i)=>i===+el.dataset.evoParam?{...r,param:el.value}:r)));
  for(const el of document.querySelectorAll('[data-evo-target]'))el.onchange=()=>errors(()=>store(rules.map((r,i)=>i===+el.dataset.evoTarget?{...r,target:el.value}:r)));
  for(const el of document.querySelectorAll('[data-evo-remove]'))el.onclick=()=>errors(()=>store(rules.filter((_,i)=>i!==+el.dataset.evoRemove)));
  if($('#sourceEvoNewMethod')){
   $('#sourceEvoNewMethod').onchange=e=>{$('#sourceEvoNewParam').innerHTML=field(e.target.value,defaultParam(e.target.value),'id="sourceEvoNewParamInput"');};
   $('#sourceEvoAddRule').onclick=()=>errors(()=>{const m=$('#sourceEvoNewMethod').value;store([...rules,{method:m,param:$('#sourceEvoNewParamInput')?.value||'0',target:$('#sourceEvoNewTarget').value}]);});
  }
  $('#sourceEvoRestore').onclick=()=>errors(()=>store(before));
 }
 $('#sourceEvoSearch').oninput=search;$('#sourceEvoSpecies').onchange=e=>{selected=e.target.value;state.evolutionSpecies=selected;draw();};
 search();actions('');
}
