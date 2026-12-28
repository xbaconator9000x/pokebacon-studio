import {CRY_DEFAULTS,encodeCryRecipe,decodeCryRecipe,renderCry} from './cry-workshop-dsp.js';
import {writeWAV} from './pcm-sample.js';

const groups=[
 ['Pitch & motion',[['speed','Speed (%)',50,200,1],['pitch','Pitch (semitones)',-12,12,.25],['bend','Pitch bend (semitones)',-12,12,.25],['vibratoRate','Vibrato speed (Hz)',1,20,.5],['vibratoDepth','Vibrato depth (semitones)',0,6,.25]]],
 ['Tone & envelope',[['gain','Gain (%)',0,200,1],['attack','Attack (ms)',0,500,5],['release','Release (ms)',0,500,5],['lowpass','Low-pass (%)',5,100,1],['highpass','High-pass (%)',0,95,1],['drive','Distortion (%)',0,100,1],['crush','Bit depth',2,8,1]]],
 ['Echo',[['echoDelay','Delay (ms)',20,400,5],['echoMix','Echo mix (%)',0,70,1],['echoFeedback','Echo feedback (%)',0,70,1]]]
];
const slider=f=>{const [key,label,min,max,step]=f;return '<label class="cry-fx-slider" for="cryFx-'+key+'"><span>'+label+' <output id="cryFxValue-'+key+'"></output></span><input type="range" id="cryFx-'+key+'" data-cry-fx="'+key+'" min="'+min+'" max="'+max+'" step="'+step+'"></label>';};
const fmt=(r)=>r.toFixed(2).replace(/\.?0+$/,'');
export function mountCryEffects(host,{sample,onApply,save,onClose,name='Cry'}){
 if(!host?.isConnected)throw Error('The cry effects panel is unavailable.');
 // Snapshot the current sample. Parameter adjustments always render from this
 // immutable source; only the explicit Apply action commits a new sample.
 const source={rate:sample.rate,pcm:sample.pcm.slice()};
 let recipe={...CRY_DEFAULTS},rendered,context,voice,live=false,frame=0,disposed=false,generation=0,lastTime=0;
 const history=[];let gestureStart=null;
 host.innerHTML=`<section class="cry-fx-panel" aria-label="Deep cry workshop">
 <style>
 .cry-fx-panel{display:grid;gap:.65rem;min-width:0;border:1px solid var(--line,#6a6d83);padding:.75rem;border-radius:.65rem}
 .cry-fx-panel h3,.cry-fx-panel p{margin:0}.cry-fx-buttons{display:flex;flex-wrap:wrap;gap:.4rem}.cry-fx-buttons button{min-height:44px;flex:1 1 7rem;white-space:normal}
 .cry-fx-fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,13rem),1fr));gap:.5rem}
 .cry-fx-slider{min-width:0;display:grid;gap:.15rem}.cry-fx-slider span{display:flex;justify-content:space-between;gap:1rem}
 .cry-fx-slider input{width:100%;min-width:0;min-height:30px}.cry-fx-slider output{font-variant-numeric:tabular-nums;font-weight:700}
 .cry-fx-pad{position:relative;width:100%;height:140px;min-width:0;background:linear-gradient(180deg,#334e74,#182c41);color:white;touch-action:none;overflow:hidden;border-radius:.5rem;border:1px solid #a1b5d2}
 .cry-fx-pad:before{content:'';position:absolute;inset:0;background:linear-gradient(90deg,transparent 49.8%,#dae9ff38 50%,transparent 50.2%),linear-gradient(0deg,transparent 49.8%,#dae9ff38 50%,transparent 50.2%);pointer-events:none}
 .cry-fx-pad span{position:absolute;left:8px;bottom:6px;font-size:.8rem;pointer-events:none}.cry-fx-pad i{position:absolute;background:#baf7d0;border:2px solid #102f23;border-radius:50%;box-sizing:border-box;width:18px;height:18px;transform:translate(-50%,-50%);pointer-events:none}
 .cry-fx-panel #cryFxWave{display:block;width:100%;height:80px;background:#1c1930;border-radius:.3rem}
 .cry-fx-panel .cry-fx-toggle{display:flex;align-items:center;gap:.5rem;min-height:44px;margin:0;line-height:1.25}.cry-fx-toggle input[type=checkbox]{width:18px;height:18px;min-height:18px;flex:none;margin:0}
 .cry-fx-panel details{border:1px solid var(--line,#6a6d83);border-radius:.4rem;padding:.55rem}.cry-fx-panel summary{cursor:pointer;min-height:32px;font-weight:bold}
 </style>
 <h3>Cry effects</h3><p class="hint-line">Edit the current cry without changing it until you apply. Classic mode links pitch and speed; raising either shortens the cry. Independent tempo uses short overlapping audio grains to keep duration tied to speed alone (may sound grainy on short or abrupt cries). Live preview loops the effect locally.</p>
 <canvas id="cryFxWave" width="640" height="100" aria-label="Processed cry waveform"></canvas><p id="cryFxStatus" aria-live="polite"></p><p id="cryFxError" role="alert"></p>
 <div class="cry-fx-buttons"><button type="button" id="cryFxPreview">Preview once</button><button type="button" id="cryFxLive" aria-pressed="false">Live loop: off</button><button type="button" id="cryFxStop">Stop</button></div>
 <label class="cry-fx-toggle"><input type="checkbox" id="cryFxIndependent"><span>Independent tempo (preserve duration when changing pitch)</span></label><p><strong>Vibrato pad</strong> · drag to change speed and depth</p>
 <div id="cryFxPad" class="cry-fx-pad" role="img" aria-label="Vibrato control pad. Horizontal changes vibrato speed, vertical changes depth. Keyboard alternatives are the sliders below."><span>Slow ← rate → fast · deeper ↑</span><i></i></div>
 ${groups.map(([name,fields],i)=>'<details '+(!i?'open':'')+'><summary>'+name+'</summary><div class="cry-fx-fields">'+fields.map(slider).join('')+'</div></details>').join('')}
 <div class="cry-fx-buttons"><label class="cry-fx-toggle"><input type="checkbox" id="cryFxReverse"><span>Reverse</span></label><label class="cry-fx-toggle"><input type="checkbox" id="cryFxNormalize"><span>Normalize</span></label></div>
 <div class="cry-fx-buttons"><button type="button" id="cryFxUndo">Undo effect change</button><button type="button" id="cryFxReset">Reset effects</button><button type="button" id="cryFxExport">Export WAV</button><button type="button" id="cryFxPreset">Save preset</button><button type="button" id="cryFxImport">Load preset</button></div><input id="cryFxFile" type="file" accept=".json,application/json" hidden>
 <div class="cry-fx-buttons"><button type="button" id="cryFxApply">Apply effects to current cry</button><button type="button" id="cryFxClose">Cancel</button></div>
 <p class="hint-line">Native output: mono signed 8-bit PCM, 4–32 kHz, at most 3 seconds and 65,536 bytes. Invalid or oversized output cannot be applied. WAV exports are standard 16-bit PCM copies of the native sample.</p></section>`;
 const $=s=>host.querySelector(s),wave=$('#cryFxWave'),pad=$('#cryFxPad'),error=$('#cryFxError');
 function remember(previous){if(JSON.stringify(previous)===JSON.stringify(recipe))return;history.push(previous);if(history.length>40)history.shift();}
 function stopVoice(){if(!voice)return;try{const now=context.currentTime;voice.gain.gain.cancelScheduledValues(now);voice.gain.gain.setTargetAtTime(0,now,.006);voice.source.stop(now+.025);}catch{}voice=null;}
 function stop(){generation++;live=false;stopVoice();const button=$('#cryFxLive');if(button){button.textContent='Live loop: off';button.setAttribute('aria-pressed','false');}}
 function monitor(){if(!disposed&&!host.isConnected)dispose();}
 // Observe modal removal so a live loop cannot continue after leaving the editor.
 const watcher=new MutationObserver(monitor);watcher.observe(host.ownerDocument.body,{childList:true,subtree:true});
 async function preview(loop=false){
  if(!rendered||disposed)return;
  const id=++generation;
  try{
   context??=new(globalThis.AudioContext||globalThis.webkitAudioContext)();await context.resume();
   if(disposed||id!==generation||!host.isConnected||!rendered)return;
   const s=rendered,b=context.createBuffer(1,s.pcm.length,s.rate),data=b.getChannelData(0);for(let i=0;i<s.pcm.length;i++)data[i]=(s.pcm[i]<<24>>24)/128;
   stopVoice();const node=context.createBufferSource(),gain=context.createGain(),now=context.currentTime;
   node.buffer=b;node.loop=loop;gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime(.65,now+.01);node.connect(gain);gain.connect(context.destination);node.start();
   voice={source:node,gain};node.onended=()=>{node.disconnect();gain.disconnect();if(voice?.source===node)voice=null;};
  }catch(e){if(!disposed)error.textContent=e.message||'Audio preview unavailable.';}
 }
 function controls(){
  for(const [,fields] of groups)for(const [k] of fields){$('#cryFx-'+k).value=recipe[k];$('#cryFxValue-'+k).textContent=fmt(recipe[k]);}
  $('#cryFxIndependent').checked=recipe.independentTempo;$('#cryFxReverse').checked=recipe.reverse;$('#cryFxNormalize').checked=recipe.normalize;
  const dot=pad.querySelector('i');const bounded=v=>'clamp(9px, '+v+'%, calc(100% - 9px))';dot.style.left=bounded((recipe.vibratoRate-1)/19*100);dot.style.top=bounded((1-recipe.vibratoDepth/6)*100);
  $('#cryFxUndo').disabled=!history.length;
 }
 function draw(){
  const c=wave.getContext('2d');c.fillStyle='#1c1930';c.fillRect(0,0,640,100);c.strokeStyle='#acb2d5';c.beginPath();c.moveTo(0,50);c.lineTo(640,50);c.stroke();
  if(!rendered)return;c.strokeStyle='#85e2b3';c.beginPath();
  for(let x=0;x<640;x++){const start=Math.floor(x*rendered.pcm.length/640),end=Math.min(rendered.pcm.length,Math.max(start+1,Math.ceil((x+1)*rendered.pcm.length/640)));let lo=0,hi=0;for(let i=start;i<end;i++){const v=rendered.pcm[i]<<24>>24;lo=Math.min(lo,v);hi=Math.max(hi,v);}c.moveTo(x,50-hi/128*46);c.lineTo(x,50-lo/128*46);}c.stroke();
 }
 function render(){
  if(disposed)return;frame=0;lastTime=Date.now();controls();
  try{rendered=renderCry(source,recipe);error.textContent='';$('#cryFxStatus').textContent=rendered.seconds.toFixed(3)+' s · '+rendered.rate+' Hz · '+rendered.pcm.length.toLocaleString()+' bytes'+(rendered.clipped?' · '+rendered.clipped+' clipped samples':'');}
  catch(e){rendered=null;error.textContent=e.message;$('#cryFxStatus').textContent='No valid output';generation++;stopVoice();}
  draw();for(const id of ['cryFxApply','cryFxExport','cryFxPreview','cryFxLive'])$('#'+id).disabled=!rendered;
  if(live&&rendered)preview(true);
 }
 function schedule(){controls();if(frame)return;frame=setTimeout(render,Math.max(0,70-(Date.now()-lastTime)));}
 function startGesture(){gestureStart={...recipe};}
 function endGesture(){if(gestureStart){remember(gestureStart);gestureStart=null;controls();}}
 function change(next){const old={...recipe};Object.assign(recipe,next);remember(old);render();}
 function flush(){if(frame){clearTimeout(frame);frame=0;render();}return rendered;}
 for(const element of host.querySelectorAll('[data-cry-fx]')){
  element.onpointerdown=startGesture;element.onpointerup=endGesture;element.onpointercancel=endGesture;
  element.onkeydown=()=>{if(!gestureStart)startGesture();};element.onkeyup=endGesture;element.onblur=endGesture;
  element.oninput=()=>{const old={...recipe};recipe[element.dataset.cryFx]=+element.value;if(!gestureStart)remember(old);schedule();};
 }
 const padChange=e=>{const r=pad.getBoundingClientRect(),x=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),y=Math.max(0,Math.min(1,(e.clientY-r.top)/r.height));recipe.vibratoRate=Math.round((1+x*19)*2)/2;recipe.vibratoDepth=Math.round((1-y)*24)/4;schedule();};
 pad.onpointerdown=e=>{if(e.button!==0)return;startGesture();pad.setPointerCapture(e.pointerId);padChange(e);};
 pad.onpointermove=e=>{if(pad.hasPointerCapture(e.pointerId))padChange(e);};
 pad.onpointerup=endGesture;pad.onpointercancel=endGesture;pad.onlostpointercapture=endGesture;
 $('#cryFxIndependent').onchange=e=>change({independentTempo:e.target.checked});$('#cryFxReverse').onchange=e=>change({reverse:e.target.checked});$('#cryFxNormalize').onchange=e=>change({normalize:e.target.checked});
 $('#cryFxPreview').onclick=()=>{stop();if(flush())preview();};$('#cryFxStop').onclick=stop;
 $('#cryFxLive').onclick=()=>{if(live){stop();return;}if(!flush())return;live=true;$('#cryFxLive').textContent='Live loop: on';$('#cryFxLive').setAttribute('aria-pressed','true');preview(true);};
 $('#cryFxUndo').onclick=()=>{if(history.length){recipe=history.pop();render();}};
 $('#cryFxReset').onclick=()=>change(CRY_DEFAULTS);
 async function guarded(fn){try{await fn();}catch(e){if(!disposed)error.textContent=e.message;}}
 $('#cryFxExport').onclick=()=>guarded(()=>{const r=flush();if(r)return save(new Blob([writeWAV(r)],{type:'audio/wav'}),name+'_effects.wav');});
 $('#cryFxPreset').onclick=()=>guarded(()=>save(new Blob([encodeCryRecipe(recipe)],{type:'application/json'}),name+'_effects.json'));
 $('#cryFxImport').onclick=()=>$('#cryFxFile').click();$('#cryFxFile').onchange=()=>guarded(async()=>{const el=$('#cryFxFile'),f=el.files[0];el.value='';if(!f)return;if(f.size>10000)throw Error('Preset exceeds 10 KB.');const p=decodeCryRecipe(await f.text());if(!disposed&&host.isConnected)change(p);});
 $('#cryFxApply').onclick=()=>guarded(()=>{const r=flush();if(!r)return;onApply(r);dispose();onClose?.();});
 $('#cryFxClose').onclick=()=>{dispose();onClose?.();};
 function dispose(){if(disposed)return;disposed=true;watcher.disconnect();clearTimeout(frame);stop();try{context?.close().catch(()=>{});}catch{}host.replaceChildren();}
 controls();render();return{dispose,stop};
}
