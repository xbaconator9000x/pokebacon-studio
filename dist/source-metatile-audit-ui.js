import {auditMetatileDonor,repairMetatileDonor} from './source-metatile-layer-audit.js';
export function bindSourceMetatileAudit({root,bank,getCurrent,setCurrent,save,status,task,onError}){
 if(!root)return ()=>{};
 const q=s=>root.querySelector(s);
 root.innerHTML='<summary>Compare original bank and repair layers</summary><p>Compare a trusted original donor .bvd without replacing your bank. The donor must have the exact original metatile tile words at the same indices. Confirm its tiles and palette are from the same artwork yourself. Appended metatiles are left alone.</p><input type="file" id="sourceDonorFile" accept=".bvd" hidden><button id="sourceDonorChoose" type="button">Choose donor BVD</button><p id="sourceDonorSummary" role="status"></p><div style="display:flex;flex-wrap:wrap;gap:6px"><button id="sourceDonorReport" type="button" disabled>Download audit report</button><button id="sourceDonorApply" type="button" disabled>Apply selected layer fixes locally</button></div><div id="sourceDonorRows"></div>';
 let donor=null,audit=null,base=null,selected=new Set(),generation=0;
 const clear=()=>{generation++;donor=null;audit=null;base=null;selected.clear();q('#sourceDonorSummary').textContent='';q('#sourceDonorRows').replaceChildren();q('#sourceDonorReport').disabled=true;q('#sourceDonorApply').disabled=true;};
 function button(label,onClick){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=onClick;return b;}
 function p(text){const el=document.createElement('p');el.textContent=text;return el;}
 function render(){
  const rows=q('#sourceDonorRows');rows.replaceChildren();q('#sourceDonorApply').disabled=!selected.size;q('#sourceDonorReport').disabled=false;
  if(audit.status!=='exact-art'){q('#sourceDonorSummary').textContent=audit.reason;return;}
  q('#sourceDonorSummary').textContent=audit.originalCount+' exact original tile-word records · '+audit.appendedCount+' appended (untouched) · '+audit.changes.length+' layer differences · '+audit.owners.length+' map owners';
  rows.append(p(audit.warning||'No layer differences.'),p('Owners: '+audit.owners.join(', ')),p(audit.behaviors.length+' behavior ID differences. '+audit.behaviorCaution));
  if(!audit.changes.length)return;
  const controls=document.createElement('div'),count=p(selected.size+' selected');controls.append(button('Select all listed fixes',()=>{selected=new Set(audit.changes.map(x=>x.index));render();}),button('Clear selection',()=>{selected.clear();render();}),count);rows.append(controls);
  const list=document.createElement('div');list.style.maxHeight='15rem';list.style.overflowY='auto';list.style.border='1px solid currentColor';list.style.borderRadius='8px';list.style.padding='4px 8px';const labels=['Normal','Covered','Split'];
  for(const c of audit.changes){const label=document.createElement('label');label.className='check';label.style.margin='0';label.style.minHeight='40px';label.style.padding='3px 0';const input=document.createElement('input');input.type='checkbox';input.checked=selected.has(c.index);input.onchange=()=>{input.checked?selected.add(c.index):selected.delete(c.index);count.textContent=selected.size+' selected';q('#sourceDonorApply').disabled=!selected.size;};label.append(input,document.createTextNode(' ID '+(audit.globalStart+c.index)+' · '+labels[c.from]+' → '+labels[c.to]));list.append(label);}
  rows.append(list,p('These changes affect every listed map using this bank. Nothing changes until you apply the selected fixes locally, confirm the map owners, then queue the metatiles.'));
 }
 q('#sourceDonorChoose').onclick=()=>q('#sourceDonorFile').click();
 q('#sourceDonorFile').onchange=task(async()=>{clear();const f=q('#sourceDonorFile').files?.[0];q('#sourceDonorFile').value='';if(!f)return;if(!/\.bvd$/i.test(f.name)||f.size>20488)throw Error('Choose an original Advance Map .bvd donor file.');const g=generation,b=new Uint8Array(await f.arrayBuffer());if(g!==generation||!root.isConnected)return;base=getCurrent();donor=b;audit=auditMetatileDonor(base,donor,bank);render();});
 q('#sourceDonorReport').onclick=()=>{if(audit)save(new Blob([JSON.stringify(audit,null,2)+'\n'],{type:'application/json'}),bank.label+'-donor-audit.json');};
 q('#sourceDonorApply').onclick=()=>{try{if(!audit||!donor||base!==getCurrent())throw Error('Bank changed. Compare the original donor again.');const approved=audit.changes.filter(x=>selected.has(x.index));const next=repairMetatileDonor(base,donor,bank,approved);setCurrent(next);clear();status('Selected layers fixed locally. Confirm the listed map owners and queue metatiles. Behavior, tile words and appended IDs were preserved.');}catch(e){onError(e);}};
 return clear;
}
