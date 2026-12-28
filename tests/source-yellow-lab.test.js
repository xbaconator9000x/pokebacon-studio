import test from 'node:test';
import assert from 'node:assert/strict';
import {YELLOW_LAB_DIALOGUE,defaultYellowLabDialogue,inspectYellowLab,validateYellowLabSettings,validateYellowLabDialogue,yellowLabExportBlocker,applyYellowLab,patchYellowLabCenterBall} from '../dist/source-yellow-lab.js';
test('single-ball design cannot silently export without the complete starter and rival route',()=>{
 const draft={sourceLabArrivalDraft:{version:1,visibleBall:'LOCALID_SQUIRTLE_BALL'}};
 assert.doesNotThrow(()=>validateYellowLabSettings(draft));
 assert.match(yellowLabExportBlocker(draft),/staged/);
 assert.equal(yellowLabExportBlocker({}),null);
 const complete={sourceYellowLab:{version:1,dialogue:defaultYellowLabDialogue()}};
 assert.doesNotThrow(()=>validateYellowLabSettings(complete));
 assert.throws(()=>validateYellowLabSettings({...draft,...complete}),/not both/);
 const files=new Map();assert.equal(applyYellowLab(files,files,'pokeemerald',{}),files);
 assert.throws(()=>applyYellowLab(files,files,'pokeemerald',draft),/staged/);
 assert.equal(inspectYellowLab(files,'pokeemerald'),null);
 assert.throws(()=>applyYellowLab(files,files,'pokeemerald',complete),/catching source/);
});
test('all sixteen dialogue stages are explicit and the received species name remains dynamic',()=>{
 const dialogue=defaultYellowLabDialogue(),keys=YELLOW_LAB_DIALOGUE.map(r=>r[0]);
 assert.equal(keys.length,16);assert.deepEqual(Object.keys(dialogue),keys);assert.notEqual(defaultYellowLabDialogue(),dialogue);
 const s={sourceYellowLab:{version:1,dialogue:{...dialogue,received:'Received a Pokémon!'}}};
 assert.throws(()=>validateYellowLabSettings(s),/dynamic species/);
 s.sourceYellowLab.dialogue=defaultYellowLabDialogue();delete s.sourceYellowLab.dialogue.intercept1;
 assert.throws(()=>validateYellowLabSettings(s),/Invalid complete/);
 // This synthetic font has the glyphs needed for generic test text and the native dynamic placeholders.
 const chars=new Set(Object.values(dialogue).join('').replace(/\{[^}]+\}/g,''));
 const charmap=[...chars].filter(c=>c!== "'").map(c=>"'"+c+"' = 01").join('\n')+'\nPLAYER = FD 01\nRIVAL = FD 03\nSTR_VAR_1 = FD 02\n';
 const files=new Map([['charmap.txt',new TextEncoder().encode(charmap)]]);
 assert.equal(validateYellowLabDialogue(files,dialogue),dialogue);
 assert.throws(()=>validateYellowLabDialogue(files,{...dialogue,arrival:'Bad"$'}),/Use 1/);
});

test('native tutorial stages the actual caught Pokémon before battle teardown, and publishes only a caught outcome',async()=>{
 const {readFile}=await import('node:fs/promises');
 const source=await readFile(new URL('../dist/source-yellow-lab.js',import.meta.url),'utf8');
 const stage=source.slice(source.indexOf("'void StageStudioCaughtPikachu(void)"),source.indexOf("'static void ClearStudioCaughtPikachu(void)"));
 assert.match(stage,/IsStudioCatchTutorial\(\) && !sStudioCaughtPikachuStaged/);
 assert.match(stage,/memcpy\(&sStudioCaughtPikachu, &gEnemyParty\[0\], sizeof\(sStudioCaughtPikachu\)\)/);
 assert.doesNotMatch(stage,/VarSet|FlagSet|RecordStudioCaughtPikachu/);
 assert.match(source,/struct Pokemon \*mon = &sStudioCaughtPikachu/);
 assert.match(source,/!sStudioCaughtPikachuStaged \|\| GetMonData/);
 assert.match(source,/gBattleOutcome == B_OUTCOME_CAUGHT && !RecordStudioCaughtPikachu\(\)/);
 assert.match(source,/gSpecialVar_Result = gBattleOutcome/);
 assert.match(source,/ClearStudioCaughtPikachuStage\(\);\\n','commit staged catch/);
 assert.match(source,/ClearStudioCaughtPikachuStage\(\);\\n    ClearStudioCaughtPikachu\(\);/);
 assert.match(source,/if \(IsStudioCatchTutorial\(\)\)\\n            StageStudioCaughtPikachu\(\);\\n        BtlController_EmitBallThrowAnim/);
});

test('lone lab ball has foreground priority while keeping position and every other object unchanged',()=>{
 const source='      "local_id": "LOCALID_SQUIRTLE_BALL",\n      "type": "object",\n      "graphics_id": "OBJ_EVENT_GFX_ITEM_BALL",\n      "x": 9,\n      "y": 4,\n      "elevation": 0,\n';
 const other='      "local_id": "LOCALID_BULBASAUR_BALL",\n      "elevation": 0,\n';
 const map=other+source;
 assert.equal(patchYellowLabCenterBall(map),other+source.replace('"elevation": 0','"elevation": 4'));
 assert.throws(()=>patchYellowLabCenterBall(other),/visible centre ball/);
 assert.throws(()=>patchYellowLabCenterBall(source+source),/visible centre ball/);
});
