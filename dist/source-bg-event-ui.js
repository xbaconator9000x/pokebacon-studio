// Rendering helper for the existing source map event panel; no independent menu.
import{BG_FACING,BG_FIELDS}from'./source-bg-events.js';
export function renderSourceEventProperties(container,event,choices=[]){
 container.replaceChildren();const original=JSON.parse(event.identity),add=(label,control,wide=false)=>{const el=document.createElement('label');el.textContent=label+' ';if(wide){el.style.flex='1 1 100%';el.style.minWidth='0';control.style.width='100%';control.style.maxWidth='100%';}el.append(control);container.append(el);return el;};
 const hint=text=>{const p=document.createElement('p');p.style.flex='1 1 100%';p.style.overflowWrap='anywhere';p.textContent=text;container.append(p);};
 if(event.list==='bg_events'){
  if(original.type==='sign')hint('Sign script (unchanged): '+original.script);
  else if(original.type==='hidden_item')hint('Collection flag (unchanged): '+original.flag+'. Changing the reward does not reset a previously collected item.');
  else if(original.type==='secret_base')hint('Secret base identity (unchanged): '+original.secret_base_id);
  if(!BG_FIELDS.some(k=>Object.hasOwn(event.properties,k)))hint('Payload is read-only for this event or source profile. Its existing supported position and elevation can still be edited.');
 }
 for(const [key,value]of Object.entries(event.properties)){
  const id='sourceEventProp_'+key;
  if(key==='player_facing_dir'){const sel=document.createElement('select');sel.id=id;for(const [v,name]of Object.entries(BG_FACING))sel.add(new Option(name,v));sel.value=value;add('Player must face',sel,true);continue;}
  if(key==='item'){
   const search=document.createElement('input');search.id='sourceBgItemSearch';search.type='search';search.placeholder='Find e.g. Rare Candy';search.autocomplete='off';add('Search hidden item',search,true);
   const sel=document.createElement('select');sel.id=id;let selected=value;const filter=()=>{const q=search.value.trim().toLowerCase();sel.replaceChildren(...choices.filter(c=>c.id===selected||c.name.toLowerCase().includes(q)||c.id.toLowerCase().includes(q.replace(/\s+/g,'_'))).map(c=>new Option(c.name+' · '+c.id,c.id)));sel.value=selected;};sel.onchange=()=>{selected=sel.value;};search.oninput=filter;filter();add('Hidden item',sel,true);continue;
  }
  if(key==='underfoot'){const input=document.createElement('input');input.id=id;input.type='checkbox';input.checked=value;const el=add('Native underfoot flag',input);el.className='check';el.style.flex='1 1 100%';hint('Underfoot suppresses the ordinary facing/A-button pickup. Other pickup behavior depends on native game logic.');if(event.defaulted?.includes(key))hint('Original field omitted: compiler default is off; an explicit field is only written if changed.');continue;}
  const input=document.createElement('input');input.id=id;input.type='number';input.min=key==='quantity'?'1':'0';input.max=key==='var_value'?'65535':key==='quantity'?'127':'15';input.value=value;input.style.width='6em';
  const label=key==='var_value'?'Trigger comparison ('+original.var+' equals)':key==='quantity'?'Item quantity':({elevation:'Elevation',movement_range_x:'Range X',movement_range_y:'Range Y'}[key]||key.replaceAll('_',' '));const field=add(label,input,key==='var_value');if(key!=='var_value')field.classList.add('source-event-number');
  if(key==='var_value')hint('Changes only when this selected trigger runs. Variable and script remain unchanged; review related triggers and story progression.');
  if(key==='quantity'&&event.defaulted?.includes(key))hint('Original quantity omitted: compiler default is 1; an explicit field is only written if changed.');
 }
}
export function readSourceEventProperties(container,event,choices=[]){const props={};for(const [k,v]of Object.entries(event.properties)){
 const input=container.querySelector('#sourceEventProp_'+k);if(k==='player_facing_dir'){if(!Object.hasOwn(BG_FACING,input.value))throw Error('Choose a native sign direction.');props[k]=input.value;continue;}
 if(k==='item'){if(!choices.some(c=>c.id===input.value))throw Error('Choose a verified ordinary item.');props[k]=input.value;continue;}
 if(k==='underfoot'){props[k]=input.checked;continue;}
 const n=input.valueAsNumber,min=k==='quantity'?1:0,max=k==='var_value'?65535:k==='quantity'?127:15;if(!Number.isInteger(n)||n<min||n>max)throw Error('Event property must be between '+min+' and '+max+'.');props[k]=typeof v==='string'?String(n):n;
 }return props;}
