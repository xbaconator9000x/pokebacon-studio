import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {compileEmeraldSpeciesCandidate,EMERALD_SPECIES_PIN} from '../../../dist/emerald-native-species-profile.candidate.js';

const [source,output,...flags]=process.argv.slice(2);
if(!source||!output||flags.some(f=>f!=='--build'))throw Error('Usage: node run.mjs <exact clean EE checkout> <separate output directory> [--build]');
const root=fs.realpathSync(source), dest=path.resolve(output), build=flags.includes('--build');
fs.mkdirSync(dest,{recursive:true});
const actualDest=fs.realpathSync(dest);
if(actualDest===root||actualDest.startsWith(root+path.sep)||root.startsWith(actualDest+path.sep))throw Error('Output must be separate from the original source checkout.');
const git=(root,args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8',maxBuffer:32*1024*1024});
const clean=dir=>{
 assert.equal(git(dir,['rev-parse','HEAD']).trim(),EMERALD_SPECIES_PIN,'Use exact reviewed Emerald Expansion source.');
 assert.equal(git(dir,['status','--porcelain','--untracked-files=no']).trim(),'','Tracked source must be pristine.');
};
clean(root);
if(build)clean(actualDest);
else if(fs.readdirSync(actualDest).length)throw Error('Generate-only output must be empty.');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'pb-native-ability-'));
const packPath=path.join(temp,'fictional-pack.json'),fixture=fileURLToPath(new URL('../fixture.mjs',import.meta.url));
try{
 execFileSync(process.execPath,[fixture,root,'--dry-run'],{env:{...process.env,PB_PACK_JSON:packPath},stdio:'inherit'});
 const files=new Map(git(root,['ls-files','-z']).split('\0').filter(Boolean).map(p=>[p,new Uint8Array(fs.readFileSync(path.join(root,p)))]));
 const pack=JSON.parse(fs.readFileSync(packPath));
 const audacity={name:'Audacity',description:'Sound moves are enhanced.',rules:[
  {when:'move_used',condition:'sound_attack',target:'self',effect:'change_move_type',value:1,parameter:'primary_type'},
  {when:'move_used',condition:'sound_attack',target:'self',effect:'skip_accuracy',value:1,parameter:''},
  {when:'move_used',condition:'sound_attack',target:'enemy',effect:'bypass_soundproof',value:1,parameter:''}]};
 const storm={key:'fixture:storm',name:'Storm Guard',description:'Weather and tough scales.',rules:[
  {when:'switch_in',condition:'always',target:'field',effect:'weather',value:5,parameter:'sandstorm'},
  {when:'turn_end',condition:'always',target:'self',effect:'stat_stage',value:2,parameter:'Sp. Defense'},
  {when:'damage_calculation',condition:'contact_dragon',target:'self',effect:'damage_multiplier',value:50,parameter:'incoming'}]};
 pack.species[0].abilityDesigns=[storm];pack.species[0].abilities.primary={custom:storm.key};
 const result=compileEmeraldSpeciesCandidate(files,pack,{original:files,starterAbility:{species:'Squirtle',recipe:audacity}});
 assert.deepEqual(result.customAbilities.map(a=>[a.key,a.id,a.bindings]),[['fixture:storm',321,[{species:'fixture:pbseed',slot:'primary'}]]]);
 assert.match(new TextDecoder().decode(result.changes.get('src/data/pokemon/species_info/gen_1_families.h')),/ABILITY_POKEBACON_CUSTOM, ABILITY_NONE, ABILITY_RAIN_DISH/);
 const write=(p,b)=>{const target=path.join(actualDest,p);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,b);};
 for(const [p,b]of result.changes)write(p,b);
 write('test/battle/ability/pokebacon_qa.c',fs.readFileSync(new URL('./pokebacon_qa.c',import.meta.url)));
 console.log(JSON.stringify({species:result.species,abilities:result.customAbilities,changed:result.changes.size}));
 if(build)execFileSync('make',['-j'+Math.max(1,Math.min(8,os.availableParallelism())), 'check','TESTS=PB54*','TEST_SRCS=test/test_runner.c test/test_runner_args.c test/test_runner_battle.c test/test_test_runner.c test/battle/ability/pokebacon_qa.c'],{cwd:actualDest,stdio:'inherit'});
 else console.log('PASS generated native acceptance overlay; run with --build on a clean isolated checkout for actual battle execution.');
} finally {fs.rmSync(temp,{recursive:true,force:true});}
