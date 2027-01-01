// Shared stat authoring/preview. All individual arrays use the trainer schema:
// HP, Attack, Defence, Special Attack, Special Defence, Speed.
import {sourceText} from './source-archive.js';
import {paintEncounterAvatar} from './encounter-avatars.js';
export const STAT_NAMES=Object.freeze(['HP','Attack','Defence','Sp. Atk','Sp. Def','Speed']);
export const NATURE_NAMES=Object.freeze(['Hardy','Lonely','Brave','Adamant','Naughty','Bold','Docile','Relaxed','Impish','Lax','Timid','Hasty','Serious','Jolly','Naive','Modest','Mild','Quiet','Bashful','Rash','Calm','Gentle','Sassy','Careful','Quirky']);
const NATURE_AXES=[1,2,5,3,4],axisOrder=[0,1,2,5,4,3],int=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
const validSix=(v,min,max)=>Array.isArray(v)&&v.length===6&&v.every(x=>int(x,min,max));
const sum=v=>v.reduce((a,b)=>a+b,0);
const safeText=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function natureNumber(value){
 if(int(value,0,24))return value;
 const n=NATURE_NAMES.findIndex(x=>x.toUpperCase()===String(value??'').replace(/^NATURE_/,'').toUpperCase());
 return n>=0?n:null;
}
export function calculatePokemonStats(base,member,{evMax=252,evTotal=510,ivMax=31,shedinja=member?.species==='SPECIES_SHEDINJA'}={}){
 if(!validSix(base,1,255)||!member||!int(member.level,1,100)||!validSix(member.ivs,0,ivMax)||!validSix(member.evs,0,evMax)||sum(member.evs)>evTotal)return null;
 const nature=natureNumber(member.nature);if(nature===null)return null;
 const up=NATURE_AXES[Math.floor(nature/5)],down=NATURE_AXES[nature%5],lvl=member.level;
 return base.map((b,i)=>{
  const n=Math.floor((2*b+member.ivs[i]+Math.floor(member.evs[i]/4))*lvl/100);
  if(i===0)return shedinja?1:n+lvl+10;
  const raw=n+5;
  return up===down?raw:Math.floor(raw*(i===up?110:i===down?90:100)/100);
 });
}
// Clamp an intentional individual change against both the per-stat and the
// remaining budget. Do not silently mutate an imported invalid allocation.
export function statAllocationMaximum(values,index,{cap=252,budget=510}={}){
 if(!Array.isArray(values)||values.length!==6||!int(index,0,5)||values.some(x=>!Number.isFinite(x)))return 0;
 return Math.max(0,Math.min(cap,budget-values.reduce((a,b,i)=>a+(i===index?0:Math.max(0,b)),0)));
}
export function randomPokemonEVs({evMax=252,evTotal=510,random=Math.random}={}){
 // Randomly partition a legal total in a shuffled stat order. Unlike six
 // independent rolls, every spread obeys both caps and fills the budget.
 const values=[0,0,0,0,0,0],order=[0,1,2,3,4,5];let left=Math.min(evTotal,evMax*6);
 for(let i=order.length-1;i>0;i--){const j=Math.max(0,Math.min(i,Math.floor(random()*(i+1))));[order[i],order[j]]=[order[j],order[i]];}
 for(let i=0;i<order.length;i++){const min=Math.max(0,left-(order.length-i-1)*evMax),max=Math.min(evMax,left),v=min+Math.max(0,Math.min(max-min,Math.floor(random()*(max-min+1))));values[order[i]]=v;left-=v;}
 return values;
}
export function randomPokemonIVs({ivMax=31,random=Math.random}={}){return Array.from({length:6},()=>Math.max(0,Math.min(ivMax,Math.floor(random()*(ivMax+1)))));}

// Read source-defined bases only. This bounded parser accepts integer object
// macros and integer conditional expressions, never evaluates executable source.
// Ambiguous/unresolved definitions are unavailable. No bundled reference value
// is silently substituted for a hacked or conditional species.
const clean=s=>s.replace(/\/\*[\s\S]*?\*\//g,' ').replace(/\/\/[^\n]*/g,' ');
function definitions(text,map=new Map()){
 for(const m of clean(text).matchAll(/^\s*#define[ \t]+([A-Z][A-Z0-9_]*)[ \t]+([^\n]+)$/gm)){
  const value=m[2].trim(),set=map.get(m[1])||new Set();set.add(value);map.set(m[1],set);
 }return map;
}
function simpleInteger(expression,macros,seen=new Set()){
 let s=String(expression??'').trim();if(s.length>180||seen.size>20)return null;
 // Strip only genuinely enclosing parentheses.
 while(s.startsWith('(')&&s.endsWith(')')){
  let depth=0,encloses=true;for(let i=0;i<s.length;i++){if(s[i]==='(')depth++;else if(s[i]===')')depth--;if(depth===0&&i<s.length-1){encloses=false;break;}if(depth<0)return null;}
  if(!encloses||depth!==0)break;s=s.slice(1,-1).trim();
 }
 if(/^\d{1,4}$/.test(s))return Number(s);
 if(/^[A-Z][A-Z0-9_]*$/.test(s)){
  const v=macros.get(s);if(v?.size!==1||seen.has(s))return null;return simpleInteger([...v][0],macros,new Set([...seen,s]));
 }
 let depth=0,q=-1;for(let i=0;i<s.length;i++){if(s[i]==='(')depth++;else if(s[i]===')')depth--;else if(s[i]==='?'&&depth===0){q=i;break;}}if(q<0)return null;
 depth=0;let nested=0,colon=-1;for(let i=q+1;i<s.length;i++){if(s[i]==='(')depth++;else if(s[i]===')')depth--;else if(depth===0){if(s[i]==='?')nested++;if(s[i]===':'){if(!nested){colon=i;break;}nested--;}}}if(colon<0)return null;
 const bool=s.slice(0,q).trim(),or=bool.split('||');let passes=false;
 for(const disj of or){let all=true;
  for(const conjunct of disj.split('&&')){const m=conjunct.trim().match(/^\(?\s*([A-Z][A-Z0-9_]*|\d+)\s*(>=|<=|==|!=|>|<)\s*([A-Z][A-Z0-9_]*|\d+)\s*\)?$/);if(!m)return null;const a=simpleInteger(m[1],macros,seen),b=simpleInteger(m[3],macros,seen);if(a===null||b===null)return null;all&&=({'>=':a>=b,'<=':a<=b,'==':a===b,'!=':a!==b,'>':a>b,'<':a<b})[m[2]];}
  passes||=all;
 }
 return simpleInteger(s.slice(passes?q+1:colon+1,passes?colon:undefined),macros,seen);
}
// Resolve only the native numeric stat-generation branches. Unreviewed
// conditionals keep all arms, so conflicting definitions still fail closed.
function activeStatText(text,macros){
 const stack=[],out=[];let active=true;
 for(const line of text.split('\n')){
  const m=line.match(/^\s*#\s*(if|ifdef|ifndef|elif|else|endif)\b(.*)$/);
  if(!m){if(active)out.push(line);continue;}
  const kind=m[1],arg=m[2].trim();
  const condition=()=>simpleInteger(arg+' ? 1 : 0',macros);
  if(kind==='if'||kind==='ifdef'||kind==='ifndef'){const known=kind==='if'?condition():null;stack.push({parent:active,known:known!==null,matched:known===1});active=active&&(known===null||known===1);}
  else if(kind==='elif'){const frame=stack.at(-1);if(!frame)return '';const v=condition();if(v===null)frame.known=false;active=frame.parent&&(!frame.known||(!frame.matched&&v===1));frame.matched||=v===1;}
  else if(kind==='else'){const frame=stack.at(-1);if(!frame)return '';active=frame.parent&&(!frame.known||!frame.matched);}
  else{const frame=stack.pop();if(!frame)return '';active=frame.parent;}
 }
 return stack.length?'':out.join('\n');
}
function recordBody(raw){
 let depth=1,quote=null,escape=false;
 for(let i=0;i<raw.length;i++){const c=raw[i];
  if(quote){if(escape)escape=false;else if(c==='\\')escape=true;else if(c===quote)quote=null;continue;}
  if(c==='\"'||c==="'"){quote=c;continue;}
  if(c==='{')depth++;else if(c==='}'&&--depth===0)return raw.slice(0,i);
 }
 return '';
}
const FIELDS=['baseHP','baseAttack','baseDefense','baseSpAttack','baseSpDefense','baseSpeed'];
export function sourcePokemonStats(files){
 if(!(files instanceof Map))return {stats:new Map(),evMax:null,evTotal:null,ivMax:null};
 const read=p=>files.has(p)?sourceText(files.get(p)):'',common=new Map();
 for(const p of ['include/config/general.h','include/config/pokemon.h','include/constants/pokemon.h'])definitions(read(p),common);
 const stats=new Map(),bad=new Set();
 const family=[...files.keys()].filter(p=>/^src\/data\/pokemon\/species_info\/gen_[1-9]_families\.h$/.test(p));
 if(!family.length&&files.has('src/data/pokemon/base_stats.h'))family.push('src/data/pokemon/base_stats.h');
 for(const path of family){
  const macros=new Map([...common].map(([k,v])=>[k,new Set(v)])),text=activeStatText(clean(read(path)),macros);definitions(text,macros);
  const parts=text.split(/^\s*\[(SPECIES_[A-Z0-9_]+)\]\s*=\s*\{/gm);
  for(let i=1;i<parts.length;i+=2){
   const id=parts[i],block=recordBody(parts[i+1]),values=FIELDS.map(field=>{
    const found=[...block.matchAll(new RegExp('\\.'+field+'\\s*=\\s*([^,\\n]+)','g'))].map(m=>simpleInteger(m[1],macros));
    return found.length&&found.every(v=>v===found[0])?found[0]:null;
   });
   if(!validSix(values,1,255)){bad.add(id);stats.delete(id);continue;}
   const previous=stats.get(id);
   if(!bad.has(id)&&(!previous||previous.every((v,j)=>v===values[j])))stats.set(id,values);
   else{bad.add(id);stats.delete(id);}
  }
 }
 const get=k=>simpleInteger(k,common);
 const result={stats,evMax:get('MAX_PER_STAT_EVS'),evTotal:get('MAX_TOTAL_EVS'),ivMax:get('MAX_PER_STAT_IVS')};
 return result;
}
// Native base metadata uses the standard engine order: HP, Atk, Def, Speed,
// SpA, SpD. Convert to the public panel order explicitly.
export const nativeBaseOrder=values=>validSix(values,1,255)?[values[0],values[1],values[2],values[4],values[5],values[3]]:null;

function point(i,r){const a=(i*60-90)*Math.PI/180;return [150+r*Math.cos(a),139+r*Math.sin(a)];}
function poly(values,max,r=94){return axisOrder.map((j,i)=>point(i,r*(values[j]/max)).map(x=>x.toFixed(2)).join(',')).join(' ');}
export function pokemonRadarMarkup(base,actual,{baseOnly=false}={}){
 const b=validSix(base,1,255)?base:null,a=validSix(actual,1,1000)?actual:null;
 const max=Math.max(255,...(a||[]));
 const outline=Array.from({length:4},(_,i)=>'<polygon points="'+poly(Array(6).fill((i+1)/4),1)+'" class="ps-grid"/>').join('');
 const lines=axisOrder.map((j,i)=>{const [x,y]=point(i,94);return '<line x1="150" y1="139" x2="'+x+'" y2="'+y+'" class="ps-grid"/>';}).join('');
 const anchors=[[150,17,'middle'],[256,77,'middle'],[256,195,'middle'],[150,260,'middle'],[44,195,'middle'],[44,77,'middle']];
 const labels=axisOrder.map((j,i)=>{const [x,y,align]=anchors[i];return '<g text-anchor="'+align+'" transform="translate('+x+' '+y+')"><text class="ps-axis">'+STAT_NAMES[j]+'</text><text class="ps-value" y="16">'+(baseOnly?b?.[j]??'—':a?.[j]??'—')+'</text>'+(!baseOnly?'<text class="ps-base-label" y="28">'+(b?.[j]??'—')+'</text>':'')+'</g>';}).join('');
 const desc=STAT_NAMES.map((n,i)=>n+': '+(baseOnly?'base '+(b?.[i]??'unavailable'):'calculated '+(a?.[i]??'unavailable')+', base '+(b?.[i]??'unavailable'))).join('; ');
 return '<svg class="ps-radar" viewBox="0 0 300 291" role="img" aria-label="'+safeText(desc)+'">'+outline+lines+(b?'<polygon points="'+poly(b,max)+'" class="ps-base-shape"/>':'')+(a&&!baseOnly?'<polygon points="'+poly(a,max)+'" class="ps-stat-shape"/>':'')+labels+'</svg>';
}
export function mountPokemonBaseRadar(host,{getBaseStats}){
 const refresh=()=>{const stats=getBaseStats();host.innerHTML=pokemonRadarMarkup(stats,null,{baseOnly:true})+'<p class="ps-legend"><span class="ps-base-key">Base stats</span> · '+(validSix(stats,1,255)?'BST '+sum(stats):'Complete all six base stats')+'</p>';};
 host.classList.add('ps-base-panel');refresh();return {refresh};
}
export function mountPokemonStatPanel(host,{getMember,getBaseStats,onChange=()=>{},editable=true,ivMax=31,evMax=252,evTotal=510,getIcon,getName=m=>typeof m.species==='string'?m.species.replace(/^SPECIES_/,'').toLowerCase().replace(/_/g,' ').replace(/\b[a-z]/g,c=>c.toUpperCase()):'Pokémon stats',shedinja=m=>m.species==='SPECIES_SHEDINJA',fixedIvs=false,fixedEvs=false,defaultIVs=null,defaultEVs=null,defaultNature=null}={}){
 const rows=()=>Array.from({length:6},(_,i)=>'<section class="ps-stat-row"><b>'+STAT_NAMES[i]+'</b><div class="ps-controls">'+['evs','ivs'].map(k=>'<label class="ps-field"><span>'+k.slice(0,2).toUpperCase()+'</span><input type="number" inputmode="numeric" min="0" max="'+(k==='ivs'?ivMax:evMax)+'" step="1" data-party-stat="'+k+'" data-party-stat-index="'+i+'" aria-label="'+STAT_NAMES[i]+' '+k.slice(0,2).toUpperCase()+'"></label>').join('')+'</div>'+['evs','ivs'].map(k=>'<label class="ps-slider"><small>'+k.slice(0,2).toUpperCase()+'</small><input type="range" min="0" max="'+(k==='ivs'?ivMax:evMax)+'" step="1" data-ps-range="'+k+'" data-ps-index="'+i+'" aria-label="'+STAT_NAMES[i]+' '+k.slice(0,2).toUpperCase()+' slider"><small data-ps-limit="'+k+'" data-ps-index="'+i+'">'+(k==='ivs'?ivMax:evMax)+'</small></label>').join('')+'</section>').join('');
 host.classList.add('ps-panel');
 host.innerHTML='<div class="ps-header">'+(getIcon?'<canvas class="ps-icon" width="32" height="32" aria-hidden="true" hidden></canvas>':'')+'<div><b class="ps-name">Pokémon stats</b><small class="ps-status"></small></div></div><div class="ps-budget" aria-live="polite"><span data-party-ev-total></span><span data-ps-remaining></span></div><div class="ps-chart"></div><p class="ps-legend"><span class="ps-value-key">Calculated</span><span class="ps-base-key">Base stat</span></p><p class="ps-note"></p>'+(editable?'<div class="ps-rules">'+['evs','ivs'].map(k=>'<label><input type="checkbox" data-ps-fixed="'+k+'" '+((k==='ivs'?fixedIvs:fixedEvs)?'disabled':'')+'> Set '+k.slice(0,2).toUpperCase()+'s</label>').join('')+'</div><div class="ps-actions"><button type="button" data-ps-random="evs">Random EVs</button><button type="button" data-ps-random="ivs">Random IVs</button><button type="button" data-ps-zero>Clear EVs</button></div><p class="ps-error" role="status"></p><div class="ps-rows">'+rows()+'</div>':'<p class="ps-readonly">Native generated values are retained. Individual values are not authored here.</p>');
 const q=s=>host.querySelector(s),all=s=>host.querySelectorAll(s);
 let lastSpecies;
 function values(m,k){const a=m?.[k];return Array.isArray(a)?a:((k==='ivs'?defaultIVs:defaultEVs)||null);}
 function refresh({inputs=true}={}){
  const m=getMember(),base=getBaseStats(m),ivs=values(m,'ivs'),evs=values(m,'evs'),nature=m.nature??defaultNature;
  const actual=calculatePokemonStats(base,{...m,ivs,evs,nature},{evMax,evTotal,ivMax,shedinja:shedinja(m)});
  const total=Array.isArray(evs)&&evs.every(Number.isFinite)?sum(evs):null,valid=validSix(evs,0,evMax)&&total<=evTotal;
  q('[data-party-ev-total]').textContent='EVs '+(total??'Native')+' / '+evTotal;
  q('[data-ps-remaining]').textContent=total===null?'Budget not set':(valid?(evTotal-total)+' left':Math.max(0,total-evTotal)+' over / invalid');
  q('.ps-budget').classList.toggle('ps-invalid',total!==null&&!valid);
  q('.ps-name').textContent=getName(m);
  q('.ps-status').textContent='Lv. '+(m.level??'—')+' · '+(natureNumber(nature)===null?'Native nature':NATURE_NAMES[natureNumber(nature)]);
  q('.ps-chart').innerHTML=pokemonRadarMarkup(base,actual);
  q('.ps-note').textContent=!validSix(base,1,255)?'Base stats unavailable in this source or ROM. No substitute values used.':!actual?'Set fixed IVs, EVs and nature to calculate individual stats. Native generated values are not guessed.':'Normal stats at the selected level; save-specific challenge rules and held items are not included.';
  if(lastSpecies!==m.species&&getIcon){lastSpecies=m.species;const icon=q('.ps-icon'),wanted=m.species;icon.hidden=true;Promise.resolve().then(()=>getIcon(m)).then(v=>{if(v&&host.isConnected&&getMember().species===wanted){paintEncounterAvatar(icon,v,String(wanted));icon.hidden=false;}}).catch(()=>{});}
  if(!editable)return;
  for(const k of ['ivs','evs']){
   const active=Boolean(m[k]),arr=values(m,k),check=q('[data-ps-fixed="'+k+'"]');check.checked=active;
   for(const input of all('[data-party-stat="'+k+'"],[data-ps-range="'+k+'"]')){
    const i=+(input.dataset.partyStatIndex??input.dataset.psIndex),hard=k==='ivs'?ivMax:evMax,maximum=k==='ivs'?ivMax:statAllocationMaximum(arr||[0,0,0,0,0,0],i,{cap:evMax,budget:evTotal});
    // Both fields retain the absolute per-stat scale, so six HP EVs never
    // appear to fill the entire 252-EV track. The budget clamps actual writes.
    input.max=String(hard);input.dataset.budgetMax=String(maximum);input.title=k==='evs'?'Maximum with current other EVs: '+maximum:'Maximum IV: '+ivMax;input.disabled=!active;
    if(inputs)input.value=arr?.[i]??0;
    input.classList.toggle('ps-invalid',active&&(!int(arr?.[i],0,hard)||(k==='evs'&&!valid)));
   }
   for(const label of all('[data-ps-limit="'+k+'"]'))label.textContent=k==='ivs'?ivMax:evMax;
  }
 }
 function change(k,i,v,input){
  const m=getMember(),current=m[k];if(!Array.isArray(current))return;
  if(!Number.isFinite(v))return;const max=k==='ivs'?ivMax:statAllocationMaximum(current,i,{cap:evMax,budget:evTotal}),next=Math.max(0,Math.min(max,Math.round(v)));
  const copy=current.slice();copy[i]=next;m[k]=copy;
  q('.ps-error').textContent=next===v?'':('Clamped to '+next+' ('+(k==='ivs'?'IV limit':'remaining EV budget / stat limit')+').');
  // Updating both controls is safe for drag and touch; preserve the focused
  // numeric text while the user is typing, and reconcile on blur.
  refresh({inputs:false});
  for(const other of all('[data-party-stat="'+k+'"],[data-ps-range="'+k+'"]'))if(+(other.dataset.partyStatIndex??other.dataset.psIndex)===i&&other!==input)other.value=next;
  if(input.type==='range'||next!==v)input.value=next;
  onChange();
 }
 if(editable){
  for(const input of all('[data-party-stat],[data-ps-range]')){
   const k=input.dataset.partyStat??input.dataset.psRange,i=+(input.dataset.partyStatIndex??input.dataset.psIndex);
   input.addEventListener('input',()=>change(k,i,input.valueAsNumber,input));
   input.addEventListener('change',()=>{change(k,i,input.valueAsNumber,input);refresh();});
  }
  for(const check of all('[data-ps-fixed]'))check.onchange=()=>{
   const k=check.dataset.psFixed,m=getMember();if(check.checked)m[k]=[...(values(m,k)||[0,0,0,0,0,0])];else delete m[k];q('.ps-error').textContent='';refresh();onChange();
  };
  for(const button of all('[data-ps-random]'))button.onclick=()=>{
   const k=button.dataset.psRandom,m=getMember();m[k]=k==='ivs'?randomPokemonIVs({ivMax}):randomPokemonEVs({evMax,evTotal});q('.ps-error').textContent='';refresh();onChange();
  };
  q('[data-ps-zero]').onclick=()=>{getMember().evs=Array(6).fill(0);q('.ps-error').textContent='';refresh();onChange();};
 }
 refresh();
 return {refresh};
}
