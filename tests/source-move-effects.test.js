import test from 'node:test';
import assert from 'node:assert/strict';
import {applySourceMoveEffects,sourceMoveEffectMoves,validateSourceMoveRules} from '../dist/source-move-effects.js';
import {makeSourceSettings,validateSourceSettings} from '../dist/gba-source-project.js';

const baseRule=()=>({condition:'raised',effect:'burn',chance:70});
function recipe(){const s=makeSourceSettings('pokeemerald','source-'+'a'.repeat(64),'Test');s.moveEffects=[{move:'MOVE_SCRATCH',rules:[baseRule(),{condition:'hit',effect:'confuse',chance:100}]}];return s;}
test('native move effect rules survive JSON with order and validate strictly',()=>{
 const s=recipe();assert.doesNotThrow(()=>validateSourceSettings(JSON.parse(JSON.stringify(s))));
 for(const wrong of [
  {...baseRule(),chance:0},{...baseRule(),chance:101},{...baseRule(),chance:'100'},
  {...baseRule(),effect:'MOVE_EFFECT_BURN'},{...baseRule(),condition:'always'},
  {...baseRule(),opaque:'x'},
 ])assert.throws(()=>validateSourceMoveRules([wrong]));
 assert.throws(()=>validateSourceMoveRules([baseRule(),baseRule(),baseRule(),baseRule()]));
 const duplicate=recipe();duplicate.moveEffects.push(duplicate.moveEffects[0]);assert.throws(()=>validateSourceSettings(duplicate),/duplicate/);
});
test('source effect bindings fail closed with unsupported runtime or engine',()=>{
 const files=new Map([['src/data/moves_info.h',new Uint8Array(10)]]);
 const s=recipe();
 assert.deepEqual(sourceMoveEffectMoves(files,s.engine),[]);
 assert.throws(()=>applySourceMoveEffects(files,s),/locked/);
 assert.throws(()=>applySourceMoveEffects(files,{...s,engine:'pokefirered'}),/require the audited/);
 assert.equal(applySourceMoveEffects(files,{...s,moveEffects:undefined}),files);
});
