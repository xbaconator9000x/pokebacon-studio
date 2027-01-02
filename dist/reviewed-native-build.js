import {REVIEWED_NATIVE_ARCHIVE,REVIEWED_NATIVE_PROFILE,REVIEWED_NATIVE_TOOL_DIR} from './decomp-build/reviewed-native-tools.js';
import {sourceDigest} from './gba-source-project.js';
export const REVIEWED_NATIVE_ENGINE_SHA256=Object.freeze({
 "worker.js": "fded85cd7823258e91ac2b654830c3bfcdea3632fbaa43386db127e2dd677e28",
 "make.js": "59d0d9944b5cdb534cc5d0660b27f88558ca1e7edd4bf1e310fed2bb757cd53e",
 "generated-shell.js": "c4b925ed86163cf82615351b8b005568468be79f9db54a5fc79620ac6e1f3b0b",
 "expansion-generators.js": "785e433ccc4cf73dc278e713079e6b216b87b08395db68cbc55b27d41f14ffb1",
 "learnset-generators.js": "1436a4911d7c2713b2c46cf63c02609644e3983916644849950d9031fa365b19",
 "checkpoint-cache.js": "690de42ca649098e0cca961c7c5c198c396dff4deae57dfc7c5ee5d269d9d309"
});
export function nativeBuildProblem(s,project){
 if(!s?.nativeSpecies)return 'No native species selection.';
 if(s.archiveId!==REVIEWED_NATIVE_ARCHIVE||s.engine!=='pokeemerald')return 'This in-app build requires the exact reviewed Emerald Expansion 1.17.2 source archive. Export source for other compatible source revisions.';
 if(s.nativeSpecies.confirmedNewGame!==true)return 'Confirm that you will start a new save.';
 if(project?.spriteStudio?.groups?.some(g=>s.nativeSpecies?.keys?.includes(g.portableSpecies?.key)&&Object.values(g.portableSpecies?.abilities||{}).some(a=>a?.custom)))return 'Custom abilities on imported Pokémon require the reviewed external Emerald Expansion source build.';
 if(s.heldRules?.length)return 'Generalized held-item rules require a reviewed external native source build.';
 if(s.nativeSpecies.heldFormItem!==undefined)return 'Custom held-item forms currently require Review & export source, followed by an external native source build. In-app compilation of this combination is not yet verified.';
 if(Object.keys(s.features||{}).length||s.sprites?.length||s.music?.length||s.moveEffects?.length||s.heldForms?.length||s.sourceWildEdits?.length||s.palletLandEncounter||s.customSourceMove!==undefined||s.customSourceAbility!==undefined||s.fluffyRecipe!==undefined||project.authoring?.presentation?.sourceWindows?.length)return 'Build the native Pokémon selection on its own first. Combined source modifications have not been verified in the in-app compiler.';
 return '';
}
export async function reviewedNativeRequest(original,s,project,result){
 const problem=nativeBuildProblem(s,project);if(problem)throw Error(problem);
 if('source-'+await sourceDigest(original)!==REVIEWED_NATIVE_ARCHIVE)throw Error('Attached reviewed source bytes changed. Reattach the original source.');
 if(result.report.nativeSpecies?.profile!==REVIEWED_NATIVE_PROFILE||result.report.nativeSpecies?.freshGameOnly!==true)throw Error('Native species source review is missing or mismatched.');
 return {files:[...result.files],projectKey:s.archiveId,allowFull:true,noStarter:true,reviewedNativeSpecies:true,
 toolchain:[new URL('./decomp-build/'+REVIEWED_NATIVE_TOOL_DIR.slice(2),import.meta.url).href],
 exactCheckpoint:{scope:s.archiveId+'-native-species',engineSHA256:REVIEWED_NATIVE_ENGINE_SHA256,checkpointTargets:500}};
}
