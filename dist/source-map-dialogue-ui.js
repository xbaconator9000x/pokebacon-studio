import {isNativeMugshotSite,validateNativeMugshotBindings,prepareNativeMugshotCandidate} from './source-dialogue-mugshot-native.js';
import {mugshotEditorMarkup,mountMugshotEditor} from './dialogue-mugshot.js';
import {dialogueComposerMarkup,mountDialogueComposer,readFieldDialogueMetrics} from './native-dialogue-composer.js';
import {inspectSourceDialogue,queueSourceDialogueEdit,validateDialogueText} from './source-map-dialogue.js';

const readable=label=>label.replace(/^.*?_Text_/,'').replace(/_/g,' ').replace(/([a-z0-9])([A-Z])/g,'$1 $2');
export function sourceDialogueUI(api,{files,settings,content,actions,button,state,status}){
 const profiles=inspectSourceDialogue(files,settings.engine),esc=api.esc;
 if(!profiles.length){content.innerHTML='<p class="callout">No reviewed editable source dialogue blocks found.</p>';actions('');return;}
 let profile=profiles.find(p=>p.path===state.dialoguePath)||profiles[0];
 let row=profile.rows.find(r=>r.label===state.dialogueLabel)||profile.rows[0],composer,loaded='',mugshotEditor,loadedMugshot='';
 const active=()=>settings.sourceDialogueEdits?.find(r=>r.path===profile.path&&r.label===row.label);
 const activeArt=()=>{const b=settings.sourceNativeMugshots?.find(r=>r.path===profile.path&&r.label===row.label);return b?{groupId:b.groupId,frame:b.frame,side:b.side}:undefined};
 const assertLeave=()=>{if(composer&&(composer.read()!==loaded||mugshotEditor&&JSON.stringify(mugshotEditor.read())!==loadedMugshot))throw Error('Queue your dialogue or mugshot changes, or discard the unqueued changes before leaving.');};
 state.dialogueCanLeave=assertLeave;
 content.innerHTML=`<p>Edit source text in the reviewed early Kanto map scripts. These changes keep native event instructions, movements and labels intact. The preview is for layout only, not a native ROM test.</p>
 <label>Map<select id="sourceDialogueMap">${profiles.map(p=>`<option value="${esc(p.path)}" ${p.path===profile.path?'selected':''}>${esc(p.name)}</option>`).join('')}</select></label>
 <label>Dialogue<select id="sourceDialogueLabel"></select></label><p id="sourceDialogueIdentity" class="hint-line"></p>
 ${dialogueComposerMarkup}<small>Use the control buttons for line breaks, pages and game text. Queue changes before leaving.</small><div id="sourceNativeMugshot"></div>`;
 const $=sel=>content.querySelector(sel),charmap=new TextDecoder().decode(files.get('charmap.txt'));
 composer=mountDialogueComposer($('#nativeDialogueComposer'),value=>validateDialogueText(value,charmap),readFieldDialogueMetrics(files));
 $('#nativeDialogueComposer').addEventListener('click',()=>mugshotEditor?.draw());
 $('#nativeDialogueComposer').addEventListener('input',()=>mugshotEditor?.draw());
 function rows(){const list=$('#sourceDialogueLabel');list.innerHTML=profile.rows.map(r=>`<option value="${esc(r.label)}" ${r.label===row.label?'selected':''}>${esc(readable(r.label))}</option>`).join('');}
 function show(){state.dialoguePath=profile.path;state.dialogueLabel=row.label;loaded=active()?.text??row.text;composer.set(loaded);$('#sourceDialogueIdentity').textContent=row.label+(active()||activeArt()?' · queued':' · original');rows();
 const host=$('#sourceNativeMugshot'),art=activeArt();mugshotEditor=undefined;loadedMugshot=JSON.stringify(art);
 host.innerHTML='';
 if(isNativeMugshotSite(files,settings.engine,profile.path,row.label)){
 host.innerHTML=mugshotEditorMarkup('native',art).replace('Editable project and generic event preview only. Reviewed native source dialogue calls have their own source tool.','Native source export for this reviewed dialogue call. Test your rebuilt game. Layout preview omits the overworld.');
 mugshotEditor=mountMugshotEditor(host.firstElementChild,api.project(),art,esc,()=> $('[data-dialogue-page]').innerText);
 }
 }
 function changeSelection(fn,revert){try{assertLeave();fn();show();}catch(e){revert();api.error(e);}}
 $('#sourceDialogueMap').onchange=e=>changeSelection(()=>{profile=profiles.find(p=>p.path===e.target.value)||profile;row=profile.rows[0];},()=>{e.target.value=profile.path;});
 $('#sourceDialogueLabel').onchange=e=>changeSelection(()=>{row=profile.rows.find(r=>r.label===e.target.value)||row;},()=>{e.target.value=row.label;});
 actions(button('sourceDialogueQueue','Queue dialogue','class="primary"')+button('sourceDialogueRestore','Restore original')+button('sourceDialogueDiscard','Discard unqueued'));
 const queue=raw=>{const edits=queueSourceDialogueEdit(settings,files,settings.engine,profile.path,row.label,raw);
 let arts=(settings.sourceNativeMugshots||[]).filter(b=>b.path!==profile.path||b.label!==row.label);
 const art=mugshotEditor?.read();if(art)arts.push({path:profile.path,label:row.label,...art});
 if(arts.length){validateNativeMugshotBindings({sourceNativeMugshots:arts});prepareNativeMugshotCandidate(files,settings.engine,api.project(),arts);}
 api.change(()=>{if(edits.length)settings.sourceDialogueEdits=edits;else delete settings.sourceDialogueEdits;if(arts.length)settings.sourceNativeMugshots=arts;else delete settings.sourceNativeMugshots;});api.refresh();show();status('Dialogue queued. Review & build to export.');};
 document.querySelector('#sourceDialogueQueue').onclick=()=>{try{queue(composer.read());}catch(e){api.error(e);}};
 document.querySelector('#sourceDialogueRestore').onclick=()=>{try{const edits=(settings.sourceDialogueEdits||[]).filter(r=>r.path!==profile.path||r.label!==row.label);api.change(()=>{if(edits.length)settings.sourceDialogueEdits=edits;else delete settings.sourceDialogueEdits;const arts=(settings.sourceNativeMugshots||[]).filter(b=>b.path!==profile.path||b.label!==row.label);if(arts.length)settings.sourceNativeMugshots=arts;else delete settings.sourceNativeMugshots;});api.refresh();show();status('Original dialogue and portrait restored.');}catch(e){api.error(e);}};
 document.querySelector('#sourceDialogueDiscard').onclick=()=>show();
 show();
}
