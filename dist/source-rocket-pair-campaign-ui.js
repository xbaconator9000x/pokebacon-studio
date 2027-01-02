import {inspectRocketPairCampaign,importRocketPairActors,readInstalledRocketPairActors,applyRocketPairCampaign} from './source-rocket-pair-campaign.js';
import {pairPreview} from './source-paired-battle.js';
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const url=b=>'data:image/png;base64,'+btoa(String.fromCharCode(...b));
export function rocketPairCampaignUI(api,{files,settings,content,actions,button,state,status}){
 const p=inspectRocketPairCampaign(files,settings.engine);if(!p){content.textContent='The installed pair does not match the reviewed campaign profile.';actions('');return;}
 let draft=settings.sourceRocketPairCampaign?structuredClone(settings.sourceRocketPairCampaign):{version:1,actors:null,levels:p.stages.map(s=>s.levels.slice())};
 let baseline=JSON.stringify(draft),generation=0;
 const current=()=>document.contains(content);
 content.innerHTML='<h3>Scripted pair campaign</h3><p>'+ (p.installed?'Reopen the installed four-encounter campaign.':'Extend the installed Mt. Moon encounter to the three reviewed later locations.')+'</p>'+
 '<p>One shared team and victory flag per fight. Two usable player Pokémon required.</p>'+
 '<label>Trio artwork ZIP <input type="file" id="rocketPairActors" accept=".zip,application/zip"></label><div id="rocketPairPreview" class="field-row"></div>'+
 '<h3>Normal-mode teams</h3><p>Both leads enter together; Meowth follows. Level-up moves use the native species data.</p>'+
 p.stages.map((s,i)=>'<fieldset style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;padding:8px"><legend>'+esc(s.name)+'</legend>'+s.species.map((n,j)=>'<label>'+esc(n)+(j<2?' (lead)':'')+' <input style="width:100%;min-width:0" aria-label="'+esc(s.name+' '+n+' level')+'" data-rocket-level="'+i+','+j+'" type="number" min="1" max="100" value="'+draft.levels[i][j]+'"></label>').join('')+'</fieldset>').join('')+
 '<p id="rocketPairStatus" role="status"></p>';
 function pull(){content.querySelectorAll('[data-rocket-level]').forEach(e=>{const[i,j]=e.dataset.rocketLevel.split(',').map(Number);draft.levels[i][j]=Number(e.value);});}
 function render(){
   $('rocketPairPreview').innerHTML=draft.actors?Object.entries(draft.actors).map(([n,a])=>'<div><strong>'+esc(n)+'</strong><br><img src="'+url(pairPreview({...a,raw:a.raw.slice(0,512)},32,32))+'" alt="'+esc(n)+' native first frame" style="image-rendering:pixelated;width:64px;height:64px"><br><small>9 frames</small></div>').join(''):'<p>Import creator-supplied exact native artwork for all three characters.</p>';
   $('rocketPairStatus').textContent=settings.sourceRocketPairCampaign?'Queued in project. Export through Review & build.':'Draft not queued. Native game verification is required after export.';
 }
 $('rocketPairActors').onchange=async e=>{const n=++generation;try{const f=e.target.files?.[0];if(!f)return;const actors=await importRocketPairActors(new Uint8Array(await f.arrayBuffer()));if(!current()||n!==generation)return;draft.actors=actors;render();}catch(err){if(current())api.error(err);}finally{e.target.value='';}};
 actions(button('rocketPairQueue','Queue four doubles','class="primary"')+button('rocketPairDiscard','Discard unqueued edits')+button('rocketPairRestore','Restore attached source'));
 $('rocketPairQueue').onclick=()=>{try{pull();const candidate=structuredClone(draft);applyRocketPairCampaign(files,files,settings.engine,{sourceRocketPairCampaign:candidate});api.change(()=>{settings.sourceRocketPairCampaign=candidate;});baseline=JSON.stringify(draft);api.refresh();render();status('Four encounters queued. Review & build to export source; native playtest required.');}catch(e){api.error(e);}};
 $('rocketPairDiscard').onclick=()=>{generation++;draft=JSON.parse(baseline);content.querySelectorAll('[data-rocket-level]').forEach(e=>{const[i,j]=e.dataset.rocketLevel.split(',').map(Number);e.value=draft.levels[i][j];});render();};
 $('rocketPairRestore').onclick=()=>{api.change(()=>delete settings.sourceRocketPairCampaign);generation++;draft={version:1,actors:null,levels:p.stages.map(s=>s.levels.slice())};baseline=JSON.stringify(draft);content.querySelectorAll('[data-rocket-level]').forEach(e=>{const[i,j]=e.dataset.rocketLevel.split(',').map(Number);e.value=draft.levels[i][j];});api.refresh();render();status('Original attached source retained.');};
 state.pairedBattleCanLeave=()=>{pull();if(JSON.stringify(draft)!==baseline)throw Error('Queue or restore the paired campaign before changing tools.');};
 render();
 if(p.installed&&!draft.actors){const n=++generation;readInstalledRocketPairActors(files).then(a=>{if(current()&&generation===n&&!draft.actors){draft.actors=a;baseline=JSON.stringify(draft);render();}}).catch(e=>{if(current())api.error(e);});}
}
