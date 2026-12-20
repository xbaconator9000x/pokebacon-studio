import {stockMoveAnimationGame,emeraldAnimationReuseOptions,emeraldScratchShakeDefault,emeraldScratchShakeStrengths} from './move-animation-reuse.js';

export function moveAnimationSelector(sourceHash,moveId,savedDonor,savedShake){
 const game=stockMoveAnimationGame(sourceHash,moveId);
 if(!game)return '';
 const [{donorId,donorName}]=emeraldAnimationReuseOptions;
 const showShake=savedDonor!==donorId;
 const strengthOptions=emeraldScratchShakeStrengths.map((strength,i)=>`<option value="${strength}" ${(savedShake??emeraldScratchShakeDefault)===strength?'selected':''}>${['Subtle','Original','Strong'][i]} (${strength} px)</option>`).join('');
 return `<label>Battle animation<select id="moveAnimation" aria-describedby="moveAnimationHint"><option value="">Default (Scratch)</option><option value="${donorId}" ${savedDonor===donorId?'selected':''}>${donorName}</option></select></label><p id="moveAnimationHint" class="hint-line">Changes the visuals, not damage or effects. These settings are for the original US ${game} 1.0 ROM only.</p><div id="moveShakePanel" ${showShake?'':'hidden'}><label>Impact shake<select id="moveAnimationShake" aria-describedby="moveShakeHint" ${showShake?'':'disabled'}>${strengthOptions}</select></label><p id="moveShakeHint" class="hint-line">How far Scratch nudges the target sideways on impact. Only applies to Scratch’s original animation.</p></div>`;
}

export function bindMoveAnimationSelector(animation,shake,panel){
 if(!animation||!shake||!panel)return;
 animation.addEventListener('change',()=>{
  panel.hidden=shake.disabled=animation.value!=='';
 });
}

export function readMoveAnimationSelector(element,shake){
 if(!element)return {};
 const animationDonor=element.value===''?null:Number(element.value);
 if(!shake)return {animationDonor};
 const strength=Number(shake.value);
 if(animationDonor==null&&!emeraldScratchShakeStrengths.includes(strength))throw Error('Unsupported Scratch impact shake strength.');
 return {animationDonor,animationShake:animationDonor==null&&strength!==emeraldScratchShakeDefault?strength:null};
}
