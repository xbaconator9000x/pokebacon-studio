import {authoredNpcCapability,authoredNpcEvents,validateAuthoredNpcBindings,AUTHORED_NPC_MAPS,AUTHORED_NPC_GRAPHICS} from './source-authored-dialogue-npc.js';
import {nativeMugshotCapability,isNativeMugshotSite,validateNativeMugshotBindings,prepareNativeMugshotCandidate} from './source-dialogue-mugshot-native.js';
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
 ${dialogueComposerMarkup}<small>Use the control buttons for line breaks, pages and game text. Queue changes before leaving.</small><div id="sourceNativeMugshot"></div><div id="sourceAuthoredDialogueNpc"></div>`;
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
 if(arts.length){validateNativeMugshotBindings({sourceNativeMugshots:arts});prepareNativeMugshotCandidate(files,settings.engine,api.project(),arts,files,settings.sourceNativeDialogueNpcs||[]);}
 api.change(()=>{if(edits.length)settings.sourceDialogueEdits=edits;else delete settings.sourceDialogueEdits;if(arts.length)settings.sourceNativeMugshots=arts;else delete settings.sourceNativeMugshots;});api.refresh();show();status('Dialogue queued. Review & build to export.');};
 document.querySelector('#sourceDialogueQueue').onclick=()=>{try{queue(composer.read());}catch(e){api.error(e);}};
 document.querySelector('#sourceDialogueRestore').onclick=()=>{try{const edits=(settings.sourceDialogueEdits||[]).filter(r=>r.path!==profile.path||r.label!==row.label);api.change(()=>{if(edits.length)settings.sourceDialogueEdits=edits;else delete settings.sourceDialogueEdits;const arts=(settings.sourceNativeMugshots||[]).filter(b=>b.path!==profile.path||b.label!==row.label);if(arts.length)settings.sourceNativeMugshots=arts;else delete settings.sourceNativeMugshots;});api.refresh();show();status('Original dialogue and portrait restored.');}catch(e){api.error(e);}};
 document.querySelector('#sourceDialogueDiscard').onclick=()=>show();
 show();
 authoredPanel();
 function authoredPanel(){
  const host=$('#sourceAuthoredDialogueNpc');if(!host||!nativeMugshotCapability(files,settings.engine)||!authoredNpcCapability(files,settings.engine))return;
  const events=authoredNpcEvents(api.project()),queued=settings.sourceNativeDialogueNpcs||[];
  host.innerHTML='<details id="authoredDialogueNpcPanel" '+(queued.length?'open':'')+'><summary>Add authored dialogue NPC</summary><p>Make an Interact event with Show dialogue actions in Events first. Choose a free native map cell for a new NPC. Existing story characters are not replaced.</p>'+
   (events.length?'<label>Authored event<select id="authoredNpcEvent">'+events.map((e,i)=>'<option value="'+i+'">'+esc(e.title+' · '+e.mapName)+'</option>').join('')+'</select></label><p class="hint-line" id="authoredNpcSummary"></p><label>Native map<select id="authoredNpcMap">'+AUTHORED_NPC_MAPS.map(n=>'<option value="'+esc(n)+'">'+esc(n.replaceAll('_',' '))+'</option>').join('')+'</select></label><div class="row"><label>X<input type="number" id="authoredNpcX" min="0" max="511" value="0"></label><label>Y<input type="number" id="authoredNpcY" min="0" max="511" value="0"></label></div><label>NPC appearance<select id="authoredNpcGraphics">'+AUTHORED_NPC_GRAPHICS.map(([n,label])=>'<option value="'+esc(n)+'">'+esc(label)+'</option>').join('')+'</select></label><button id="authoredNpcQueue" type="button">Queue new dialogue NPC</button>':'<p class="callout">No eligible authored talk events. Add 1–8 Show dialogue actions, at least one with a painted mugshot, and save the repeatable Interact event.</p>')+
   '<div id="authoredNpcQueued">'+queued.map((q,i)=>'<p>'+esc((events.find(e=>e.eventId===q.eventId&&e.mapId===q.mapId)?.title||'Missing authored event')+' · '+q.map+' ('+q.x+', '+q.y+')')+' <button type="button" data-remove-authored-npc="'+i+'">Remove</button></p>').join('')+'</div></details>';
  const get=id=>host.querySelector('#'+id),summary=()=>{const e=events[Number(get('authoredNpcEvent').value)];if(e)get('authoredNpcSummary').textContent=e.steps.length+' dialogue actions · '+e.steps.filter(s=>s.mugshot).length+' portraits';};
  if(events.length){summary();get('authoredNpcEvent').onchange=summary;get('authoredNpcQueue').onclick=()=>{try{
   assertLeave();const e=events[Number(get('authoredNpcEvent').value)];if(!e)throw Error('Choose the authored event.');
   const row={map:get('authoredNpcMap').value,x:get('authoredNpcX').valueAsNumber,y:get('authoredNpcY').valueAsNumber,graphics:get('authoredNpcGraphics').value,mapId:e.mapId,eventId:e.eventId},next=[...queued.filter(q=>q.mapId!==row.mapId||q.eventId!==row.eventId),row];
   validateAuthoredNpcBindings({sourceNativeDialogueNpcs:next});prepareNativeMugshotCandidate(files,settings.engine,api.project(),settings.sourceNativeMugshots||[],files,next);
   api.change(()=>settings.sourceNativeDialogueNpcs=next);api.refresh();authoredPanel();status('New source dialogue NPC queued. Review & build to export.');
  }catch(e){api.error(e);}};}
  host.querySelectorAll('[data-remove-authored-npc]').forEach(b=>b.onclick=()=>{try{assertLeave();const next=queued.filter((q,i)=>i!==Number(b.dataset.removeAuthoredNpc));api.change(()=>{if(next.length)settings.sourceNativeDialogueNpcs=next;else delete settings.sourceNativeDialogueNpcs;});api.refresh();authoredPanel();status('Native dialogue NPC removed from the queue.');}catch(e){api.error(e);}});
 }
}
