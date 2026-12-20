import fs from 'node:fs';
import {session,assert} from './qa-harness.mjs';
import {sourceWorkshop} from '../dist/source-ui.js';
import {EMERALD_ABILITY_PATH} from '../dist/emerald-source-ability.js';
import {readSourceZip,sourceText} from '../dist/source-archive.js';

const root=process.env.PB_ABILITY_EXPANSION;
if(!root)throw Error('Set PB_ABILITY_EXPANSION to the pinned Expansion checkout.');
const paths=['Makefile','src/main.c','data/layouts/layouts.json','include/global.h','include/config/battle.h','include/constants/abilities.h','src/data/abilities.h','src/data/pokemon/species_info/gen_1_families.h','include/config/species_enabled.h',EMERALD_ABILITY_PATH];
const files=new Map(paths.map(p=>[p,new Uint8Array(fs.readFileSync(root+'/'+p))]));
const s=await session({},true),{$,w}=s;
globalThis.document=w.document;
const shelf=new Map(),errors=[],exports=[];
let project=s.qa.state.project;
const api={project:()=>project,session:()=>null,esc:v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;'),
 modal(t,h){$('#dialogBody').innerHTML=h;},change:fn=>fn(),refresh(){},
 readSource:async id=>shelf.get(id),writeSource:async r=>shelf.set(r.id,r),error:e=>errors.push(e),
 toast(){},pickROM(){},sprites:()=>({open(){}}),music:()=>({open(){}}),save:async blob=>exports.push(blob)};
const r=(condition,value)=>({when:'damage_calculation',condition,value,effect:'damage_multiplier',parameter:'incoming',target:'self'});
project.abilityStudio={version:1,nativeIds:{},abilities:[{id:'custom',name:'Custom Fluffy',rules:[r('contact',50),r('water',50)]}]};
const ui=sourceWorkshop(api);
try{
 await ui.attach(files,'Expansion.zip');
 const tab=w.document.querySelector('[data-source-tab="abilities"]');
 assert(tab,'The pinned source exposes the verified Ability rules tab');
 tab.click();
 $('#sourceFluffyRecipe').value='0';$('#sourceFluffyRecipe').onchange();
 assert.match($('#sourceAbilityPreview').textContent,/Water: 50% ranged \/ 25% contact/);
 $('#sourceBindFluffy').onclick();
 assert.equal(project.sourceEngine.fluffyRecipe,'custom');
 $('#sourceCustomSpecies').value='Squirtle';
 $('#sourceCustomDescription').value='Softens incoming blows.';
 $('#sourceBindCustomAbility').onclick();
 assert.deepEqual(project.sourceEngine.customSourceAbility,{recipeId:'custom',species:'Squirtle',description:'Softens incoming blows.'});
 project=JSON.parse(JSON.stringify(project));
 const reopened=sourceWorkshop(api);
 await reopened.open('abilities');
 assert.equal($('#sourceFluffyRecipe').value,'0');
 await reopened.open('build');
 assert.match($('#sourceContent').textContent,/src\/battle_util\.c/);
 globalThis.fetch=async p=>{assert.equal(p,'./native-source/build-source-project.py');return new Response('# test build helper');};
 await $('#sourceExport').onclick();
 assert.deepEqual(errors,[]);
 assert.equal(exports.length,1);
 const entries=await readSourceZip(await exports[0].arrayBuffer());
 assert.match(sourceText(entries.get(EMERALD_ABILITY_PATH)),/modifier = contact \? 1024 : 2048;/);
 assert.match(sourceText(entries.get('src/data/abilities.h')),/ABILITY_POKEBACON_CUSTOM/);
 await reopened.open('abilities');
 assert.equal($('#sourceCustomSpecies').value,'Squirtle');
 $('#sourceClearCustomAbility').onclick();
 assert.equal(project.sourceEngine.customSourceAbility,undefined);
 $('#sourceClearFluffy').onclick();
 assert.equal(project.sourceEngine.fluffyRecipe,undefined);
 console.log('PASS Ability rules tab, preview, queue, project reopen, exported ZIP and clear.');
}finally{await s.close();}
