import {stockMoveAnimationGame,stockAnimationReuseOptions,emeraldScratchShakeDefault,emeraldScratchShakeStrengths,supportsStockShakeTiming,scratchShakeTimingDefaults,scratchShakeStepCounts,scratchShakeIntervals,supportsNativeMovePreview} from './move-animation-reuse.js';

export function nativeMovePreviewMarkup(game){
 if(game!=='Emerald'&&game!=='FireRed'&&game!=='LeafGreen'&&game!=='Ruby'&&game!=='Sapphire')return '';
 return `<section id="moveAnimationPreview" data-game="${game}" aria-label="Native move animation preview"><div class="field-row"><button type="button" data-preview-play>Preview animation</button><button type="button" data-preview-stop disabled>Stop</button></div><p class="hint-line">Plays the selected visuals in a short ${game} demo battle using your ROM. Preparing the first preview can take a while. Contains flashes; nothing is saved.</p><p class="hint-line" role="status"></p><canvas hidden width="240" height="160" aria-label="Demo battle replay" style="width:100%;max-width:480px;image-rendering:pixelated"></canvas></section>`;
}

// The status is rendered separately from controls so it cannot make an
// unsupported slot writable. Capability checks share the export/preview gates.
export function moveAnimationAvailability(sourceHash,moveId){
 if(moveId!==10&&moveId!==33)return '';
 const game=stockMoveAnimationGame(sourceHash,moveId);
 if(supportsNativeMovePreview(sourceHash,moveId))return '';
 const why=game
  ? `In-app preview isn’t available for this move in ${game}. Choose the visuals below and test the exported ROM in an emulator.`
  : 'This ROM and move combination has no verified animation editor or preview. The existing animation stays unchanged.';
 return `<p class="hint-line" data-animation-availability>${why} Native previews currently cover Scratch and Tackle on original US Emerald and FireRed 1.0, plus Scratch on original US LeafGreen, Ruby and Sapphire 1.0.</p>`;
}

export function moveAnimationSelector(sourceHash,moveId,savedDonor,savedShake,savedSteps,savedInterval){
 const game=stockMoveAnimationGame(sourceHash,moveId);
 if(!game)return '';
 const options=stockAnimationReuseOptions(sourceHash,moveId);
 const donors=options.map(({donorId,donorName})=>`<option value="${donorId}" ${savedDonor===donorId?'selected':''}>${donorName}</option>`).join('');
 const select=`<label>Battle animation<select id="moveAnimation" aria-describedby="moveAnimationHint"><option value="">Default (${options[0].moveName})</option>${donors}</select></label><p id="moveAnimationHint" class="hint-line">Changes the visuals, not damage or effects. These settings are for the original US ${game} 1.0 ROM only.</p>`;
 const preview=supportsNativeMovePreview(sourceHash,moveId)?nativeMovePreviewMarkup(game):'';
 if(moveId!==10)return select+preview;
 const showShake=savedDonor==null;
 const strengthOptions=emeraldScratchShakeStrengths.map((strength,i)=>`<option value="${strength}" ${(savedShake??emeraldScratchShakeDefault)===strength?'selected':''}>${['Subtle','Original','Strong'][i]} (${strength} px)</option>`).join('');
 const option=(items,selected,def)=>items.map(n=>`<option value="${n}" ${n===(selected??def)?'selected':''}>${n}${n===def?' (original)':''}</option>`).join('');
 const timing=supportsStockShakeTiming(sourceHash,moveId)?`<div class="field-row"><label>Impact steps<select id="moveAnimationSteps" ${showShake?'':'disabled'}>${option(scratchShakeStepCounts,savedSteps,scratchShakeTimingDefaults.steps)}</select></label><label>Frames between shifts<select id="moveAnimationInterval" ${showShake?'':'disabled'}>${option(scratchShakeIntervals,savedInterval,scratchShakeTimingDefaults.interval)}</select></label></div><p class="hint-line">Controls how many times the target changes position, and how long it holds each position. Only changes the impact phase, not the whole animation.</p>`:'';
 return `${select}<div id="moveShakePanel" ${showShake?'':'hidden'}><label>Impact shake<select id="moveAnimationShake" aria-describedby="moveShakeHint" ${showShake?'':'disabled'}>${strengthOptions}</select></label><p id="moveShakeHint" class="hint-line">How far Scratch nudges the target sideways on impact. Only applies to Scratch’s original animation.</p>${timing}</div>${preview}`;
}

export function bindMoveAnimationSelector(animation,shake,panel,steps,interval){
 if(!animation||!shake||!panel)return;
 animation.addEventListener('change',()=>{
  panel.hidden=shake.disabled=animation.value!=='';
  for(const control of [steps,interval])if(control)control.disabled=panel.hidden;
 });
}

export function readMoveAnimationSelector(element,shake,steps,interval){
 if(!element)return {};
 const animationDonor=element.value===''?null:Number(element.value);
 if(!shake)return {animationDonor};
 const strength=Number(shake.value);
 if(animationDonor==null&&!emeraldScratchShakeStrengths.includes(strength))throw Error('Unsupported Scratch impact shake strength.');
 const patch={animationDonor,animationShake:animationDonor==null&&strength!==emeraldScratchShakeDefault?strength:null};
 if(!steps||!interval)return patch;
 const counts=Number(steps.value),cadence=Number(interval.value);
 if(animationDonor==null&&(!scratchShakeStepCounts.includes(counts)||!scratchShakeIntervals.includes(cadence)))throw Error('Unsupported Scratch impact timing.');
 return {...patch,animationShakeSteps:animationDonor==null&&counts!==scratchShakeTimingDefaults.steps?counts:null,animationShakeInterval:animationDonor==null&&cadence!==scratchShakeTimingDefaults.interval?cadence:null};
}
