import {inspectSourceStarterIVs,queueSourceStarterIVs,applySourceStarterIVs} from './source-starter-ivs.js';
export function sourceStarterIVsUI(api,{files,settings,content,actions,button,status,state}){
 const p=inspectSourceStarterIVs(files,settings.engine);if(!p){content.textContent='No exact reviewed scripted capture and gift profile. The original native source is unchanged.';actions('');return;}
 const options=[['original','Original rule · all IVs 10'],['0','Random IVs · no guaranteed perfect stat'],...Array.from({length:6},(_,i)=>[String(i+1),'At least '+(i+1)+' perfect IV'+(i===0?'':'s')])];
 const label=m=>options.find(([k])=>k===String(m))?.[1]||'Unknown';
 const mode=v=>v==='original'?v:Number(v);
 const current=()=>api.project().sourceEngine;
 const existing=settings.sourceStarterIVs;
 let baseline=existing?String(existing.mode):String(p.mode);
 content.innerHTML='<h3>Scripted starting partner</h3><p>Choose how many different stats are guaranteed a perfect individual value (31). The other stats are random and may also roll 31. This affects only the reviewed scripted capture and its exact handed-over Pokémon, not wild encounters, other gifts or Pokémon already in a save.</p><p><b>Rule in attached source:</b> '+label(p.mode)+'</p><label>Guaranteed perfect IVs<select id="starterIVMode">'+options.map(([key,text])=>'<option value="'+key+'">'+text+'</option>').join('')+'</select></label><p id="starterIVStatus" role="status"></p><p class="hint-line">Three distinct guaranteed perfect IVs were verified in the original native scripted capture and gift. Other counts use the same reviewed selection loop; rebuild and playtest your chosen setting on a fresh save. Existing saves stay unchanged.</p>';
 actions(button('starterIVQueue','Queue starter IVs','class="primary"')+button('starterIVDiscard','Discard unqueued selection')+button('starterIVRemove','Remove queued IV edit'));
 const get=id=>document.getElementById(id),select=get('starterIVMode');
 function render(){const queued=current().sourceStarterIVs;get('starterIVStatus').textContent=queued?'Queued: '+label(queued.mode)+'. Review & build to export.':'No IV change queued.';get('starterIVQueue').disabled=select.value===baseline;get('starterIVDiscard').disabled=select.value===baseline;get('starterIVRemove').disabled=!queued;}
 select.value=baseline;select.onchange=render;
 get('starterIVQueue').onclick=()=>{try{if(current()!==settings)throw Error('The active source changed. Reopen the starter IV tool.');const q=queueSourceStarterIVs(files,settings.engine,mode(select.value));if(q)applySourceStarterIVs(files,files,settings.engine,{sourceStarterIVs:q});api.change(()=>{if(q)settings.sourceStarterIVs=q;else delete settings.sourceStarterIVs;});baseline=select.value;api.refresh();render();status(q?'Starter IVs queued for the reviewed source.':'Original source retained.');}catch(e){api.error(e);}};
 get('starterIVDiscard').onclick=()=>{select.value=baseline;render();status('Unqueued selection discarded.');};
 get('starterIVRemove').onclick=()=>{try{if(current()!==settings)throw Error('The active source changed. Reopen the starter IV tool.');api.change(()=>delete settings.sourceStarterIVs);baseline=String(p.mode);select.value=baseline;api.refresh();render();status('Queued IV edit removed; attached source unchanged.');}catch(e){api.error(e);}};
 state.starterIVCanLeave=()=>{if(select.value!==baseline)throw Error('Queue or discard the starter IV selection before changing tools.');};render();
}
