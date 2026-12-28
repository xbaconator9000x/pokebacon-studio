import test from 'node:test';
import assert from 'node:assert/strict';
import {YELLOW_LAB_DIALOGUE,defaultYellowLabDialogue,inspectYellowLab,validateYellowLabSettings,validateYellowLabDialogue,yellowLabExportBlocker,applyYellowLab} from '../dist/source-yellow-lab.js';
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
