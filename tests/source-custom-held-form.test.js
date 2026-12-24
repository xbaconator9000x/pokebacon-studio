import test from 'node:test';
import assert from 'node:assert/strict';
import {makeSourceSettings,validateSourceSettings} from '../dist/gba-source-project.js';
import {nativeBuildProblem} from '../dist/reviewed-native-build.js';
import {REVIEWED_NATIVE_ARCHIVE} from '../dist/decomp-build/reviewed-native-tools.js';
import {readFileSync} from 'node:fs';
const ready={...makeSourceSettings('pokeemerald',REVIEWED_NATIVE_ARCHIVE,'Reviewed'),nativeSpecies:{keys:['fixture:pbseed','fixture:pbsnag'],confirmedNewGame:true,heldFormItem:'ITEM_PB_SNAG'}};
test('custom native held form requires an explicit reviewed item and fresh-save selection',()=>{
 assert.doesNotThrow(()=>validateSourceSettings(ready));
 for(const nativeSpecies of [{...ready.nativeSpecies,heldFormItem:'ITEM_NONE'},{...ready.nativeSpecies,heldFormItem:'ITEM_PB_SNAG}; injected'},{...ready.nativeSpecies,unknown:1},{...ready.nativeSpecies,confirmedNewGame:false}])assert.throws(()=>validateSourceSettings({...ready,nativeSpecies}),/Invalid native Pokémon selection/);
 assert.match(nativeBuildProblem(ready,{}),/external native source build/);
 const ordinary={...ready,nativeSpecies:{keys:['fixture:pbseed'],confirmedNewGame:true}};
 assert.equal(nativeBuildProblem(ordinary,{}),'');
});
test('ordinary source UI explicitly exposes held-item selection, review, reversion and source-only guard',()=>{
 const source=readFileSync(new URL('../dist/source-ui.js',import.meta.url),'utf8');
 assert.match(source,/nativeSpeciesHeldItem/);
 assert.match(source,/customHeldFormItem/);
 assert.match(source,/Remove it to revert/);
 assert.match(source,/Both share National Dex/);
});
