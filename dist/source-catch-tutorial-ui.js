import {sourceCatchTutorialProfile,tutorialSpriteGroups,validateSourceCatchTutorial,tutorialSpriteSheet} from './source-catch-tutorial.js';
export function sourceCatchTutorialUI(api,{files,settings,content,actions,button,status}){
 const esc=api.esc;
 if(!sourceCatchTutorialProfile(files,settings.engine)){content.innerHTML='<p class="callout">No reviewed native Oak capture demonstration for this source profile. Existing tutorial scenes are unchanged.</p>';actions('');return;}
 const groups=tutorialSpriteGroups(api.project()),prior=settings.sourceCatchTutorial,selected=groups.find(g=>g.id===prior?.groupId)||groups[0],defaults=prior?.frameOrder||[1,2,3,0];
 content.innerHTML='<p>Build a scripted catching demonstration in the early Pallet Town scene without changing the native Wally tutorial. Oak uses Bulbasaur and one Stun Spore, then catches Pikachu with a Poké Ball. A temporary battle party and the native temporary bag are used; the capture is not added to the player’s party.</p>'+
 '<p class="callout">Source-only candidate. First adjust the two northern grass tiles, both coordinate triggers and the six relevant actor movements. Review & build checks those edits. A rebuilt game must be tested before distributing it. This does not change the lab starter sequence.</p>'+
 '<h3>Trainer back sprite</h3><p>Import the approved trainer’s four 64 × 64 frames into a Sprite Workshop group, as the Back view with one 16-colour palette. Select which image plays each part of the animation.</p>'+
 (groups.length?'<label>Trainer sprite group<select id="sourceCatchGroup">'+groups.map(g=>'<option value="'+esc(g.id)+'" '+(g.id===selected?.id?'selected':'')+'>'+esc(g.name)+'</option>').join('')+'</select></label><div id="sourceCatchFrameOrder"></div>':'<p>No completed four-frame trainer back sprite group available.</p>')+
 '<p id="sourceCatchStatus" class="hint-line">'+(prior?'Catching demonstration queued.':'Original scene retained.')+'</p>';
 const $=sel=>content.querySelector(sel);
 const labels=['Windup','Swing','Release','Idle'];
 if(groups.length){$('#sourceCatchFrameOrder').innerHTML=labels.map((label,i)=>'<label>'+label+'<select data-catch-frame="'+i+'">'+[0,1,2,3].map(n=>'<option value="'+n+'" '+(n===defaults[i]?'selected':'')+'>Frame '+(n+1)+'</option>').join('')+'</select></label>').join('');}
 actions((groups.length?button('sourceCatchQueue','Queue catching demonstration','class="primary"'):'')+button('sourceCatchSprites','Open Sprite Workshop')+(prior?button('sourceCatchRemove','Restore original scene'):''));
 const open=document.querySelector('#sourceCatchSprites');open.onclick=()=>api.sprites().open();
 const remove=document.querySelector('#sourceCatchRemove');if(remove)remove.onclick=()=>{api.change(()=>delete settings.sourceCatchTutorial);api.refresh();sourceCatchTutorialUI(api,{files,settings,content,actions,button,status});status('Original capture scene restored.');};
 const queue=document.querySelector('#sourceCatchQueue');if(queue)queue.onclick=()=>{try{
  const selection={version:1,groupId:$('#sourceCatchGroup').value,frameOrder:[...content.querySelectorAll('[data-catch-frame]')].map(el=>Number(el.value))};
  validateSourceCatchTutorial({sourceCatchTutorial:selection});tutorialSpriteSheet(api.project(),selection);
  api.change(()=>settings.sourceCatchTutorial=selection);api.refresh();sourceCatchTutorialUI(api,{files,settings,content,actions,button,status});status('Catching demonstration queued. Review & build checks its required map edits.');
 }catch(e){api.error(e);}};
}
