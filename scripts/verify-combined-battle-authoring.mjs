import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {importSourceEntries,prepareSourceExport} from '../dist/gba-source-project.js';
import {keepSource,sourceText} from '../dist/source-archive.js';

const [source,output]=process.argv.slice(2).map(p=>path.resolve(p));
assert(source && output && source!==output,'Supply clean reviewed source and separate disposable output directories.');
const head=execFileSync('git',['-C',source,'rev-parse','HEAD'],{encoding:'utf8'}).trim();
assert.equal(head,'79dd436920845ebc145577649de624f65298c209');
assert.equal(execFileSync('git',['-C',source,'status','--porcelain','--untracked-files=no'],{encoding:'utf8'}),'');
const paths=execFileSync('git',['-C',source,'ls-files','-z'],{encoding:'utf8',maxBuffer:8*1024*1024}).split('\0').filter(p=>p&&keepSource(p));
const files=new Map(paths.map(p=>[p,new Uint8Array(fs.readFileSync(path.join(source,p)))]));
const {files:original,settings}=await importSourceEntries(files,'Reviewed Emerald Expansion 1.17.2');
const recipe={id:'rain-shell',name:'Rain Shell',rules:[
 {when:'switch_in',condition:'always',target:'field',effect:'weather',parameter:'rain',value:5},
 {when:'damage_calculation',condition:'contact',effect:'damage_multiplier',target:'self',parameter:'incoming',value:50},
]};
const project={abilityStudio:{abilities:[recipe]},sourceEngine:{
 ...settings,
 customSourceMove:{name:'Ash Claw',type:'FIRE',power:40,pp:20,animation:'Scratch',learner:'Charmander',level:7,rules:[{condition:'raised',effect:'burn',chance:100},{condition:'hit',effect:'confuse',chance:100}]},
 moveEffects:[{move:'MOVE_SCRATCH',rules:[{condition:'hit',effect:'flinch',chance:100}]}],
 customSourceAbility:{recipeId:recipe.id,species:'Squirtle',description:'Sets rain on switch-in.'},
 heldForms:[{pair:'dialga',item:'ITEM_PB_SNAG'}],
}};
const reopened=JSON.parse(JSON.stringify(project));
const result=prepareSourceExport(original,reopened.sourceEngine,reopened);
assert.equal(result.report.customMove.slot,'MOVE_PB_STONE_TAP');
assert.equal(result.report.customAbility.slot,'ABILITY_POKEBACON_CUSTOM');
assert.deepEqual(result.report.heldForms,reopened.sourceEngine.heldForms);
assert.deepEqual(result.report.moveEffects,reopened.sourceEngine.moveEffects);
assert.match(sourceText(result.files.get('src/data/moves_info.h')),/MOVE_PB_STONE_TAP/);
assert.match(sourceText(result.files.get('src/data/pokemon/form_change_tables.h')),/FORM_CHANGE_ITEM_HOLD, SPECIES_DIALGA_ORIGIN, ITEM_PB_SNAG/);
for(const change of result.report.changes){
 const p=change.path,target=path.join(output,p);
 assert(target.startsWith(output+path.sep));
 if(original.has(p))assert.deepEqual(new Uint8Array(fs.readFileSync(target)),original.get(p),'Output must be pristine: '+p);
 else assert(!fs.existsSync(target),'Unexpected pre-existing output: '+p);
}
for(const change of result.report.changes){
 const p=change.path,target=path.join(output,p);
 fs.mkdirSync(path.dirname(target),{recursive:true});
 fs.writeFileSync(target,result.files.get(p));
}
console.log(JSON.stringify({sourceCommit:head,imported:original.size,changes:result.report.changes.map(c=>c.path),move:result.report.customMove.slot,ability:result.report.customAbility.slot,held:result.report.heldForms},null,2));
