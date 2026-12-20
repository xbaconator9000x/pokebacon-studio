import {supportsEmeraldAnimationReuse,emeraldAnimationReuseOptions} from './move-animation-reuse.js';

export function moveAnimationSelector(sourceHash,moveId,savedDonor){
 if(!supportsEmeraldAnimationReuse(sourceHash,moveId))return '';
 const [{donorId,donorName}]=emeraldAnimationReuseOptions;
 return `<label>Battle animation<select id="moveAnimation" aria-describedby="moveAnimationHint"><option value="">Default (Scratch)</option><option value="${donorId}" ${savedDonor===donorId?'selected':''}>${donorName}</option></select></label><p id="moveAnimationHint" class="hint-line">Changes the visuals, not damage or effects. This pairing is verified for the original US Emerald ROM only.</p>`;
}

export function readMoveAnimationSelector(element){
 return element?{animationDonor:element.value===''?null:Number(element.value)}:{};
}
