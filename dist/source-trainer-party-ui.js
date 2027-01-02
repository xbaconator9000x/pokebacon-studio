import {moveRowMarkup,moveSearchText} from './pokemon-move-metadata.js';
import {trainerDefaultMoves} from './source-trainer-learn-methods.js';
export const trainerMoveName=s=>s?.replace(/^MOVE_/,'').toLowerCase().replace(/_/g,' ').replace(/\b[a-z]/g,c=>c.toUpperCase())||'None';
const statNames=['HP','Atk','Def','SpA','SpD','Spe'];
export function trainerStatMarkup(member,esc){
 return '<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.4rem">'+['ivs','evs'].flatMap(kind=>statNames.map((n,i)=>'<label style="min-width:0">'+n+' '+kind.toUpperCase().slice(0,-1)+'<input style="width:100%;min-width:0" type="number" inputmode="numeric" min="0" max="'+(kind==='ivs'?31:252)+'" step="1" data-party-stat="'+kind+'" data-party-stat-index="'+i+'" value="'+esc(member[kind]?.[i]??0)+'"></label>')).join('')+'</div><p data-party-ev-total class="hint-line">EV total: '+(member.evs??[]).reduce((a,b)=>a+b,0)+' / 510</p>';
}
export function bindTrainerStats(node,member,onChange){
 for(const input of node.querySelectorAll('[data-party-stat]'))input.oninput=()=>{
  const {partyStat:k,partyStatIndex:j}=input.dataset;
  const a=member[k]?.slice()??[0,0,0,0,0,0];a[+j]=input.valueAsNumber;
  member[k]=a;node.querySelector('[data-party-ev-total]').textContent='EV total: '+(member.evs??[]).reduce((t,v)=>t+v,0)+' / 510';onChange();
 };
}
export function mountTrainerMoves(node,{member,catalog,esc,onChange}){
 let custom=Boolean(member.moves?.length||member.allowNonstandard); const methods=catalog.learnMethods(member.species),known=new Set([...(methods?.labels.keys()??[]),...(catalog.movesBySpecies.get(member.species)??[])]);
 // Keep the engine's real level-selected moves as a native default, not an authored copy.
 const preview=()=>{
  const modes=[['Classic',methods?.gen3],['Modern',methods?.gen7]];
  return modes.map(([mode,data])=>{const out=trainerDefaultMoves(data,member.level);return out?mode+': '+out.map(trainerMoveName).join(', '):null;}).filter(Boolean).join(' · ')||'The engine selects moves for this level and save rules.';
 };
 const detailFor=id=>catalog.moveDetails?.get(id)??catalog.moveDetails?.get(catalog.moveCanonical?.get(id));
 const stateLabels=id=>methods?.labels.get(id)?.join(' / ')||(known.has(id)?'Method unverified':member.allowNonstandard?'Non-standard / unverified':'Method unverified');
 function draw(){
  const label=custom?'Custom moves':'Level-up (engine default)';
  node.innerHTML='<label>Moveset<select data-party-mode><option value="level">Level-up (engine default)</option><option value="custom">Custom moves</option></select></label><p class="hint-line">'+esc(custom?'Your moves '+(member.moves?.length||0)+'/4 · Choose up to four distinct moves.':preview())+'</p>'+(custom?'<label style="display:flex;align-items:center;gap:.45rem"><input style="width:auto;margin:0" type="checkbox" data-party-nonstandard '+(member.allowNonstandard?'checked':'')+'> Allow non-standard moves</label><div data-party-custom></div>':'');
  node.querySelector('[data-party-mode]').value=custom?'custom':'level';
  node.querySelector('[data-party-mode]').onchange=e=>{custom=e.target.value==='custom';if(!custom){member.moves=[];delete member.allowNonstandard;}draw();onChange();};
  if(!custom)return;
  const non=node.querySelector('[data-party-nonstandard]');non.disabled=!catalog.nativeMoves.size;
  non.onchange=()=>{if(non.checked)member.allowNonstandard=true;else delete member.allowNonstandard;draw();onChange();};
  const area=node.querySelector('[data-party-custom]');
  for(let i=0;i<4;i++){
   const detail=document.createElement('details');detail.innerHTML='<summary>Move '+(i+1)+': '+esc(trainerMoveName(member.moves?.[i]))+'</summary><label>Search moves<input type="search" placeholder="Name, type, level, TM, tutor or egg" enterkeyhint="search" autocomplete="off"></label><p data-move-results aria-live="polite" class="hint-line"></p><div class="pm-list"></div>';
   const search=detail.querySelector('input'),list=detail.querySelector('div'),summary=detail.querySelector('[data-move-results]');let lastQuery;
   const choose=id=>{const slots=[...(member.moves??[])];slots[i]=id;member.moves=slots.filter(Boolean);draw();onChange();};
   function options(){
    // A touch selection blurs the search input; a redundant change event must
    // not replace the tapped button between pointer-down and click.
    if(lastQuery===search.value)return;lastQuery=search.value;
    const norm=x=>x.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim(),query=norm(search.value),terms=query.split(' ').filter(Boolean),ids=new Set(member.allowNonstandard?catalog.nativeMoves:known);
    if(member.moves?.[i])ids.add(member.moves[i]);
    const all=[...ids].filter(id=>catalog.moves.has(id)&&terms.every(q=>norm(moveSearchText({name:trainerMoveName(id),details:detailFor(id),method:stateLabels(id)})).includes(q))).sort((a,b)=>trainerMoveName(a).localeCompare(trainerMoveName(b))),hits=all.slice(0,60);summary.textContent=all.length?all.length+' matching move'+(all.length===1?'':'s')+(all.length>60?' · first 60 shown':''):'No matching moves. '+(member.allowNonstandard?'Check spelling or try another name.':'Try another name or enable non-standard moves to search the native move catalogue.');
    list.replaceChildren();for(const [id,text,right] of [['','None',''],...hits.map(id=>[id,trainerMoveName(id),stateLabels(id)])]){
     const b=document.createElement('button');b.type='button';b.className='pm-row';
     b.innerHTML=id?moveRowMarkup({name:text,details:detailFor(id),method:right},esc):'<span>'+esc(text)+'</span>';
     if(id)b.dataset.partyMoveOption=id;
     b.setAttribute('aria-pressed',String((member.moves?.[i]??'')===id));b.onclick=()=>choose(id);list.append(b);
    }
    if(all.length>60){const hint=document.createElement('small');hint.textContent='Search to narrow the list.';list.append(hint);}
   }
   for(const type of ['input','change','search','compositionend'])search.addEventListener(type,options);search.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();options();}});detail.ontoggle=()=>{if(detail.open)options();};area.append(detail);
  }
 }
 draw();return {refreshLevel:()=>{if(!custom)draw();}};
}
