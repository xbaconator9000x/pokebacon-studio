import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {EMERALD_ABILITY_PATH} from '../dist/emerald-source-ability.js';
import {SOURCE_MOVE_EFFECT_RUNTIME,sourceMoveEffectMoves} from '../dist/source-move-effects.js';
import {prepareSourceExport} from '../dist/source-project.js';
import {sourceWorkshop} from '../dist/source-ui.js';
import {readSourceZip} from '../dist/source-archive.js';
import {CUSTOM_MOVE_GUARDS,CUSTOM_MOVE_TEMPLATE,applyCustomSourceMove,supportsCustomSourceMove,validateCustomSourceMove} from '../dist/emerald-source-custom-move.js';
const engine=process.env.PB_EMERALD_EXPANSION_SOURCE,runtime=process.env.MAP_STUDIO_QA_RUNTIME;
assert(engine&&runtime,'Set PB_EMERALD_EXPANSION_SOURCE and MAP_STUDIO_QA_RUNTIME (with jsdom installed).');
const {JSDOM}=createRequire(path.resolve(runtime,'package.json'))('jsdom');
const w=new JSDOM('<main id="modal"></main>').window, $=s=>w.document.querySelector(s);
globalThis.document=w.document;
globalThis.fetch=async()=>new Response('# isolated build helper fixture');
let project={}, shelf=new Map(),errors=[],saved;
const api={project:()=>project,session:()=>null,esc:s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;'),
 modal(_t,h){$('#modal').innerHTML=h;},change:fn=>fn(),refresh(){},readSource:async id=>shelf.get(id),writeSource:async r=>shelf.set(r.id,r),error:e=>errors.push(e),toast(){},
 save(blob,name){saved={blob,name};}};
const files=new Map(['Makefile','src/main.c','include/global.h','include/config/battle.h','data/layouts/layouts.json',...CUSTOM_MOVE_GUARDS.map(x=>x[0]),...SOURCE_MOVE_EFFECT_RUNTIME.map(x=>x[0])].map(p=>[p,new Uint8Array(fs.readFileSync(path.join(engine,p)))]));
assert(supportsCustomSourceMove(files,'pokeemerald'));
assert(!supportsCustomSourceMove(files,'pokefirered'));
const changed=new Map(files);
const altered=files.get('include/constants/moves.h').slice();altered[5]^=1;changed.set('include/constants/moves.h',altered);
assert.throws(()=>applyCustomSourceMove(changed,changed,{engine:'pokeemerald',customSourceMove:CUSTOM_MOVE_TEMPLATE}),/pinned/);
for(const b of [{pp:41},{name:'Injected"quote'},{type:'TYPE_FAKE'},{power:0},{animation:'__proto__'}]){
 assert.throws(()=>validateCustomSourceMove({engine:'pokeemerald',customSourceMove:{...CUSTOM_MOVE_TEMPLATE,...b}}),/character move name/);
}
const pokemonPath='src/pokemon.c';
const pokemon=files.get(pokemonPath);
const driftPokemon=new Map(files);
const nextPokemon=pokemon.slice();
nextPokemon[nextPokemon.length-2]^=1;
driftPokemon.set(pokemonPath,nextPokemon);
assert(!supportsCustomSourceMove(driftPokemon,'pokeemerald'));
assert.throws(()=>applyCustomSourceMove(files,driftPokemon,{engine:'pokeemerald',customSourceMove:CUSTOM_MOVE_TEMPLATE}),/pinned/);
if(process.env.PB_OTHER_REVIEWED_MOVE_SOURCE){
 const other=new Map([...files.keys()].map(p=>[p,new Uint8Array(fs.readFileSync(path.join(process.env.PB_OTHER_REVIEWED_MOVE_SOURCE,p)))]));
 assert(supportsCustomSourceMove(other,'pokeemerald'));
 assert.notDeepEqual(other.get(pokemonPath),pokemon);
 for(const [p] of CUSTOM_MOVE_GUARDS)if(p!==pokemonPath)assert.deepEqual(other.get(p),files.get(p),p);
 // Both pins are valid independently, but source staging must not swap them.
 const swap=new Map(files);
 swap.set(pokemonPath,other.get(pokemonPath));
 assert(supportsCustomSourceMove(swap,'pokeemerald'));
 assert.throws(()=>applyCustomSourceMove(files,swap,{engine:'pokeemerald',customSourceMove:CUSTOM_MOVE_TEMPLATE}),/pinned/);
}
const ui=sourceWorkshop(api);
await ui.attach(files,'Expansion');
$('#sourceToolsToggle').click();$('[data-source-tab="newMove"]').click();
$('#customMovePower').value=0;
$('#customMoveSave').click();
assert.equal(errors.length,1);
assert.equal(project.sourceEngine.customSourceMove,undefined);
$('#customMovePower').value=40;
$('#customMoveSave').click();
assert.deepEqual(project.sourceEngine.customSourceMove,CUSTOM_MOVE_TEMPLATE);
project=JSON.parse(JSON.stringify(project));
const reopened=sourceWorkshop(api);
await reopened.open('newMove');
assert.match($('#sourceContent').textContent,/Queued for build: Stone Tap/);
await reopened.open('build');
$('#sourceExport').click();
for(let i=0;!saved&&i<120;i++)await new Promise(r=>setTimeout(r,20));
assert(saved,errors.map(String).join('\n'));
assert.equal(saved.name,'PokeBacon_pokeemerald_Source.zip');
const zip=await readSourceZip(await saved.blob.arrayBuffer());
const out=zip instanceof Map?zip:new Map(zip);
const native={
 'include/constants/moves.h':'d0668c33a6fa6e13ab61016150b713141ea2a001398a945c6c9b9d5604aab285',
 'src/battle_message.c':'951486ce059598318de6488cc07a1a237d6f5724326ae58d994f16b6fe6da96d',
 'src/data/moves_info.h':'952ca2a7762041871c9cf2275c7f5e5623ee43eb86635574d18d662c6e3d94f1',
 'src/data/pokemon/level_up_learnsets/gen_9.h':'900882b4146bbc331d96d62301431f32389a2a76abc63c73aec70408237bb387',
};
for(const [p,digest] of Object.entries(native)){
 assert.equal(createHash('sha256').update(out.get(p)).digest('hex'),digest,p);
 assert.deepEqual(files.get(p),new Uint8Array(fs.readFileSync(path.join(engine,p))));
}
const report=JSON.parse(new TextDecoder().decode(out.get('studio/source-report.json')));
assert.deepEqual(report.changes.map(c=>c.path).sort(),Object.keys(native).sort());
assert.equal(report.customMove.slot,'MOVE_PB_STONE_TAP');
assert.equal(report.customMove.accuracy,100);
assert.equal(report.customMove.category,'PHYSICAL');
assert.equal(report.customMove.contact,true);
assert.deepEqual(JSON.parse(new TextDecoder().decode(out.get('studio/editor-project.pokebacon.json'))).sourceEngine.customSourceMove,CUSTOM_MOVE_TEMPLATE);
await reopened.open('newMove');
$('#customMoveName').value='Ash Claw'; $('#customMoveType').value='FIRE';
$('#customMovePP').value=12; $('#customMovePower').value=70; $('#customMoveAnimation').value='Scratch';
$('#customMoveAccuracy').value=75; $('#customMoveCategory').value='SPECIAL'; $('#customMoveContact').checked=false;
$('#customMoveSave').click();
assert.deepEqual(project.sourceEngine.customSourceMove,{name:'Ash Claw',type:'FIRE',power:70,pp:12,animation:'Scratch',accuracy:75,category:'SPECIAL',contact:false});
const custom=applyCustomSourceMove(files,files,project.sourceEngine);
assert.match(new TextDecoder().decode(custom.get('src/data/moves_info.h')),/MOVE_PB_STONE_TAP\][\s\S]+\.name = COMPOUND_STRING\("Ash Claw"\),[\s\S]+\.type = TYPE_FIRE,[\s\S]+\.power = 70,[\s\S]+\.pp = 12,[\s\S]+\.battleAnimScript = gBattleAnimMove_Scratch,/);
await reopened.open('newMove');
assert.equal($('#customMoveAccuracy').value,'75');
assert.equal($('#customMoveCategory').value,'SPECIAL');
assert.equal($('#customMoveContact').checked,false);
assert.match(new TextDecoder().decode(custom.get('src/data/moves_info.h')),/MOVE_PB_STONE_TAP\][\s\S]+\.accuracy = 75,[\s\S]+\.category = DAMAGE_CATEGORY_SPECIAL,[\s\S]+\.makesContact = FALSE,/);
saved=null;
await reopened.open('build');
$('#sourceExport').click();
for(let i=0;!saved&&i<120;i++)await new Promise(r=>setTimeout(r,20));
assert(saved,errors.map(String).join('\n'));
const variant=await readSourceZip(await saved.blob.arrayBuffer());
for(const p of Object.keys(native))assert.deepEqual(variant.get(p),custom.get(p),p);
const variantReport=JSON.parse(new TextDecoder().decode(variant.get('studio/source-report.json'))).customMove;
assert.equal(variantReport.accuracy,75);
assert.equal(variantReport.category,'SPECIAL');
assert.equal(variantReport.contact,false);
await reopened.open('newMove');
const extra=['include/constants/abilities.h','src/data/abilities.h',EMERALD_ABILITY_PATH,...SOURCE_MOVE_EFFECT_RUNTIME.map(r=>r[0])];
const all=new Map([...files,...extra.map(p=>[p,new Uint8Array(fs.readFileSync(path.join(engine,p)))])]);
const combined=structuredClone(project);
combined.abilityStudio={abilities:[{id:'custom-test',name:'Tidal Coat',rules:[{
 when:'damage_calculation',condition:'contact_water',effect:'damage_multiplier',target:'self',parameter:'incoming',value:50
}]}]};
combined.sourceEngine.customSourceAbility={recipeId:'custom-test',species:'Bulbasaur',description:'Softens incoming blows.'};
combined.sourceEngine.moveEffects=[{move:'MOVE_SCRATCH',rules:[{condition:'hit',effect:'confuse',chance:100}]}];
const hasEffects=sourceMoveEffectMoves(all,'pokeemerald').length>0;
if(!hasEffects){
 assert.throws(()=>prepareSourceExport(all,combined.sourceEngine,combined),/Native move effects are locked/);
 delete combined.sourceEngine.moveEffects;
}
const together=prepareSourceExport(all,combined.sourceEngine,combined);
const table=new TextDecoder().decode(together.files.get('src/data/moves_info.h'));
if(hasEffects)assert.match(table,/\[MOVE_SCRATCH\] =\s*\{\s*\.additionalEffects[\s\S]*?MOVE_EFFECT_CONFUSION/);
assert.match(table,/\[MOVE_PB_STONE_TAP\][\s\S]+COMPOUND_STRING\("Ash Claw"\),[\s\S]+COMPOUND_STRING\("Strikes the foe."\)/);
assert.equal(together.report.customAbility.species,'Bulbasaur');
assert.equal(together.report.customMove.learner,'Bulbasaur');
// Alternate learner proof: default battle profile, no other create settings changed.
$('#customMovePower').value=40; $('#customMovePP').value=20;
$('#customMoveAccuracy').value=100; $('#customMoveCategory').value='PHYSICAL'; $('#customMoveContact').checked=true;
$('#customMoveLearner').value='Charmander'; $('#customMoveLevel').value=7;
$('#customMoveSave').click();
const rev=JSON.parse(JSON.stringify(project));
project=rev;
const reloaded=sourceWorkshop(api);
await reloaded.open('newMove');
assert.equal($('#customMoveLearner').value,'Charmander');
assert.equal($('#customMoveLevel').value,'7');
saved=null;
await reloaded.open('build');
$('#sourceExport').click();
for(let i=0;!saved&&i<120;i++)await new Promise(r=>setTimeout(r,20));
assert(saved,errors.map(String).join('\n'));
const starterZip=await readSourceZip(await saved.blob.arrayBuffer());
const starterReport=JSON.parse(new TextDecoder().decode(starterZip.get('studio/source-report.json'))).customMove;
assert.equal(starterReport.learner,'Charmander');
assert.equal(starterReport.level,7);
const learnsetPath='src/data/pokemon/level_up_learnsets/gen_9.h';
const originalLearnset=new TextDecoder().decode(files.get(learnsetPath));
const actualLearnset=new TextDecoder().decode(starterZip.get(learnsetPath));
const insertion='    LEVEL_UP_MOVE( 7, MOVE_PB_STONE_TAP),\n';
assert.match(actualLearnset,/sCharmanderLevelUpLearnset\[\] = \{[\s\S]+?MOVE_EMBER\),\n    LEVEL_UP_MOVE\( 7, MOVE_PB_STONE_TAP\),\n    LEVEL_UP_MOVE\( 8, MOVE_SMOKESCREEN/);
assert.equal(actualLearnset.replace(insertion,''),originalLearnset);
if(process.env.PB_NATIVE_STARTER_FIXTURE)for(const p of Object.keys(native)){
 assert.deepEqual(starterZip.get(p),new Uint8Array(fs.readFileSync(path.join(process.env.PB_NATIVE_STARTER_FIXTURE,p))),p);
}
for(const [learner,level,preceding,following] of [
 ['Squirtle',6,'MOVE_WITHDRAW','MOVE_RAPID_SPIN'],
 ['Charmander',1,'MOVE_GROWL','MOVE_EMBER'],
 ['Squirtle',100,null,'LEVEL_UP_END'],
]){
 const b={...CUSTOM_MOVE_TEMPLATE,learner,level};
 const set=new TextDecoder().decode(applyCustomSourceMove(files,files,{engine:'pokeemerald',customSourceMove:b}).get(learnsetPath));
 const m=set.split('s'+learner+'LevelUpLearnset[] = {\n')[1].split('\n};')[0].split('\n');
 const n=m.findIndex(l=>l.includes('MOVE_PB_STONE_TAP'));
 assert(n>=1);
 if(preceding)assert(m[n-1].includes(preceding));
 assert(m[n+1].includes(following));
 assert.equal(set.replace('    LEVEL_UP_MOVE('+String(level).padStart(2,' ')+', MOVE_PB_STONE_TAP),\n',''),originalLearnset);
}
await reloaded.open('newMove');
const rule=(row,field)=>$(`#customMoveRules [data-row="${row}"][data-field="${field}"]`);
$('#customMoveAddRule').click();
rule(0,'effect').value='confuse';rule(0,'chance').value='100';
$('#customMoveAddRule').click();
rule(1,'condition').value='raised';rule(1,'chance').value='0';
$('#customMoveSave').click();
assert.match(String(errors.pop()),/chance from 1 to 100/);
assert.equal(project.sourceEngine.customSourceMove.rules,undefined);
rule(1,'chance').value='100';
$('[data-earlier="1"]').click();
$('#customMoveAddRule').click();
assert($('#customMoveAddRule').disabled);
$('[data-delete="2"]').click();
$('#customMoveSave').click();
const rules=[{condition:'raised',effect:'burn',chance:100},{condition:'hit',effect:'confuse',chance:100}];
assert.deepEqual(project.sourceEngine.customSourceMove.rules,rules);
const bad=new Map(files), badPath='src/battle_set_effect.c', badBytes=files.get(badPath).slice();
badBytes[0]^=1;bad.set(badPath,badBytes);
assert.throws(()=>applyCustomSourceMove(files,bad,project.sourceEngine),/same reviewed Emerald Expansion battle runtime/);
assert.throws(()=>applyCustomSourceMove(bad,bad,project.sourceEngine),/same reviewed Emerald Expansion battle runtime/);
assert.throws(()=>validateCustomSourceMove({...project.sourceEngine,customSourceMove:{...project.sourceEngine.customSourceMove,rules:[]}}),/one to three/);
assert.throws(()=>validateCustomSourceMove({...project.sourceEngine,customSourceMove:{...project.sourceEngine.customSourceMove,rules:[{condition:'hit',effect:'__proto__',chance:10}]}}),/supported/);
project=JSON.parse(JSON.stringify(project));
project.sourceEngine.moveEffects=[{move:'MOVE_SCRATCH',rules:[{condition:'hit',effect:'flinch',chance:100}]}];
const ruleWorkshop=sourceWorkshop(api);
await ruleWorkshop.open('newMove');
assert.equal(rule(0,'condition').value,'raised');
assert.equal(rule(1,'effect').value,'confuse');
saved=null;
await ruleWorkshop.open('build');
$('#sourceExport').click();
for(let i=0;!saved&&i<120;i++)await new Promise(r=>setTimeout(r,20));
assert(saved,errors.map(String).join('\n'));
const rulesZip=await readSourceZip(await saved.blob.arrayBuffer());
const ruleReport=JSON.parse(new TextDecoder().decode(rulesZip.get('studio/source-report.json')));
assert.deepEqual(ruleReport.customMove.rules,rules);
const rows=new TextDecoder().decode(rulesZip.get('src/data/moves_info.h'));
assert.match(rows.split('[MOVE_PB_STONE_TAP]')[0],/\[MOVE_SCRATCH\] =\s*\{\s*\.additionalEffects[\s\S]+?MOVE_EFFECT_FLINCH/);
assert.match(rows.split('[MOVE_PB_STONE_TAP]')[1],/MOVE_EFFECT_BURN,\s*\.chance = 100,\s*\.onlyIfTargetRaisedStats = TRUE,\s*\}, \{\s*\.moveEffect = MOVE_EFFECT_CONFUSION/);
if(process.env.PB_NATIVE_NEW_MOVE_RULES_FIXTURE)for(const p of Object.keys(native)){
 assert.deepEqual(rulesZip.get(p),new Uint8Array(fs.readFileSync(path.join(process.env.PB_NATIVE_NEW_MOVE_RULES_FIXTURE,p))),p);
}
combined.sourceEngine.customSourceMove=project.sourceEngine.customSourceMove;
const rulesAndAbility=prepareSourceExport(all,combined.sourceEngine,combined);
assert.equal(rulesAndAbility.report.customAbility.species,'Bulbasaur');
assert.deepEqual(rulesAndAbility.report.customMove.rules,rules);
assert.equal(rulesAndAbility.report.moveEffects[0].move,'MOVE_SCRATCH');
await ruleWorkshop.open('newMove');
$('[data-delete="1"]').click();$('[data-delete="0"]').click();$('#customMoveSave').click();
assert.equal(project.sourceEngine.customSourceMove.rules,undefined);
$('#customMoveRemove').click();
assert.equal(project.sourceEngine.customSourceMove,undefined);
assert.equal(errors.length,1);
w.close();
console.log('PASS actual workshop: invalid guard, queue, reopen, ZIP export, four native-proof byte matches, alternate profile changes and reopen, exact alternate ZIP bytes, and remove.');
