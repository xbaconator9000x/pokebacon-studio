import fs from 'node:fs';import path from 'node:path';import {execFileSync} from 'node:child_process';
import {PROFILE_FILES,compileEmeraldSpeciesCandidate} from '../../dist/emerald-native-species-profile.candidate.js';
import {applySpeciesPack,exportSpeciesPack,speciesPackJSON} from '../../dist/species-pack.js';
const root=process.argv[2];if(!root)throw Error('Usage: node fixture.mjs <pristine exact source checkout>');
const files=new Map(Object.keys(PROFILE_FILES).map(p=>[p,new Uint8Array(fs.readFileSync(path.join(root,p)))]));
const icon=fs.readFileSync(path.join(root,'graphics/pokemon/icon_palettes/pal0.pal'),'utf8').trim().split(/\r?\n/).slice(3).map(l=>'#'+l.trim().split(/\s+/).map(n=>Number(n).toString(16).padStart(2,'0')).join(''));
const colors=['#000000','#284858','#77b898','#d0e0a8','#e8b050',...Array(11).fill('#000000')],shiny=['#000000','#483858','#a888c8','#e0c8e8','#e8b050',...Array(11).fill('#000000')];
const shape=(w,h,r,shift=0)=>Array.from({length:w*h},(_,i)=>{const x=i%w-w/2,y=(i/w|0)-h/2+shift;return (x*x+y*y<r*r)?(x*x+y*y>(r-1)*(r-1)?1:y<-r/3?3:2):0;});
const art=(w,h,count,r,n=colors,s=shiny)=>({width:w,height:h,normal:n,shiny:s,frames:Array.from({length:count},(_,i)=>shape(w,h,r,i%2))});
const make=(name,key,kind,parent,level)=>({key,name,kind,...(parent?{parent}:{}),types:['grass'],stats:{hp:50+level,attack:40+level,defense:55+level,speed:40+level,specialAttack:50+level,specialDefense:50+level},abilities:{primary:'Overgrow',secondary:null,hidden:'Chlorophyll'},learnsets:{levelUp:[{level:1,move:'Tackle'},{level:2,move:'Vine Whip'}],tm:['Protect'],hm:['Cut'],tutor:['Swift'],egg:['Growl']},evolutions:level?[]:[{method:'level',level:6,target:'fixture:pbloom'}],breeding:{eggGroups:['Grass'],genderRatio:50,eggCycles:20,hatchSpecies:'fixture:pbseed'},dex:{category:'Test Seed',entry:'A fictional seed used to test portable Pokemon.',heightDm:5+level,weightHg:72+level},catchRate:200,baseExperience:64,friendship:70,growthRate:'Medium Fast',evYield:{hp:1,attack:0,defense:0,speed:0,specialAttack:0,specialDefense:0},heldItems:[],art:{front:art(64,64,2,18+level/4),back:art(64,64,1,18+level/4),icon:art(32,32,2,9,icon,icon),follower:art(32,32,6,9)}});
const pack={format:'pokebacon-species-pack',version:1,species:[make('PB Seed','fixture:pbseed','new',null,0),make('PB Bloom','fixture:pbloom','evolution','fixture:pbseed',20)]};
const project={assets:[],maps:[],spriteStudio:{version:1,groups:[],palettes:[],drafts:{}}};
applySpeciesPack(project,JSON.parse(speciesPackJSON(pack)));const exported=exportSpeciesPack(project.spriteStudio.groups);
const compiled=compileEmeraldSpeciesCandidate(files,exported);
if(process.env.PB_PACK_JSON)fs.writeFileSync(process.env.PB_PACK_JSON,speciesPackJSON(exported));
if(!process.argv.includes("--dry-run"))for(const[p,b]of compiled.changes){const dest=path.join(process.env.PB_OUTPUT_DIR||root,p);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,b);}
if(process.argv.includes('--self-test')){
 const {default:assert}=await import('node:assert/strict');
 for(const [label,change,pattern] of [
  ['missing stats',p=>delete p.species[0].stats.hp,/Missing complete stats/],
  ['bad ability',p=>p.species[0].abilities.primary='Unsigned nonsense',/Unknown native reference/],
  ['bad palette',p=>p.species[0].art.back.normal[1]='#ffffff',/share normal and shiny/],
  ['bad evolution',p=>p.species[0].evolutions[0].method='trade',/Unsupported or invalid level evolution/],
  ['custom shiny icon',p=>p.species[0].art.icon.shiny[2]='#000000',/shared icon palette/],
  ['unsupported regional dex',p=>p.species[0].dex.regionalNumber=1,/regional order/],
  ['unknown TM mapping',p=>p.species[0].learnsets.tm=['Tackle'],/Not a native tm/],
  ['held item mutation',p=>p.species[0].heldItems=[{item:'Potion',chance:10}],/Held-item odds/],
 ]){const altered=structuredClone(exported);change(altered);assert.throws(()=>compileEmeraldSpeciesCandidate(files,altered),pattern,label);}
 for(const file of Object.keys(PROFILE_FILES)){const altered=new Map(files),b=altered.get(file).slice();b[0]^=1;altered.set(file,b);assert.throws(()=>compileEmeraldSpeciesCandidate(altered,exported),/Reviewed Emerald source differs/);}
 const order=new TextDecoder().decode(compiled.changes.get('src/data/pokemon/pokedex_orders.h'));
 for(const symbol of ['NATIONAL_DEX_PB_FIXTURE_PBSEED','NATIONAL_DEX_PB_FIXTURE_PBLOOM'])assert.equal(order.split(symbol).length-1,3);
 assert.equal(compiled.species[0].slot,1573);assert.equal(compiled.species[1].dex,1027);
 console.log('PASS candidate + 8 malformed packages + '+Object.keys(PROFILE_FILES).length+' per-file drift cases');
}
if(process.argv.includes('--source-export')){
 const {default:assert}=await import('node:assert/strict');
 const {importSourceEntries,prepareSourceExport}=await import('../../dist/source-project.js');
 const entries=new Map(execFileSync('git',['-C',root,'ls-files','-z'],{maxBuffer:32*1024*1024}).toString().split('\0').filter(Boolean).map(p=>[p,new Uint8Array(fs.readFileSync(path.join(root,p)))]));
 const imported=await importSourceEntries(entries,'Reviewed Emerald Expansion fixture'),settings=imported.settings;
 project.sourceEngine=settings;
 const before=prepareSourceExport(imported.files,settings,project);
 assert.equal(before.report.nativeSpecies,undefined);assert.ok(before.report.notes.some(n=>n.includes('project only')));
 settings.nativeSpecies={keys:exported.species.map(s=>s.key),confirmedNewGame:true};
 const reopened=JSON.parse(JSON.stringify(project)),out=prepareSourceExport(imported.files,reopened.sourceEngine,reopened);
 assert.deepEqual(out.report.nativeSpecies.species,compiled.species);
 assert.equal(out.report.nativeSpecies.freshGameOnly,true);
 for(const [path,b] of compiled.changes)assert.deepEqual(out.files.get(path),b,path);
 assert.ok(!out.report.notes.some(n=>n.includes('project only')));
 assert.throws(()=>prepareSourceExport(imported.files,{...settings,nativeSpecies:{keys:['fixture:absent'],confirmedNewGame:true}},project),/missing or has unfinished/);
 assert.throws(()=>prepareSourceExport(imported.files,{...settings,nativeSpecies:{keys:settings.nativeSpecies.keys,confirmedNewGame:false}},project),/Invalid native Pokémon selection/);
 assert.equal(imported.files.has('graphics/pokemon/pb_fixture_pbseed/anim_front.png'),false);
 console.log('PASS full source import '+imported.files.size+' files, project reopening, unselected warning, selected source ZIP entries byte-identical to native-tested output, fresh-save guard and missing selection rejection');
 if(process.env.PB_EXPORT_DIR){for(const [p,b] of out.files){const dest=path.join(process.env.PB_EXPORT_DIR,p);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,b);}}
}
console.log(JSON.stringify({species:compiled.species,changed:compiled.changes.size,limitations:compiled.limitations}));
