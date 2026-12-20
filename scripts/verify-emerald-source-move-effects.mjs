// Apply and verify the sample via the editor's real source exporter, optionally
// materializing only the changed table in a disposable expansion checkout.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {applySourceMoveEffects,sourceMoveEffectMoves,SOURCE_MOVE_TABLE,SOURCE_MOVE_EFFECT_RUNTIME} from '../dist/source-move-effects.js';
import {prepareSourceExport,makeSourceSettings} from '../dist/gba-source-project.js';
import {sourceText} from '../dist/source-archive.js';

const [directory,output] = process.argv.slice(2);
assert(directory,'Pass the audited pokeemerald-expansion checkout path.');
const files = new Map(['Makefile','config.mk','include/global.h','src/main.c','data/layouts/layouts.json','include/config/battle.h','include/config/species_enabled.h','include/config/battle_3.h',SOURCE_MOVE_TABLE,...SOURCE_MOVE_EFFECT_RUNTIME.map(x=>x[0])]
 .filter(p=>fs.existsSync(path.join(directory,p))).map(p=>[p,new Uint8Array(fs.readFileSync(path.join(directory,p)))]));
const base = sourceText(files.get(SOURCE_MOVE_TABLE)), engine = 'pokeemerald';
const settings = makeSourceSettings(engine,'source-'+'0'.repeat(64),'Fixture');
settings.moveEffects=[{move:'MOVE_SCRATCH',rules:[{condition:'raised',effect:'burn',chance:100},{condition:'hit',effect:'confuse',chance:100}]}];
const moves=sourceMoveEffectMoves(files,engine);
assert(moves.some(r=>r.id==='MOVE_SCRATCH'));
assert(!moves.some(r=>['MOVE_DOUBLE_SLAP','MOVE_BODY_SLAM','MOVE_PROTECT','MOVE_TACKLE','MOVE_10000000_VOLT_THUNDERBOLT','MOVE_ALL_OUT_PUMMELING','MOVE_G_MAX_RAPID_FLOW'].includes(r.id)));
assert.deepEqual(sourceMoveEffectMoves(files,'pokefirered'),[]);
const reloaded=JSON.parse(JSON.stringify(settings)), run=() => prepareSourceExport(files,reloaded,{sourceEngine:reloaded});
const out=run(), result=sourceText(out.files.get(SOURCE_MOVE_TABLE));
assert.deepEqual(out.report.moveEffects,settings.moveEffects);
assert.deepEqual(out.report.changes.map(c=>c.path),[SOURCE_MOVE_TABLE]);
assert.equal(sourceText(files.get(SOURCE_MOVE_TABLE)),base);
assert.equal(result.replace(/^        \.additionalEffects = ADDITIONAL_EFFECTS\(\{\n            \.moveEffect = MOVE_EFFECT_BURN,\n            \.chance = 100,\n            \.onlyIfTargetRaisedStats = TRUE,\n        \}, \{\n            \.moveEffect = MOVE_EFFECT_CONFUSION,\n            \.chance = 100,\n        \}\),\n/m,''),base);
const tampered=new Map(files);
tampered.set(SOURCE_MOVE_EFFECT_RUNTIME[0][0],new Uint8Array(3));
assert.throws(()=>applySourceMoveEffects(tampered,settings),/locked/);
const other=process.env.PB_OTHER_REVIEWED_MOVE_SOURCE;
if(other){
 const hybrid=new Map(files);
 const variantPath='src/battle_script_commands.c';
 const otherBytes=new Uint8Array(fs.readFileSync(path.join(other,variantPath)));
 assert.notDeepEqual(otherBytes,files.get(variantPath));
 hybrid.set(variantPath,otherBytes);
 assert.deepEqual(sourceMoveEffectMoves(hybrid,engine),[]);
 assert.throws(()=>applySourceMoveEffects(hybrid,settings),/locked/);
}
const blocked=structuredClone(settings);
blocked.moveEffects[0].move='MOVE_BODY_SLAM';
assert.throws(()=>applySourceMoveEffects(files,blocked),/unambiguous/);
if(output){
 const target=path.resolve(output,SOURCE_MOVE_TABLE);
 assert.notEqual(target,path.resolve(directory,SOURCE_MOVE_TABLE),'Use a separate disposable output checkout.');
 fs.writeFileSync(target,out.files.get(SOURCE_MOVE_TABLE));
}
console.log(`Verified ordered source export of Scratch, ${moves.length} eligible move slots, one source file changed.`);
