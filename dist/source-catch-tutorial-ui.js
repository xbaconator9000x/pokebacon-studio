import {sourceCatchTutorialProfile,tutorialSpriteGroups,validateSourceCatchTutorial,tutorialSpriteSheet,studioCatchCutscene,validateStudioCatchChoreography,reviewedGrassTransition} from './source-catch-tutorial.js';
import {applySourceMapEdits} from './decomp-project.js';
export function sourceCatchTutorialUI(api,{files,settings,content,actions,button,status}){
 const esc=api.esc;
 if(!sourceCatchTutorialProfile(files,settings.engine)){content.innerHTML='<p class="callout">No reviewed native Oak capture demonstration for this source profile. Existing tutorial scenes are unchanged.</p>';actions('');return;}
 const groups=tutorialSpriteGroups(api.project()),prior=settings.sourceCatchTutorial,selected=groups.find(g=>g.id===prior?.groupId)||groups[0],defaults=prior?.frameOrder||[1,2,3,0],cutscene=studioCatchCutscene(prior?.cutscene);
 content.innerHTML='<p>Build a scripted catching demonstration in the early Pallet Town scene without changing the native Wally tutorial. Oak uses level 13 Bulbasaur and Sleep Powder, then catches level 5 Pikachu with a Poké Ball. A temporary battle party and the native temporary bag are used; the capture is not added to the player’s party.</p>'+
 '<p class="callout">Source-only candidate. First paint the two northern grass tiles and move the two original path-edge tiles one row south, then adjust both coordinate triggers and the six relevant actor movements. Review & build checks those edits. The reviewed scene backs the player away, stops Oak alongside Red for the warning, interrupts it with the grass rustle and Oak exclamation, reveals Pikachu with a jump and pause, then moves Oak between Red and Pikachu before Pikachu charges him. After the battle, staged movement leads both actors to the lab. A rebuilt game must be tested before distributing it. This recipe changes the capture scene only; the lab sequence is managed separately.</p>'+
 '<h3>Cutscene sequence</h3><ol><li><code>message / waitmessage / delay</code>: Oak calls out; <code>walk_down ×3 / face_up</code> retreats player.</li><li><code>addobject / applymovement</code>: Oak stops beside Red; both face each other. <code>message / waitmessage / delay / closemessage</code>: warning, immediately interrupted by the rustle.</li><li><code>setobjectxyperm / addobject / dofieldeffect FLDEFF_JUMP_TALL_GRASS</code>: hidden Pikachu and grass rustle. Both face north; Oak reacts with <code>emote_exclamation_mark / waitmovement / waitfieldeffect</code>.</li><li><code>set_visible / jump_down / delay_16</code>: Pikachu jumps out and waits visibly. <code>walk_up / walk_left or walk_right / face_up</code>: Oak shields the player, then stand-back dialogue.</li><li><code>walk_fast_down / face_left or face_right</code>: Pikachu runs towards Oak; <code>playmoncry / waitmoncry / special / waitstate</code>: native battle.</li><li>Remaining original dialogue after catch. <code>applymovement / waitmovement</code>: Oak leads both along the original y14 path; <code>opendoor / waitdooranim / walk_up / set_invisible / warp</code>: enter lab after caught outcome.</li></ol>'+
 '<details open><summary>Timing and stand-back dialogue</summary>'+[['warningHold','Warning delay'],['arrivalBeat','Warning hold before rustle'],['rustleBeat','Rustle reaction delay'],['standFrames','Pikachu delay_16'],['postCatchBeat','After catch dialogue delay']].map(([id,label])=>'<label>'+label+' (frames)<input data-cutscene-time="'+id+'" type="number" min="'+(id==='standFrames'?16:0)+'" max="'+(id==='standFrames'?96:180)+'" step="'+(id==='standFrames'?16:1)+'" value="'+cutscene[id]+'"></label>').join('')+
 '<label>Stand-back dialogue (up to 2 lines)<textarea id="sourceCatchStandBack" rows="2" maxlength="57">'+esc(cutscene.standBack)+'</textarea></label><p class="hint-line">The wild-Pokémon warning page is shown before the rustle; the remaining dialogue pages (including the close-call remark) are shown after capture. These source lines are editable in Source dialogue before queueing the recipe. The movement paths and battle are reviewed safety-checked actions, not arbitrary native scripts.</p></details>'+
 '<details open><summary>Step-by-step position preview</summary><label>Grass trigger<select id="sourceCatchPreviewSide"><option value="Left">Left (12, 0)</option><option value="Right">Right (13, 0)</option></select></label><canvas id="sourceCatchPreviewGrid" width="240" height="200" style="max-width:100%;image-rendering:pixelated"></canvas><p id="sourceCatchPreviewStatus" role="status"></p><label>Movement step<input type="range" min="0" max="0" value="0" id="sourceCatchPreviewStep"></label><div class="studio-actions"><button id="sourceCatchPrevStep" type="button">Previous step</button><button id="sourceCatchNextStep" type="button">Next step</button></div></details>'+
 '<h3>Trainer back sprite</h3><p>Import the approved trainer’s four 64 × 64 frames into a Sprite Workshop group, as the Back view with one 16-colour palette. Select which image plays each part of the animation.</p>'+
 (groups.length?'<label>Trainer sprite group<select id="sourceCatchGroup">'+groups.map(g=>'<option value="'+esc(g.id)+'" '+(g.id===selected?.id?'selected':'')+'>'+esc(g.name)+'</option>').join('')+'</select></label><div id="sourceCatchFrameOrder"></div>':'<p>No completed four-frame trainer back sprite group available.</p>')+
 '<p id="sourceCatchStatus" class="hint-line">'+(prior?'Catching demonstration queued.':'Original scene retained.')+'</p>';
 const $=sel=>content.querySelector(sel);
 const readCutscene=()=>studioCatchCutscene({...Object.fromEntries([...content.querySelectorAll('[data-cutscene-time]')].map(el=>[el.dataset.cutsceneTime,Number(el.value)])),standBack:$('#sourceCatchStandBack').value});
 let trace=[],cells=null;
 const draw=()=>{
  const slider=$('#sourceCatchPreviewStep'),canvas=$('#sourceCatchPreviewGrid'),ctx=canvas.getContext('2d'),point=trace[Number(slider.value)];
  ctx.clearRect(0,0,240,200);canvas.hidden=!point;if(!point)return;
  for(let y=0;y<20;y++)for(let x=0;x<24;x++){const word=cells.getUint16((y*24+x)*2,true);ctx.fillStyle=word&0xC00?'#6d4444':'#294936';if((word&1023)===13)ctx.fillStyle='#44844a';ctx.fillRect(x*10,y*10,9,9);}
  const dot=(p,c,label)=>{if(!p)return;ctx.fillStyle=c;ctx.beginPath();ctx.arc(p[0]*10+5,p[1]*10+5,4.5,0,Math.PI*2);ctx.fill();ctx.font='bold 7px sans-serif';ctx.textAlign='center';ctx.fillStyle='#111';ctx.fillText(label,p[0]*10+5,p[1]*10+7.5);};
  dot(point.player,'#8bdeff','P');dot(point.oak,'#ffe3b0','O');dot(point.pikachu,'#f4f250','K');
  $('#sourceCatchPreviewStatus').textContent='Step '+(Number(slider.value)+1)+' of '+trace.length+' · '+point.phase+(point.actions.length?' · '+point.actions.join(', '):'')+' · P '+point.player.join(',')+' · O '+point.oak.join(',')+(point.pikachu?' · K '+point.pikachu.join(','):'');
 };
 const refreshPreview=()=>{try{
  const c=readCutscene(),projected=applySourceMapEdits(files,settings).files,b=projected.get('data/layouts/PalletTown_Frlg/map.bin'),map=JSON.parse(new TextDecoder().decode(projected.get('data/maps/PalletTown_Frlg/map.json')));
  cells=new DataView(b.buffer,b.byteOffset,b.byteLength);
  if(!reviewedGrassTransition(cells))throw Error('Queue both northern grass cells and both moved path-edge cells first.');
  trace=validateStudioCatchChoreography(cells,map,$('#sourceCatchPreviewSide').value,c);
  const slider=$('#sourceCatchPreviewStep');slider.max=trace.length-1;slider.value=0;draw();
 }catch(e){trace=[];$('#sourceCatchPreviewGrid').hidden=true;$('#sourceCatchPreviewStatus').textContent=e.message;}};
 $('#sourceCatchPreviewSide').onchange=refreshPreview;$('#sourceCatchPreviewStep').oninput=draw;
 $('#sourceCatchPrevStep').onclick=()=>{const s=$('#sourceCatchPreviewStep');s.value=Math.max(0,+s.value-1);draw();};$('#sourceCatchNextStep').onclick=()=>{const s=$('#sourceCatchPreviewStep');s.value=Math.min(+s.max,+s.value+1);draw();};
 for(const el of content.querySelectorAll('[data-cutscene-time],#sourceCatchStandBack'))el.onchange=refreshPreview;
 refreshPreview();
 const labels=['Windup','Swing','Release','Idle'];
 if(groups.length){$('#sourceCatchFrameOrder').innerHTML=labels.map((label,i)=>'<label>'+label+'<select data-catch-frame="'+i+'">'+[0,1,2,3].map(n=>'<option value="'+n+'" '+(n===defaults[i]?'selected':'')+'>Frame '+(n+1)+'</option>').join('')+'</select></label>').join('');}
 actions((groups.length?button('sourceCatchQueue','Queue catching demonstration','class="primary"'):'')+button('sourceCatchSprites','Open Sprite Workshop')+(prior?button('sourceCatchRemove','Restore original scene'):''));
 const open=document.querySelector('#sourceCatchSprites');open.onclick=()=>api.sprites().open();
 const remove=document.querySelector('#sourceCatchRemove');if(remove)remove.onclick=()=>{api.change(()=>delete settings.sourceCatchTutorial);api.refresh();sourceCatchTutorialUI(api,{files,settings,content,actions,button,status});status('Original capture scene restored.');};
 const queue=document.querySelector('#sourceCatchQueue');if(queue)queue.onclick=()=>{try{
  const selection={version:1,groupId:$('#sourceCatchGroup').value,frameOrder:[...content.querySelectorAll('[data-catch-frame]')].map(el=>Number(el.value)),cutscene:readCutscene()};
  validateSourceCatchTutorial({sourceCatchTutorial:selection});tutorialSpriteSheet(api.project(),selection);
  api.change(()=>settings.sourceCatchTutorial=selection);api.refresh();sourceCatchTutorialUI(api,{files,settings,content,actions,button,status});status('Catching demonstration queued. Review & build checks its required map edits.');
 }catch(e){api.error(e);}};
}
