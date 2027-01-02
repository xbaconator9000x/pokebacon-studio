// One source-native dialogue composer shared by every trainer dialogue field.
import {dialogueComposerMarkup,mountDialogueComposer,readFieldDialogueMetrics,fitEditableFieldDialogue,assertFieldDialogueLayout} from './native-dialogue-composer.js';
import {validateDialogueText} from './source-map-dialogue.js';
const inputText=s=>String(s??'').replace(/\r\n?|\n/g,'\\n');
export function fitNativeTrainerDialogue(raw,metrics,charmap,max=200){
 const src=inputText(raw);
 if(!src.trim())return '';
 // The native trainer exporter refits within each explicit page; preview and
 // stored text use that same operation, including scroll-line continuation.
 const fitted=fitEditableFieldDialogue(src,metrics);
 if(fitted.length>max)throw Error('Fitted dialogue exceeds this field’s '+max+' character limit. Shorten the message.');
 validateDialogueText(fitted,charmap);assertFieldDialogueLayout(fitted,metrics);
 return fitted;
}
export function mountNativeTrainerDialogueFields(api,{content,files,fields}){
 const doc=content.ownerDocument,metrics=readFieldDialogueMetrics(files),charmap=new TextDecoder().decode(files.get('charmap.txt'));
 let active=null;const notes=[],fitters=[];const close=()=>{if(active){active.wrapper.remove();active=null;}};
 const assertClosed=()=>{if(active)throw Error('Apply or cancel the open dialogue editor before continuing.');};
 for(const id of fields){
  const field=content.querySelector('#'+id),label=field?.closest('label');if(!label)continue;
  const controls=doc.createElement('div');controls.className='studio-actions';controls.classList.add('native-trainer-dialogue-controls');
  const edit=doc.createElement('button');edit.type='button';edit.textContent='Edit dialogue & preview';edit.dataset.nativeTrainerComposer=id;
  const fit=doc.createElement('button');fit.type='button';fit.textContent='Fit now';fit.dataset.nativeTrainerFit=id;
  const note=doc.createElement('p');note.className='hint-line';note.setAttribute('role','status');note.hidden=true;notes.push(note);
  controls.append(edit,fit);label.after(controls);controls.after(note);
  const sync=()=>{edit.disabled=fit.disabled=field.disabled||!metrics;};sync();
  if(typeof MutationObserver!=='undefined')new MutationObserver(sync).observe(field,{attributes:true,attributeFilter:['disabled']});
  const limit=field.maxLength>0?field.maxLength:200;
  const fitted=s=>fitNativeTrainerDialogue(s,metrics,charmap,limit);
  fitters.push({field,fitted,apply});
  field.addEventListener('input',e=>{if(field.disabled||!metrics||e.isComposing)return;try{const text=fitted(field.value);note.hidden=false;note.textContent=text?'Automatically fits to '+metrics.width+' native pixels. Enter starts a new line.':'';}catch(err){note.hidden=false;note.textContent=err.message;}});
  field.addEventListener('keydown',e=>{if(e.key==='Enter')e.stopPropagation();});
  function apply(value){if(field.disabled)throw Error('This trainer dialogue is not available for the selected battle format.');field.value=value;field.dispatchEvent(new Event('input',{bubbles:true}));note.hidden=false;note.textContent='Fitted to '+metrics.width+' native pixels. Page breaks retained.';}
  fit.onclick=()=>{try{assertClosed();apply(fitted(field.value));}catch(e){api.error(e);}};
  edit.onclick=()=>{let created=false;try{
   if(active){if(active.id===id){active.wrapper.scrollIntoView({block:'nearest'});return;}assertClosed();}
   const wrapper=doc.createElement('div');wrapper.className='studio-record';wrapper.style.display='block';wrapper.dataset.nativeTrainerDialogue=id;
   wrapper.innerHTML='<p><b>Dialogue preview</b></p><p class="hint-line">Type normally. Dialogue automatically fits the native game font as you type. Enter starts a new line; New page starts a new message box.</p>'+dialogueComposerMarkup+'<div class="studio-actions"><button type="button" data-native-trainer-apply>Apply dialogue</button><button type="button" data-native-trainer-cancel>Cancel</button></div>';
   note.after(wrapper);active={id,wrapper};created=true;
   const composer=mountDialogueComposer(wrapper.querySelector('#nativeDialogueComposer'),v=>{if(v.trim())validateDialogueText(v,charmap);},metrics);
   composer.set(inputText(field.value),{autoFitInitial:true});
   wrapper.querySelector('[data-native-trainer-apply]').onclick=()=>{try{apply(fitted(composer.read()));close();}catch(e){api.error(e);}};
   wrapper.querySelector('[data-native-trainer-cancel]').onclick=close;
   wrapper.scrollIntoView({block:'nearest'});
  }catch(e){if(created)close();api.error(e);}};
 }
 return {assertClosed,close,fitAll:()=>{assertClosed();if(!metrics)return;const next=fitters.filter(x=>!x.field.disabled).map(x=>({...x,text:x.fitted(x.field.value)}));for(const x of next)if(x.text!==x.field.value)x.apply(x.text);},clearNotes:()=>{for(const note of notes){note.hidden=true;note.textContent='';}}};
}
