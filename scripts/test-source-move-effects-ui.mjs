import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {sourceWorkshop} from '../dist/source-ui.js';
import {SOURCE_MOVE_TABLE,SOURCE_MOVE_EFFECT_RUNTIME} from '../dist/source-move-effects.js';
import {CUSTOM_MOVE_GUARDS} from '../dist/emerald-source-custom-move.js';
import {prepareSourceExport} from '../dist/source-project.js';
const engine=process.env.PB_EMERALD_EXPANSION_SOURCE,runtime=process.env.MAP_STUDIO_QA_RUNTIME;
assert(engine&&runtime,'Set PB_EMERALD_EXPANSION_SOURCE and MAP_STUDIO_QA_RUNTIME (with jsdom installed).');
const {JSDOM}=createRequire(path.resolve(runtime,'package.json'))('jsdom');
const w=new JSDOM('<main id="modal"></main>').window, $=s=>w.document.querySelector(s);
globalThis.document=w.document;
let project={}, shelf=new Map(),errors=[];
const api={project:()=>project,session:()=>null,esc:s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;'),
 modal(_t,h){$('#modal').innerHTML=h;},change:fn=>fn(),refresh(){},readSource:async id=>shelf.get(id),writeSource:async r=>shelf.set(r.id,r),error:e=>errors.push(e),toast(){}};
const files=new Map(['Makefile','src/main.c','include/global.h','include/config/battle.h','data/layouts/layouts.json',SOURCE_MOVE_TABLE,...SOURCE_MOVE_EFFECT_RUNTIME.map(x=>x[0]),...CUSTOM_MOVE_GUARDS.map(x=>x[0])].map(p=>[p,new Uint8Array(fs.readFileSync(path.join(engine,p)))]));
const ui=sourceWorkshop(api);
await ui.attach(files,'Expansion');
$('#sourceToolsToggle').click();$('[data-source-tab="moves"]').click();
$('#sourceMoveSearch').value='scratch';
$('#sourceMoveSearch').dispatchEvent(new w.Event('input'));
assert.equal($('#sourceMovePick').value,'MOVE_SCRATCH');
const field=(row,key,value)=>{$(`[data-row="${row}"][data-key="${key}"]`).value=value;};
field(0,'effect','confuse');field(0,'chance',100);
$('#sourceMoveAdd').click();
field(1,'condition','raised');field(1,'chance',100);
$('[data-move-up="1"]').click();
$('#sourceMoveSave').click();
assert.deepEqual(errors,[]);
assert.deepEqual(project.sourceEngine.moveEffects,[{move:'MOVE_SCRATCH',rules:[
 {condition:'raised',effect:'burn',chance:100},{condition:'hit',effect:'confuse',chance:100}]}]);
project=JSON.parse(JSON.stringify(project));
const reopened=sourceWorkshop(api);await reopened.open('moves');
assert.match($('#sourceContent').textContent,/MOVE_SCRATCH · 2 ordered effects/);
await reopened.open('build');
assert.match($('#sourceContent').textContent,/src\/data\/moves_info\.h/);
const output=prepareSourceExport(reopened.state.files,project.sourceEngine,project);
assert.deepEqual(output.report.changes.map(c=>c.path),[SOURCE_MOVE_TABLE]);
assert.match(new TextDecoder().decode(output.files.get(SOURCE_MOVE_TABLE)),/MOVE_EFFECT_BURN,\s*\.chance = 100,\s*\.onlyIfTargetRaisedStats = TRUE,\s*\}, \{\s*\.moveEffect = MOVE_EFFECT_CONFUSION/);
if(process.env.PB_NATIVE_1172_EFFECT_FIXTURE){
 for(const [name,move,effect,chance] of [
  ['Water Gun','MOVE_WATER_GUN','poison',100],
  ['Pound','MOVE_POUND','paralyse',25],
  ['Cut','MOVE_CUT','flinch',100],
 ]){
  await reopened.open('moves');
  $('#sourceMoveSearch').value=name;
  $('#sourceMoveSearch').dispatchEvent(new w.Event('input'));
  $('#sourceMovePick').value=move;
  $('#sourceMovePick').dispatchEvent(new w.Event('change'));
  field(0,'effect',effect);field(0,'chance',chance);
  $('#sourceMoveSave').click();
 }
 assert.equal(project.sourceEngine.moveEffects.length,4);
 await reopened.open('newMove');
 $('#customMoveName').value='Ash Claw'; $('#customMoveType').value='FIRE';
 $('#customMoveAnimation').value='Scratch'; $('#customMoveLearner').value='Charmander'; $('#customMoveLevel').value=7;
 $('#customMoveSave').click();
 assert.deepEqual(errors,[]);
 project=JSON.parse(JSON.stringify(project));
 const nativeReopened=sourceWorkshop(api);
 await nativeReopened.open('build');
 const authored=prepareSourceExport(nativeReopened.state.files,project.sourceEngine,project);
 assert.deepEqual(authored.report.changes.map(c=>c.path).sort(),[
  'include/constants/moves.h','src/battle_message.c',SOURCE_MOVE_TABLE,'src/data/pokemon/level_up_learnsets/gen_9.h'
 ].sort());
 for(const {path:p} of authored.report.changes){
  assert.deepEqual(authored.files.get(p),new Uint8Array(fs.readFileSync(path.join(process.env.PB_NATIVE_1172_EFFECT_FIXTURE,p))),p);
 }
 console.log('PASS actual source workshop: ordered effects and new move in one export, byte-identical to 1.17.2 native fixture.');
 w.close();
 process.exit(0);
}
await reopened.open('moves');$('[data-remove-native-move="MOVE_SCRATCH"]').click();
assert.deepEqual(project.sourceEngine.moveEffects,[]);
assert.deepEqual(prepareSourceExport(reopened.state.files,project.sourceEngine,project).report.changes,[]);
w.close();
console.log('PASS actual source workshop: open, add, reorder, queue, reopen, review, export and remove ordered Scratch effects.');
