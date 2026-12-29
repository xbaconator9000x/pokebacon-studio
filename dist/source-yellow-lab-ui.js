import {dialogueComposerMarkup,mountDialogueComposer,readFieldDialogueMetrics} from './native-dialogue-composer.js';
import {inspectYellowLab,defaultYellowLabDialogue,YELLOW_LAB_DIALOGUE,validateYellowLabDialogue,validateYellowLabSettings,yellowLabExportBlocker} from './source-yellow-lab.js';
import {validateDialogueText} from './source-map-dialogue.js';
export function sourceYellowLabUI(api,{files,settings,content,actions,button,state,status}){
 const esc=api.esc,profile=inspectYellowLab(files,settings.engine);
 if(!profile){content.innerHTML='<p class="callout">No reviewed early lab source. Original starter scene retained.</p>';actions('');return;}
 const captureReady=profile.captureInstalled||(profile.captureQueuePossible&&!!settings.sourceCatchTutorial);
 let working={...(settings.sourceYellowLab?.dialogue||defaultYellowLabDialogue())},key=state.yellowLabDialogueKey||'arrival';
 if(!Object.hasOwn(working,key))key='arrival';
 const charmap=new TextDecoder().decode(files.get('charmap.txt'));
 let loaded=working[key],baseline=JSON.stringify(working);
 content.innerHTML='<p>One ball on the original centre table position. The rival takes Eevee when you interact with the ball. Oak then gives you the Pikachu from the catching demonstration when you talk to him.</p>'+
 '<div class="field-row">'+profile.balls.map(r=>'<span><b>'+(r.x===9?'●':'○')+'</b> '+(r.x===9?'Centre: Eevee':'Hidden')+'</span>').join('')+'</div>'+
 '<p class="hint-line">The first rival battle uses Eevee; later rival teams are unchanged. The caught Pikachu identity survives a save before pickup. Fresh saves recommended for this changed opening.</p>'+
 (!captureReady?'<p class="callout">Complete and queue the reviewed catching demonstration first, or attach its source export. You can save the one-ball design now, but cannot export an incomplete starter route.</p>':'')+
 '<label>Scene dialogue<select id="sourceYellowLabDialogueKey">'+YELLOW_LAB_DIALOGUE.map(([k,label])=>'<option value="'+esc(k)+'" '+(key===k?'selected':'')+'>'+esc(label)+'</option>').join('')+'</select></label>'+
 '<p id="sourceYellowLabDialogueStatus" class="hint-line"></p>'+dialogueComposerMarkup+
 '<p>Import a JSON object with the displayed scene keys, or edit each box with the native text controls. Received Pokémon text uses {STR_VAR_1} for its name.</p>'+
 '<button type="button" id="sourceYellowLabImport">Import dialogue JSON</button><input type="file" id="sourceYellowLabDialogueFile" accept=".json,application/json" hidden>';
 const metrics=readFieldDialogueMetrics(files);
 const $=sel=>content.querySelector(sel),composer=mountDialogueComposer($('#nativeDialogueComposer'),value=>validateDialogueText(value,charmap),metrics,()=>key==='received'&&metrics?.pokemonLength?{'{STR_VAR_1}':metrics.nameWidth*metrics.pokemonLength}:{ });
 function readField(){const v=composer.read();validateDialogueText(v,charmap);working[key]=v;return v;}
 function show(){
  state.yellowLabDialogueKey=key;$('#sourceYellowLabDialogueKey').value=key;loaded=working[key];composer.set(loaded);
  $('#sourceYellowLabDialogueStatus').textContent=key+' · '+(settings.sourceYellowLab?'queued sequence':settings.sourceLabArrivalDraft?'staged only':'original scene retained');
 }
 state.yellowLabCanLeave=()=>{readField();if(JSON.stringify(working)!==baseline)throw Error('Queue the lab dialogue changes or discard unqueued text before leaving.');};
 $('#sourceYellowLabDialogueKey').onchange=e=>{try{readField();key=e.target.value;show();}catch(err){e.target.value=key;api.error(err);}};
 $('#sourceYellowLabImport').onclick=()=>$('#sourceYellowLabDialogueFile').click();
 $('#sourceYellowLabDialogueFile').onchange=async e=>{try{
  const f=e.target.files?.[0];if(!f)return;if(f.size>65536)throw Error('Use a dialogue JSON file no larger than 64 KiB.');
  const imported=JSON.parse(await f.text()),values=imported?.dialogue||imported;
  validateYellowLabDialogue(files,values);working=Object.fromEntries(YELLOW_LAB_DIALOGUE.map(([k])=>[k,values[k]]));show();status('Dialogue imported locally. Queue the complete lab sequence to keep it.');
 }catch(err){api.error(err);}finally{e.target.value='';}};
 actions((captureReady?button('sourceYellowLabQueue','Queue complete lab sequence','class="primary"'):'')+button('sourceYellowLabStage','Save one-ball design')+button('sourceYellowLabRestore','Restore original lab')+button('sourceYellowLabDiscard','Discard unqueued dialogue'));
 const queue=document.querySelector('#sourceYellowLabQueue');if(queue)queue.onclick=()=>{try{
  readField();validateYellowLabDialogue(files,working);const r={version:1,dialogue:{...working}};validateYellowLabSettings({sourceYellowLab:r});
  api.change(()=>{settings.sourceYellowLab=r;delete settings.sourceLabArrivalDraft;});api.refresh();baseline=JSON.stringify(working);show();status('Complete one-ball lab sequence queued. Review & build to export source.');
 }catch(err){api.error(err);}};
 document.querySelector('#sourceYellowLabStage').onclick=()=>{try{
  state.yellowLabCanLeave();
  api.change(()=>{settings.sourceLabArrivalDraft={version:1,visibleBall:'LOCALID_SQUIRTLE_BALL'};delete settings.sourceYellowLab;});api.refresh();show();status(yellowLabExportBlocker(settings));
 }catch(err){api.error(err);}};
 document.querySelector('#sourceYellowLabRestore').onclick=()=>{try{
  api.change(()=>{delete settings.sourceLabArrivalDraft;delete settings.sourceYellowLab;});working=defaultYellowLabDialogue();baseline=JSON.stringify(working);api.refresh();show();status('Original lab restored. Other source edits are unchanged.');
 }catch(err){api.error(err);}};
 document.querySelector('#sourceYellowLabDiscard').onclick=()=>{working={...(settings.sourceYellowLab?.dialogue||defaultYellowLabDialogue())};baseline=JSON.stringify(working);show();};
 show();
}
