import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {makeSourceSettings,prepareSourceExport,validateSourceSettings} from '../dist/source-project.js';
import {EMERALD_ABILITY_PATH} from '../dist/emerald-source-ability.js';
import {SOURCE_MOVE_EFFECT_RUNTIME,SOURCE_MOVE_TABLE} from '../dist/source-move-effects.js';
import {sourceText} from '../dist/source-archive.js';

const recipe={id:'fluffy-water',name:'Fluffy water filter',rules:[
 {when:'damage_calculation',condition:'contact',effect:'damage_multiplier',target:'self',parameter:'incoming',value:50},
 {when:'damage_calculation',condition:'water',effect:'damage_multiplier',target:'self',parameter:'incoming',value:150},
]};
const buildProject=()=>({abilityStudio:{abilities:[recipe]},sourceEngine:{
 ...makeSourceSettings('pokeemerald','source-'+'9'.repeat(64),'Both battle editors'),
 fluffyRecipe:recipe.id,moveEffects:[{move:'MOVE_SCRATCH',rules:[
  {condition:'hit',effect:'confuse',chance:100},{condition:'raised',effect:'burn',chance:60},
 ]}],
}});

test('source project preserves both kinds of battle authoring without conflating their bindings',()=>{
 const project=JSON.parse(JSON.stringify(buildProject()));
 validateSourceSettings(project.sourceEngine);
 assert.equal(project.sourceEngine.fluffyRecipe,recipe.id);
 assert.deepEqual(project.sourceEngine.moveEffects[0].rules.map(r=>r.effect),['confuse','burn']);
 assert.throws(()=>validateSourceSettings({...project.sourceEngine,fluffyRecipe:'../../bad'}),/ability binding/);
 assert.throws(()=>validateSourceSettings({...project.sourceEngine,moveEffects:[{move:'MOVE_SCRATCH',rules:[{condition:'always',effect:'burn',chance:5}]}]}),/supported move conditions/);
});

const root=process.env.PB_COMBINED_EXPANSION;
test('one export applies the native move and ability changes to separate source files',{skip:!root},()=>{
 const paths=['Makefile','src/main.c','data/layouts/layouts.json','include/global.h','include/config/battle.h',EMERALD_ABILITY_PATH,SOURCE_MOVE_TABLE,...SOURCE_MOVE_EFFECT_RUNTIME.map(r=>r[0])];
 const files=new Map(paths.map(p=>[p,new Uint8Array(fs.readFileSync(root+'/'+p))]));
 const project=JSON.parse(JSON.stringify(buildProject()));
 const before=new Map([...files].map(([p,b])=>[p,b.slice()]));
 const result=prepareSourceExport(files,project.sourceEngine,project);
 assert.deepEqual(result.report.changes.map(c=>c.path).sort(),[EMERALD_ABILITY_PATH,SOURCE_MOVE_TABLE].sort());
 assert.equal(result.report.ability.recipeId,recipe.id);
 assert.deepEqual(result.report.moveEffects,project.sourceEngine.moveEffects);
 const moves=sourceText(result.files.get(SOURCE_MOVE_TABLE));
 const scratch=moves.slice(moves.indexOf('[MOVE_SCRATCH] =')).split(/^    \[MOVE_/m)[0] || moves.slice(moves.indexOf('[MOVE_SCRATCH] ='),moves.indexOf('[MOVE_SCRATCH] =')+600);
 assert(scratch.indexOf('MOVE_EFFECT_CONFUSION')>=0);
 assert(scratch.indexOf('MOVE_EFFECT_BURN')>scratch.indexOf('MOVE_EFFECT_CONFUSION'));
 assert.match(sourceText(result.files.get(EMERALD_ABILITY_PATH)),/modifier = contact \? 3072 : 6144;/);
 assert.deepEqual(files,before);
 const noMove=prepareSourceExport(files,{...project.sourceEngine,moveEffects:[]},project);
 const noAbility=prepareSourceExport(files,{...project.sourceEngine,fluffyRecipe:undefined},project);
 assert.deepEqual(noMove.report.changes.map(c=>c.path),[EMERALD_ABILITY_PATH]);
 assert.deepEqual(noAbility.report.changes.map(c=>c.path),[SOURCE_MOVE_TABLE]);
});

test('an allocated ability, an optional Fluffy override and move rules coexist in a single source export',{skip:!root},()=>{
 const abilityPaths=['include/constants/abilities.h','src/data/abilities.h','src/data/pokemon/species_info/gen_1_families.h','include/config/species_enabled.h'];
 const paths=['Makefile','src/main.c','data/layouts/layouts.json','include/global.h','include/config/battle.h',EMERALD_ABILITY_PATH,SOURCE_MOVE_TABLE,...abilityPaths,...SOURCE_MOVE_EFFECT_RUNTIME.map(r=>r[0])];
 const files=new Map(paths.map(p=>[p,new Uint8Array(fs.readFileSync(root+'/'+p))]));
 const before=new Map([...files].map(([p,b])=>[p,b.slice()]));
 const project=buildProject();
 project.abilityStudio.abilities.push({...recipe,id:'brand-new',name:'Tidal Coat'});
 project.sourceEngine.customSourceAbility={recipeId:'brand-new',species:'Squirtle',description:'Softens incoming blows.'};
 const settings=JSON.parse(JSON.stringify(project.sourceEngine));
 const exported=prepareSourceExport(files,settings,project);
 assert.deepEqual(exported.report.changes.map(c=>c.path).sort(),[EMERALD_ABILITY_PATH,SOURCE_MOVE_TABLE,...abilityPaths.slice(0,3)].sort());
 assert.deepEqual(exported.report.customAbility,{slot:'ABILITY_POKEBACON_CUSTOM',...settings.customSourceAbility});
 assert.equal(exported.report.ability.recipeId,recipe.id);
 assert.deepEqual(exported.report.moveEffects,settings.moveEffects);
 const defender=sourceText(exported.files.get(EMERALD_ABILITY_PATH));
 assert.match(defender,/case ABILITY_FLUFFY:\s*\{\s*\/\/ PokeBacon:/);
 assert.match(defender,/case ABILITY_POKEBACON_CUSTOM:/);
 assert.deepEqual(files,before);
});
