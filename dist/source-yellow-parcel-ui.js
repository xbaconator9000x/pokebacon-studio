import {dialogueComposerMarkup,mountDialogueComposer,readFieldDialogueMetrics} from './native-dialogue-composer.js';
import {inspectYellowParcel,defaultParcelDialogue,PARCEL_DIALOGUE,PARCEL_SCENE_STEPS,validateParcelDialogue} from './source-yellow-parcel.js';
import {validateDialogueText} from './source-map-dialogue.js';
export function sourceYellowParcelUI(api,{files,settings,content,actions,button,state,status}){
 const esc=api.esc,profile=inspectYellowParcel(files,settings.engine);
 if(!profile){content.innerHTML='<p class="callout">No reviewed Viridian Mart source with the required native Pokégear support. Original scene retained.</p>';actions('');return;}
 let working={...(settings.sourceYellowParcel?.dialogue||defaultParcelDialogue(files))},key=state.yellowParcelDialogueKey||'clerk';
 if(!Object.hasOwn(working,key))key='clerk';
 const charmap=new TextDecoder().decode(files.get('charmap.txt'));let baseline=JSON.stringify(working);
 content.innerHTML='<p>'+(profile.installed?'Update the installed Professor Elm scene. Existing dialogue, NPC, map and quest state are retained unless you edit the dialogue.':'Replace the original Viridian Mart parcel introduction with Professor Elm. The original item, flag progression, shop and Oak delivery remain in place.')+'</p>'+
 '<section aria-label="Scene plan"><h3>Scene plan</h3><ol>'+PARCEL_SCENE_STEPS.map(([title,desc])=>'<li><b>'+esc(title)+'</b><br><small>'+esc(desc)+'</small></li>').join('')+'</ol></section>'+
 '<p class="hint-line">Elm starts at (4, 3), facing the clerk. The player enters at (4, 7), steps to (4, 5) to keep Elm’s reaction visible, then steps to (4, 4) and later aside to (5, 4). Elm walks out. The reviewed layout and objects are checked before export.</p>'+
 '<label>Scene dialogue<select id="sourceYellowParcelDialogueKey">'+PARCEL_DIALOGUE.map(([k,label])=>'<option value="'+esc(k)+'" '+(key===k?'selected':'')+'>'+esc(label)+'</option>').join('')+'</select></label>'+
 '<p id="sourceYellowParcelStatus" class="hint-line"></p>'+dialogueComposerMarkup+
 '<p>The parcel uses the native key-item fanfare. Elm’s exclamation uses the native alert sound, and his number uses Heart &amp; Soul’s existing contact-registration fanfare and engine flags. The scene plays once. A full Bag leaves the quest pending and allows a retry by talking to Elm.</p>'+
 '<button type="button" id="sourceYellowParcelImport">Import dialogue JSON</button><input type="file" id="sourceYellowParcelFile" accept=".json,application/json" hidden>';
 const $=sel=>content.querySelector(sel),metrics=readFieldDialogueMetrics(files),composer=mountDialogueComposer($('#nativeDialogueComposer'),value=>validateDialogueText(value,charmap),metrics);
 function readField(){const v=composer.read();validateDialogueText(v,charmap);working[key]=v;return v;}
 function show(){state.yellowParcelDialogueKey=key;$('#sourceYellowParcelDialogueKey').value=key;composer.set(working[key]);$('#sourceYellowParcelStatus').textContent=key+' · '+(settings.sourceYellowParcel?'queued scene':profile.installed?'installed scene retained':'original scene retained');}
 state.yellowParcelCanLeave=()=>{readField();if(JSON.stringify(working)!==baseline)throw Error('Queue the parcel scene dialogue or discard unqueued text before leaving.');};
 $('#sourceYellowParcelDialogueKey').onchange=e=>{try{readField();key=e.target.value;show();}catch(err){e.target.value=key;api.error(err);}};
 $('#sourceYellowParcelImport').onclick=()=>$('#sourceYellowParcelFile').click();
 $('#sourceYellowParcelFile').onchange=async e=>{try{
  const f=e.target.files?.[0];if(!f)return;if(f.size>65536)throw Error('Use a dialogue JSON file no larger than 64 KiB.');
  const imported=JSON.parse(await f.text()),values=imported?.dialogue||imported;
  validateParcelDialogue(files,values);working=Object.fromEntries(PARCEL_DIALOGUE.map(([k])=>[k,values[k]]));show();status('Dialogue imported locally. Queue the scene to keep it.');
 }catch(err){api.error(err);}finally{e.target.value='';}};
 actions(button('sourceYellowParcelQueue',profile.installed?'Queue Elm scene update':'Queue Elm parcel scene','class="primary"')+button('sourceYellowParcelRestore',profile.installed?'Restore imported Elm scene':'Restore original parcel scene')+button('sourceYellowParcelDiscard','Discard unqueued dialogue'));
 document.querySelector('#sourceYellowParcelQueue').onclick=()=>{try{readField();validateParcelDialogue(files,working);api.change(()=>{settings.sourceYellowParcel={version:1,dialogue:{...working}};});api.refresh();baseline=JSON.stringify(working);show();status('Elm handoff queued. Review & build to export source.');}catch(err){api.error(err);}};
 document.querySelector('#sourceYellowParcelRestore').onclick=()=>{try{api.change(()=>{delete settings.sourceYellowParcel;});working=defaultParcelDialogue(files);baseline=JSON.stringify(working);api.refresh();show();status((profile.installed?'Imported Elm scene':'Original parcel scene')+' restored. Other edits unchanged.');}catch(err){api.error(err);}};
 document.querySelector('#sourceYellowParcelDiscard').onclick=()=>{working={...(settings.sourceYellowParcel?.dialogue||defaultParcelDialogue(files))};baseline=JSON.stringify(working);show();};
 show();
}
