import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {nativeBuildProblem,reviewedNativeRequest,REVIEWED_NATIVE_ENGINE_SHA256} from '../dist/reviewed-native-build.js';
import {REVIEWED_NATIVE_ARCHIVE,REVIEWED_TOOL_SHA256,REVIEWED_HELPERS,verifyReviewedTool} from '../dist/decomp-build/reviewed-native-tools.js';
const s={archiveId:REVIEWED_NATIVE_ARCHIVE,engine:'pokeemerald',nativeSpecies:{confirmedNewGame:true,keys:['fixture:species']},features:{},sprites:[],music:[]};
test('reviewed native build gate rejects other archives, settings, and new save refusal',async()=>{
 assert.equal(nativeBuildProblem(s,{}),'');
 for(const bad of [{archiveId:'source-'+'0'.repeat(64)},{engine:'pokefirered'},{features:{'file::FLAG':true}},{sprites:[{}]},{music:[{}]},{moveEffects:[{}]},{heldForms:[{}]},{customSourceMove:{}},{customSourceAbility:{}},{fluffyRecipe:'x'},{nativeSpecies:{confirmedNewGame:false,keys:['fixture:species']}}])assert.notEqual(nativeBuildProblem({...s,...bad},{}),'');
 assert.notEqual(nativeBuildProblem(s,{authoring:{presentation:{sourceWindows:[{}]}}}),'');
 await assert.rejects(reviewedNativeRequest(new Map([['Makefile',new Uint8Array([1])]]),s,{},{}),/source bytes changed/);
});
test('full reviewed compiler inventory and engine bytes are pinned, unknown/modified files refuse',async()=>{
 assert.equal(Object.keys(REVIEWED_TOOL_SHA256).length,197);
 for(const name of REVIEWED_HELPERS)assert.match(REVIEWED_TOOL_SHA256['tools/expansion-1.17.2/'+name+'.wasm'],/^[a-f0-9]{64}$/);
 for(const [name,sha] of Object.entries(REVIEWED_NATIVE_ENGINE_SHA256))assert.equal(createHash('sha256').update(fs.readFileSync(new URL('../dist/decomp-build/'+name,import.meta.url))).digest('hex'),sha,name);
 await assert.rejects(verifyReviewedTool('unknown',new Uint8Array()),/Unreviewed native compiler tool/);
 await assert.rejects(verifyReviewedTool('tools/expansion-1.17.2/preproc.wasm',new Uint8Array()),/failed checksum/);
});
