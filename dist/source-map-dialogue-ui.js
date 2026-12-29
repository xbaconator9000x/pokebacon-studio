import {dialogueComposerMarkup,mountDialogueComposer,readFieldDialogueMetrics} from './native-dialogue-composer.js';
import {inspectSourceDialogue,queueSourceDialogueEdit,validateDialogueText} from './source-map-dialogue.js';

const readable=label=>label.replace(/^.*?_Text_/,'').replace(/_/g,' ').replace(/([a-z0-9])([A-Z])/g,'$1 $2');
export function sourceDialogueUI(api,{files,settings,content,actions,button,state,status}){
 const profiles=inspectSourceDialogue(files,settings.engine),esc=api.esc;
 if(!profiles.length){content.innerHTML='<p class="callout">No reviewed editable source dialogue blocks found.</p>';actions('');return;}
 let profile=profiles.find(p=>p.path===state.dialoguePath)||profiles[0];
 let row=profile.rows.find(r=>r.label===state.dialogueLabel)||profile.rows[0],composer,loaded='';
 const active=()=>settings.sourceDialogueEdits?.find(r=>r.path===profile.path&&r.label===row.label);
 const assertLeave=()=>{if(composer&&composer.read()!==loaded)throw Error('Queue your dialogue changes, or discard the unqueued text before leaving.');};
 state.dialogueCanLeave=assertLeave;
 content.innerHTML=`<p>Edit source text in the reviewed early Kanto map scripts. These changes keep native event instructions, movements and labels intact. The preview is for layout only, not a native ROM test.</p>
 <label>Map<select id="sourceDialogueMap">${profiles.map(p=>`<option value="${esc(p.path)}" ${p.path===profile.path?'selected':''}>${esc(p.name)}</option>`).join('')}</select></label>
 <label>Dialogue<select id="sourceDialogueLabel"></select></label><p id="sourceDialogueIdentity" class="hint-line"></p>
 ${dialogueComposerMarkup}<small>Use the control buttons for line breaks, pages and game text. Queue changes before leaving.</small>`;
 const $=sel=>content.querySelector(sel),charmap=new TextDecoder().decode(files.get('charmap.txt'));
 composer=mountDialogueComposer($('#nativeDialogueComposer'),value=>validateDialogueText(value,charmap),readFieldDialogueMetrics(files));
 function rows(){const list=$('#sourceDialogueLabel');list.innerHTML=profile.rows.map(r=>`<option value="${esc(r.label)}" ${r.label===row.label?'selected':''}>${esc(readable(r.label))}</option>`).join('');}
 function show(){state.dialoguePath=profile.path;state.dialogueLabel=row.label;loaded=active()?.text??row.text;composer.set(loaded);$('#sourceDialogueIdentity').textContent=row.label+(active()?' · queued':' · original');rows();}
 function changeSelection(fn,revert){try{assertLeave();fn();show();}catch(e){revert();api.error(e);}}
 $('#sourceDialogueMap').onchange=e=>changeSelection(()=>{profile=profiles.find(p=>p.path===e.target.value)||profile;row=profile.rows[0];},()=>{e.target.value=profile.path;});
 $('#sourceDialogueLabel').onchange=e=>changeSelection(()=>{row=profile.rows.find(r=>r.label===e.target.value)||row;},()=>{e.target.value=row.label;});
 actions(button('sourceDialogueQueue','Queue dialogue','class="primary"')+button('sourceDialogueRestore','Restore original')+button('sourceDialogueDiscard','Discard unqueued'));
 const queue=raw=>{const edits=queueSourceDialogueEdit(settings,files,settings.engine,profile.path,row.label,raw);api.change(()=>{if(edits.length)settings.sourceDialogueEdits=edits;else delete settings.sourceDialogueEdits;});api.refresh();show();status('Dialogue queued. Review & build to export.');};
 document.querySelector('#sourceDialogueQueue').onclick=()=>{try{queue(composer.read());}catch(e){api.error(e);}};
 document.querySelector('#sourceDialogueRestore').onclick=()=>{try{const edits=(settings.sourceDialogueEdits||[]).filter(r=>r.path!==profile.path||r.label!==row.label);api.change(()=>{if(edits.length)settings.sourceDialogueEdits=edits;else delete settings.sourceDialogueEdits;});api.refresh();show();status('Original dialogue restored.');}catch(e){api.error(e);}};
 document.querySelector('#sourceDialogueDiscard').onclick=()=>show();
 show();
}
