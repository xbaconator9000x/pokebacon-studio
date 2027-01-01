import {inspectProfessorPhone,PROFESSOR_PHONE_FIELDS,applyProfessorPhone} from './source-professor-phone.js';
import {dialogueComposerMarkup,mountDialogueComposer,readFieldDialogueMetrics} from './native-dialogue-composer.js';
import {validateDialogueText} from './source-map-dialogue.js';
export function sourceProfessorPhoneUI(api,{files,settings,content,actions,button,state,status}){
 const esc=api.esc,profile=inspectProfessorPhone(files,settings.engine);
 if(!profile){content.innerHTML='<p class="callout">This attached engine does not match the reviewed Yellow/H&S phone system. No native contacts changed.</p>';actions('');return;}
 let working={...(settings.sourceProfessorPhone?.dialogue||profile.settings.dialogue)},key=state.professorPhoneField||'oakOffer',baseline=JSON.stringify(working);
 if(!Object.hasOwn(working,key))key='oakOffer';
 content.innerHTML='<h3>Professor phone contacts</h3><p>Register Oak for Pokédex ratings. Keep Elm for story-aware news.</p><section><b>Professor Oak</b><p>Registers once after receiving the Pokédex, or on a later visit to Oak. Ratings use the actual Kanto, Johto or National Pokédex.</p><b>Professor Elm</b><p>Keeps his existing number and story calls. Optional news follows the milestones below.</p><p id="phoneState" aria-live="polite"></p></section><label>Dialogue or registration message<select id="phoneField">'+PROFESSOR_PHONE_FIELDS.map(([k,l])=>'<option value="'+esc(k)+'">'+esc(l)+'</option>').join('')+'</select></label><p id="phoneGate" class="hint-line"></p>'+dialogueComposerMarkup+'<p class="hint-line">The phone uses a narrower native text window. Auto-fit wraps lines to its width. Story gates are deliberately fixed to reviewed native flags, so dialogue cannot reveal future milestones.</p>';
 const $=sel=>content.querySelector(sel),m=readFieldDialogueMetrics(files),charmap=new TextDecoder().decode(files.get('charmap.txt'));const composer=mountDialogueComposer($('#nativeDialogueComposer'),v=>validateDialogueText(v,charmap),m?{...m,width:184}:null);$('#nativeDialogueComposer [data-dialogue-insert="3"]').hidden=true;
 function read(){working[key]=composer.read();}
 function show(){state.professorPhoneField=key;$('#phoneField').value=key;$('#phoneGate').textContent=PROFESSOR_PHONE_FIELDS.find(x=>x[0]===key)[2];$('#phoneState').textContent=settings.sourceProfessorPhone?'Changes queued for source export.':profile.installed?'Contacts installed in attached source.':'Oak is not yet installed. Elm remains unchanged.';composer.set(working[key]);}
 state.professorPhoneCanLeave=()=>{read();if(JSON.stringify(working)!==baseline)throw Error('Queue or discard unqueued professor phone dialogue before leaving.');};
 $('#phoneField').onchange=e=>{try{read();key=e.target.value;show();}catch(err){e.target.value=key;api.error(err);}};
 actions(button('phoneQueue',profile.installed?'Queue phone dialogue update':'Queue Oak & Elm contacts','class="primary"')+button('phoneDiscard','Discard unqueued dialogue')+button('phoneRestore',profile.installed?'Restore imported contacts':'Remove queued contacts'));
 document.querySelector('#phoneQueue').onclick=()=>{try{read();const proposed={version:1,dialogue:{...working}};applyProfessorPhone(files,files,settings.engine,{sourceProfessorPhone:proposed});api.change(()=>{settings.sourceProfessorPhone=proposed;});baseline=JSON.stringify(working);api.refresh();show();status('Professor phone settings queued. Review & build to export a source ZIP.');}catch(err){api.error(err);}};
 document.querySelector('#phoneDiscard').onclick=()=>{working={...(settings.sourceProfessorPhone?.dialogue||profile.settings.dialogue)};baseline=JSON.stringify(working);show();};
 document.querySelector('#phoneRestore').onclick=()=>{try{api.change(()=>{delete settings.sourceProfessorPhone;});working={...profile.settings.dialogue};baseline=JSON.stringify(working);api.refresh();show();status('Queued phone edits removed; original imported source retained.');}catch(err){api.error(err);}};
 show();
}
