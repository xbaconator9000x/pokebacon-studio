// UI-only item browsing: never reorder a native table or an authored inventory.
const collator=new Intl.Collator('en',{sensitivity:'base',numeric:true});
const norm=value=>String(value??'').normalize('NFKD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const blank=id=>id===null||id===undefined||id===''||id===0||id==='0'||id==='ITEM_NONE';
export function itemDisplayName(id,label){
 if(label&&String(label).trim()&&!/^(?:ITEM_[A-Z0-9_]+|[A-Z0-9]+(?:_[A-Z0-9]+)+)$/.test(String(label)))return String(label);
 if(blank(id))return 'None';
 const s=String(id).replace(/^ITEM_/,'');
 return s.split('_').filter(Boolean).map(w=>/^(?:TM|HM|TR)\d+$/.test(w)?w:w==='POKEBALL'?'Poké Ball':w==='POKE'?'Poké':w==='PP'?'PP':w==='HP'?'HP':w==='EXP'?'Exp.':w[0].toUpperCase()+w.slice(1).toLowerCase()).join(' ');
}
export function sortItemChoices(entries,name=row=>row.name,id=row=>row.id){
 return [...entries].sort((a,b)=>{const ap=blank(id(a)),bp=blank(id(b));if(ap||bp)return Number(bp)-Number(ap);return collator.compare(String(name(a)??''),String(name(b)??''))||collator.compare(String(id(a)??''),String(id(b)??''))||String(id(a)??'').localeCompare(String(id(b)??''),'en');});
}
export function itemSearchMatch(query,label,id){
 const q=norm(query),hay=norm(String(label??'')+' '+String(id??''));
 if(!q)return true;
 return q.split(' ').every(term=>hay.includes(term)||hay.replaceAll(' ','').includes(term));
}
// A native select keeps its current value (even if it doesn't match search)
// and the None/default option pinned. Never synthesize an unavailable ID.
export function bindItemPickerSearch(search,select,{pinned=o=>blank(o.value)}={}){
 if(!search||!select)return;
 const all=sortItemChoices(Array.from(select.options),o=>o.textContent,o=>pinned(o)?'':o.value);
 let lastQuery;
 const filter=()=>{
  if(lastQuery===search.value)return;lastQuery=search.value;
  const current=select.value,q=search.value,rows=all.filter(o=>pinned(o)||o.value===current||itemSearchMatch(q,o.textContent,o.value));
  select.replaceChildren(...rows);
  if(rows.some(o=>o.value===current))select.value=current;
 };
 search.addEventListener('input',filter);search.addEventListener('search',filter);
 search.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();e.stopPropagation();filter();}});
 filter();
 return {reset(value){search.value='';lastQuery=undefined;filter();if(value!==undefined)select.value=String(value);}};
}
