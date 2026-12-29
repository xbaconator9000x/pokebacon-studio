import {inspectPairedBattle,importPairActors,importPairPortrait,defaultPairDialogue,pairPreview,PAIR_DIALOGUE,PAIR_TEAM,applyPairedBattle} from './source-paired-battle.js';
import {readFieldDialogueMetrics,fitFieldDialogue} from './native-dialogue-composer.js';
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const url=b=>'data:image/png;base64,'+btoa(String.fromCharCode(...b));
export function sourcePairedBattleUI(api,{files,settings,content,actions,button,state,status}){
 const p=inspectPairedBattle(files,settings.engine);if(!p){content.textContent='The attached source does not have a reviewed paired battle profile.';return;}
 if(p.installed){content.textContent='This source already contains the paired encounter. Existing native code and art are retained; reattach the original unmodified source to create or revise a queued encounter.';actions('');return;}
 let draft=settings.sourcePairedBattle?structuredClone(settings.sourcePairedBattle):{version:1,actors:null,portrait:null,dialogue:defaultPairDialogue(files)},key='jessie',baseline=JSON.stringify(draft),generation=0;
 const current=()=>document.contains(content);
 content.innerHTML='<p>Requires a fossil first. One-time battle on the reviewed Mt Moon exit.</p>'+
 '<h3>Actors and battle portrait</h3><p>Import two 9-frame 32×32 actor sheets and palettes in a ZIP.</p><p>Portrait: 64×64 indexed PNG, up to 16 colours, index 0 transparent.</p>'+
 '<label>Actor ZIP <input id="pairActors" type="file" accept=".zip,application/zip"></label><div id="pairActorPreview" class="field-row"></div>'+
 '<label>Pair portrait <input id="pairPortrait" type="file" accept=".png,image/png"></label><div id="pairPortraitPreview"></div>'+
 '<h3>Single trainer battle</h3><p>'+PAIR_TEAM.map(([n,l])=>esc(n)+' Lv. '+l).join(' · ')+'</p>'+
 '<p>Both approach, face the player, exclaim and challenge. The native trainer victory flag prevents repeats. Losing does not mark the encounter defeated.</p>'+
 '<h3>Dialogue</h3><p>Editable draft lines, not a claimed verbatim Yellow transcript.</p><label>Dialogue<select id="pairDialogueKey">'+PAIR_DIALOGUE.map(([k,l])=>'<option value="'+esc(k)+'">'+esc(l)+'</option>').join('')+'</select></label>'+
 '<textarea id="pairDialogueText" rows="4" aria-label="Dialogue text" maxlength="1024"></textarea><div class="field-row">'+button('pairFit','Auto-fit text')+button('pairPage','New page')+button('pairLine','New line')+'</div><p id="pairState" role="status"></p>';
 function renderPreview(){
  $('pairActorPreview').innerHTML=draft.actors?Object.entries(draft.actors).map(([n,a])=>'<div><b>'+esc(n)+'</b><br><img src="'+url(pairPreview({...a,raw:a.raw.slice(0,512)},32,32))+'" alt="'+esc(n)+' native first frame (9 imported)" style="image-rendering:pixelated;width:64px;height:64px;max-width:100%"><br><small>9 frames</small></div>').join(''):'<p>No actor graphics selected.</p>';
  $('pairPortraitPreview').innerHTML=draft.portrait?'<img src="'+url(pairPreview(draft.portrait,64,64))+'" alt="Reviewed paired native battle portrait" style="image-rendering:pixelated;width:128px;height:128px">':'<p>No portrait selected. Export is not queued.</p>';
  $('pairState').textContent=settings.sourcePairedBattle?'Queued in project. Review & build to export source.':'Unqueued scene. Import both assets and confirm dialogue.';
 }
 function saveText(){draft.dialogue[key]=$('pairDialogueText').value;}
 function show(){ $('pairDialogueKey').value=key;$('pairDialogueText').value=draft.dialogue[key];renderPreview();}
 $('pairDialogueKey').onchange=e=>{saveText();key=e.target.value;show();};
 $('pairFit').onclick=()=>{try{saveText();draft.dialogue[key]=fitFieldDialogue(draft.dialogue[key],readFieldDialogueMetrics(files));show();}catch(e){api.error(e);}};
 for(const[id,t]of [['pairPage','\\p'],['pairLine','\\n']])$(id).onclick=()=>{const tbox=$('pairDialogueText');tbox.setRangeText(t,tbox.selectionStart,tbox.selectionEnd,'end');saveText();};
 for(const[id,field,read]of [['pairActors','actors',importPairActors],['pairPortrait','portrait',importPairPortrait]])$(id).onchange=async e=>{const n=++generation;try{const f=e.target.files?.[0];if(!f)return;const a=await read(new Uint8Array(await f.arrayBuffer()));if(!current()||n!==generation)return;draft[field]=a;renderPreview();}catch(err){if(current())api.error(err);}finally{e.target.value='';}};
 actions(button('pairQueue','Queue paired encounter','class="primary"')+button('pairDiscard','Discard unqueued edits')+button('pairRestore','Restore original encounter state'));
 $('pairQueue').onclick=()=>{try{saveText();const candidate=structuredClone(draft);applyPairedBattle(files,files,settings.engine,{sourcePairedBattle:candidate});api.change(()=>{settings.sourcePairedBattle=candidate;});api.refresh();baseline=JSON.stringify(draft);renderPreview();status('Paired encounter queued. Review & build to export source; native playtest still required.');}catch(e){api.error(e);}};
 $('pairDiscard').onclick=()=>{generation++;draft=JSON.parse(baseline);show();status('Unqueued paired scene changes discarded.');};
 $('pairRestore').onclick=()=>{api.change(()=>delete settings.sourcePairedBattle);draft={version:1,actors:null,portrait:null,dialogue:defaultPairDialogue(files)};baseline=JSON.stringify(draft);api.refresh();show();status('Original scene retained. Other source edits unchanged.');};
 state.pairedBattleCanLeave=()=>{saveText();if(JSON.stringify(draft)!==baseline)throw Error('Queue or restore the paired encounter before changing tools.');};
 show();
}
