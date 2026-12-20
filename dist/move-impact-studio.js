import{editsFor}from'./game-edits.js';
import{bindNativeMovePreview}from'./move-animation-preview.js';
import{nativeMovePreviewMarkup}from'./move-animation-selector.js';
import{emeraldMovePreviewROM,fireRedMovePreviewROM,stockMoveAnimationGame,emeraldScratchShakeDefault,emeraldScratchShakeStrengths,
 supportsStockShakeTiming,scratchShakeTimingDefaults,scratchShakeStepCounts,scratchShakeIntervals}from'./move-animation-reuse.js';

const MOVE=10;
export const canOpenScratchImpactStudio=context=>supportsStockShakeTiming(context?.hash,MOVE);

function readTiming(strength,steps,interval){
 if(!emeraldScratchShakeStrengths.includes(strength)||!scratchShakeStepCounts.includes(steps)||
    !scratchShakeIntervals.includes(interval))throw Error('Choose supported impact timing values.');
 return {animationDonor:null,animationShake:strength===emeraldScratchShakeDefault?null:strength,
  animationShakeSteps:steps===scratchShakeTimingDefaults.steps?null:steps,
  animationShakeInterval:interval===scratchShakeTimingDefaults.interval?null:interval};
}

const option=(items,current)=>items.map(n=>`<option value="${n}" ${n===current?'selected':''}>${n}</option>`).join('');

export function openScratchImpactStudio(api,context){
 const session=api.session(),project=api.project(),src=context?.reader;
 if(!canOpenScratchImpactStudio(context)||session?.reader!==src)return;
 const game=stockMoveAnimationGame(context.hash,MOVE);
 const previewROM=game==='FireRed'?fireRedMovePreviewROM:emeraldMovePreviewROM;
 const stored=editsFor(project,context.hash)?.moves?.[MOVE]??{};
 const use=(key,values,fallback)=>stored.animationDonor==null&&values.includes(stored[key])?stored[key]:fallback;
 const strengths=option(emeraldScratchShakeStrengths,use('animationShake',emeraldScratchShakeStrengths,emeraldScratchShakeDefault));
 const stepsHTML=option(scratchShakeStepCounts,use('animationShakeSteps',scratchShakeStepCounts,scratchShakeTimingDefaults.steps));
 const intervals=option(scratchShakeIntervals,use('animationShakeInterval',scratchShakeIntervals,scratchShakeTimingDefaults.interval));
 let panel;
 api.modal('Move animation timing · Scratch',`<section id="scratchImpactStudio">
 <p>Original US ${game} 1.0. Change Scratch’s impact shake, not its artwork or damage.</p>
 ${stored.animationDonor!=null?'<p class="callout">Scratch currently borrows another move’s animation. Saving here switches it back to its own animation. Previewing or cancelling does not change it.</p>':''}
 <div class="field-row"><label>Shake (pixels)<select id="impactStudioStrength" aria-label="Shake (pixels)">${strengths}</select></label>
 <label>Impact steps<select id="impactStudioSteps" aria-label="Impact steps">${stepsHTML}</select></label>
 <label>Frames between shifts<select id="impactStudioInterval" aria-label="Frames between shifts">${intervals}</select></label></div>
 <div aria-labelledby="impactStudioLabel"><h3 id="impactStudioLabel">Impact timeline</h3>
 <p id="impactStudioSummary" role="status"></p>
 <ol id="impactStudioTimeline" class="chip-bar" style="display:flex;flex-wrap:wrap;gap:.35rem;padding:0;list-style:none"></ol>
 </div>
 <button id="impactStudioDefault" type="button">Set stock timing</button>
 ${nativeMovePreviewMarkup(game)}</section>`,async()=>{
  const patch=read();
  await previewROM(src.bytes,MOVE,patch);
  if(!panel.isConnected||api.session()!==session||api.project()!==project)throw Error('The project or ROM changed. Reopen the sprite workshop.');
  api.change(()=>{
   const e=editsFor(project,context.hash,true);e.moves??={};e.moves[MOVE]={...e.moves[MOVE],...patch};
  });
  api.refresh();
  api.toast('Scratch’s impact timing was saved. Compile the ROM to play it.');
 },'Save impact timing');
 panel=document.querySelector('#scratchImpactStudio');
 const get=id=>panel.querySelector('#'+id),shake=get('impactStudioStrength'),steps=get('impactStudioSteps'),interval=get('impactStudioInterval');
 const fields=[shake,steps,interval],read=()=>readTiming(...fields.map(x=>Number(x.value)));
 const update=()=>{
  const count=Number(steps.value),delay=Number(interval.value);
  get('impactStudioSummary').textContent=`${count} shifts, ${delay} frames between shifts, ${Number(shake.value)} px each side.`;
  get('impactStudioTimeline').replaceChildren(...Array.from({length:count},(_,i)=>{
   const li=panel.ownerDocument.createElement('li');
   li.className='pill';li.textContent=String(i+1);li.title=`Impact shift ${i+1}`;
   return li;
  }));
 };
 fields.forEach(el=>el.addEventListener('change',update));
 get('impactStudioDefault').onclick=()=>{
  for(const [i,value] of [emeraldScratchShakeDefault,scratchShakeTimingDefaults.steps,scratchShakeTimingDefaults.interval].entries())
   fields[i].value=String(value);
  steps.dispatchEvent(new Event('change',{bubbles:true}));
 };
 bindNativeMovePreview({container:get('moveAnimationPreview'),game,shake,steps,interval,
  source:src.bytes,moveId:MOVE,read,selectionName:'Scratch'});
 update();
}
