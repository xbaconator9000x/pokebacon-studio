// Exact native source profiles for replacing existing Fluffy damage rules.
import {applyEmeraldSourceAbility,emeraldAbilitySupport,sourceAbilityRecipe,supportsExtendedAbilityTypes} from './emerald-source-ability.js';
import {compileHnsFluffyCandidate,hnsFluffyCandidateSupport} from './hns-source-ability.candidate.js';

export function sourceFluffyProfile(files,engine){
 if(engine==='pokeemerald'&&hnsFluffyCandidateSupport(files))return 'heart-soul-2.0.6';
 return emeraldAbilitySupport(files,engine)?'emerald-expansion':null;
}
export function sourceFluffyExtendedTypes(files,engine){
 return sourceFluffyProfile(files,engine)==='heart-soul-2.0.6'||supportsExtendedAbilityTypes(files,engine);
}
export function applySourceFluffy(files,engine,id,project,original=files){
 if(id===undefined)return files;
 if(sourceFluffyProfile(original,engine)==='heart-soul-2.0.6'){
  if(!hnsFluffyCandidateSupport(files))throw Error('The queued edits alter the exact reviewed Heart & Soul 2.0.6 battle source. Clear conflicting edits or the Fluffy binding.');
  return compileHnsFluffyCandidate(files,sourceAbilityRecipe(project,id).rules);
 }
 return applyEmeraldSourceAbility(files,engine,id,project,original);
}
