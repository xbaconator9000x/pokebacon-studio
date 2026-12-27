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
if(process.argv.includes('--portable-ability')){
 const {default:assert}=await import('node:assert/strict');
 const {sourceText,sourceBytes}=await import('../../dist/source-archive.js');
 const {prepareSourceExport,makeSourceSettings}=await import('../../dist/source-project.js');
 const {nativeBuildProblem}=await import('../../dist/reviewed-native-build.js');
 const paths=['Makefile','src/main.c','data/layouts/layouts.json','include/global.h','include/config/battle.h','include/constants/pokemon.h','src/battle_util.c','src/battle_main.c','include/constants/abilities.h','src/data/abilities.h','src/data/pokemon/species_info/gen_1_families.h','include/config/species_enabled.h'];
 for(const p of paths)files.set(p,new Uint8Array(fs.readFileSync(path.join(root,p))));
 const draft=structuredClone(exported);
 const rule=(effect,parameter,target)=>({when:'move_used',condition:'sound_attack',effect,parameter,value:1,target});
 const sound={key:'fixture:resonance',name:'Resonant',description:'Sound cuts through.',rules:[rule('change_move_type','primary_type','self'),rule('skip_accuracy','','self'),rule('bypass_soundproof','','enemy')]};
 draft.species[0].abilityDesigns=[sound];draft.species[0].abilities.primary={custom:sound.key};
 draft.species[1].abilityDesigns=[structuredClone(sound)];draft.species[1].abilities.secondary={custom:sound.key};draft.species[1].abilities.hidden={custom:sound.key};
 const reopen={assets:[],maps:[],spriteStudio:{version:1,groups:[],palettes:[],drafts:{}}};
 applySpeciesPack(reopen,JSON.parse(speciesPackJSON(draft)));
 const reopened=JSON.parse(JSON.stringify(reopen)), roundtrip=exportSpeciesPack(reopened.spriteStudio.groups);
 assert.deepEqual(roundtrip.species[0].abilities.primary,{custom:sound.key});
 assert.deepEqual(roundtrip.species[1].abilityDesigns[0].rules,JSON.parse(speciesPackJSON(draft)).species[1].abilityDesigns[0].rules);
 const settings=makeSourceSettings('pokeemerald','source-'+'a'.repeat(64),'Reviewed');
 settings.nativeSpecies={keys:draft.species.map(r=>r.key),confirmedNewGame:true};
 const out=prepareSourceExport(files,settings,{...reopened,sourceEngine:settings});
 const read=(f,p)=>sourceText(f.get(p));
 const symbol='ABILITY_POKEBACON_CUSTOM';
 assert.deepEqual(out.report.nativeSpecies.customAbility,{key:sound.key,name:sound.name,symbol,bindings:[{species:'fixture:pbseed',slot:'primary'},{species:'fixture:pbloom',slot:'secondary'},{species:'fixture:pbloom',slot:'hidden'}]});
 const sp=read(out.files,'src/data/pokemon/species_info.h');
 assert.match(sp,/\.abilities = \{ ABILITY_POKEBACON_CUSTOM, ABILITY_NONE, ABILITY_CHLOROPHYLL \}/);
 assert.match(sp,/\.abilities = \{ ABILITY_OVERGROW, ABILITY_POKEBACON_CUSTOM, ABILITY_POKEBACON_CUSTOM \}/);
 for(const p of ['src/battle_main.c','src/battle_util.c','src/data/abilities.h','include/constants/abilities.h'])assert.match(read(out.files,p),new RegExp(symbol));
 assert.match(read(out.files,'src/data/abilities.h'),/\.name = _\("Resonant"\)/);
 assert.equal(read(out.files,'src/data/pokemon/species_info/gen_1_families.h'),read(files,'src/data/pokemon/species_info/gen_1_families.h'));
 const changed=fn=>{const p=structuredClone(draft);fn(p);return p;};
 const generate=p=>compileEmeraldSpeciesCandidate(files,p);
 assert.throws(()=>generate(changed(p=>delete p.species[1].abilityDesigns)),/recipe not embedded/);
 assert.throws(()=>generate(changed(p=>p.species[1].abilityDesigns[0].description='Different.')),/Conflicting portable ability recipe/);
 const forge={key:'fixture:forge',name:'Forge Skin',description:'Softens contact.',rules:[
  {when:'damage_calculation',condition:'contact',effect:'damage_multiplier',value:50,parameter:'incoming',target:'self'},
  {when:'switch_in',condition:'always',effect:'weather',value:5,parameter:'bright_sunlight',target:'field'},
  {...rule('skip_accuracy','','self'),condition:'non_sound_attack'},
  {...rule('change_move_type','fire','self'),condition:'non_sound_attack'},
 ]};
 const multiDraft=changed(p=>{
   p.species[0].abilityDesigns.push(forge);p.species[0].abilities.secondary={custom:forge.key};
   p.species[1].abilityDesigns.push(structuredClone(forge));p.species[1].abilities.hidden={custom:forge.key};
 });
 const fresh=()=>({assets:[],maps:[],spriteStudio:{version:1,groups:[],palettes:[],drafts:{}}});
 const both=fresh();applySpeciesPack(both,JSON.parse(speciesPackJSON(multiDraft)));
 const starter={recipeId:'weather-host',species:'Squirtle',description:'Sets rain.'};
 const starterRules=[{...forge.rules[1],parameter:'rain'}];
 both.abilityStudio={abilities:[{id:starter.recipeId,name:'Rain Signal',rules:starterRules}]};
 const restored=JSON.parse(JSON.stringify(both));
 const run=(settings,b=restored)=>prepareSourceExport(files,settings,b);
 const merged=run({...settings,customSourceAbility:starter});
 assert.deepEqual(merged.report.nativeSpecies.customAbilities.map(({key,id,bindings})=>({key,id,bindings})),[
  {key:'fixture:forge',id:321,bindings:[{species:'fixture:pbseed',slot:'secondary'},{species:'fixture:pbloom',slot:'hidden'}]},
  {key:'fixture:resonance',id:322,bindings:[{species:'fixture:pbseed',slot:'primary'},{species:'fixture:pbloom',slot:'secondary'}]},
 ]);
 const mergedUtil=read(merged.files,'src/battle_util.c');
 assert.match(mergedUtil,/case ABILITY_POKEBACON_CUSTOM:\n        case ABILITY_DRIZZLE:/);
 assert.match(mergedUtil,/case ABILITY_POKEBACON_CUSTOM_2:\n        case ABILITY_DROUGHT:/);
 assert.match(mergedUtil,/case ABILITY_POKEBACON_CUSTOM_2:\n    \{/);
 assert.match(mergedUtil,/abilities\[battlerAtk\] == ABILITY_POKEBACON_CUSTOM_2 && !IsSoundMove/);
 assert.match(mergedUtil,/abilities\[battlerAtk\] == ABILITY_POKEBACON_CUSTOM_3 && IsSoundMove/);
 assert.match(mergedUtil,/ability = cv->abilities\[battlerAtk\];/);
 assert.match(mergedUtil,/abilities\[ctx->battlerAtk\] == ABILITY_POKEBACON_CUSTOM_3 && IsSoundMove/);
 assert.doesNotMatch(mergedUtil,/abilities\[ctx->battlerAtk\] == ABILITY_POKEBACON_CUSTOM_2/);
 const mergedMain=read(merged.files,'src/battle_main.c');
 assert.match(mergedMain,/ability == ABILITY_POKEBACON_CUSTOM_2 && !IsSoundMove[^\n]*\n +return TYPE_FIRE;/);
 assert.match(mergedMain,/ability == ABILITY_POKEBACON_CUSTOM_3 && IsSoundMove[^\n]*\n +return types\[0\];/);
 assert.match(read(merged.files,'src/data/pokemon/species_info/gen_1_families.h'),/ABILITY_POKEBACON_CUSTOM, ABILITY_NONE, ABILITY_RAIN_DISH/);
 const checkRows=read(merged.files,'src/data/pokemon/species_info.h');
 assert.match(checkRows,/abilities = \{ ABILITY_POKEBACON_CUSTOM_3, ABILITY_POKEBACON_CUSTOM_2, ABILITY_CHLOROPHYLL \}/);
 assert.match(checkRows,/abilities = \{ ABILITY_OVERGROW, ABILITY_POKEBACON_CUSTOM_3, ABILITY_POKEBACON_CUSTOM_2 \}/);
 const reversed=run({...settings,nativeSpecies:{...settings.nativeSpecies,keys:[...settings.nativeSpecies.keys].reverse()},customSourceAbility:starter});
 for(const file of ['include/constants/abilities.h','src/data/abilities.h','src/battle_main.c','src/battle_util.c'])assert.deepEqual(merged.files.get(file),reversed.files.get(file));
 const noStarter=run(settings);
 assert.deepEqual(noStarter.report.nativeSpecies.customAbilities.map(a=>[a.key,a.id]),[['fixture:forge',320],['fixture:resonance',321]]);
 const collision=new Map(files);collision.set('src/data/abilities.h',sourceBytes(read(files,'src/data/abilities.h')+'\n// prior symbol / drift'));
 assert.throws(()=>compileEmeraldSpeciesCandidate(collision,multiDraft),/exact reviewed/);
 assert.ok(!read(files,'src/battle_util.c').includes(symbol));
 if(process.env.PB_MULTI_ABILITY_OUTPUT)for(const[p,b]of merged.files)if(b!==files.get(p)){
   const dest=path.join(process.env.PB_MULTI_ABILITY_OUTPUT,p);
   fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,b);
 }
 console.log('PASS distinct portable recipes coexist with native starter ability; deterministic IDs and separate dispatch, including overlapping accuracy and move type hooks');
 assert.throws(()=>generate(changed(p=>p.species.forEach(r=>r.abilityDesigns[0].rules[0].value=99))),/offensive|use|rule/i);
 const drift=new Map(files);drift.set('src/battle_main.c',sourceBytes(read(files,'src/battle_main.c')+'\n// drift'));
 assert.throws(()=>compileEmeraldSpeciesCandidate(drift,draft),/exact reviewed/);
 const alternate=generate(changed(p=>p.species.forEach(r=>{r.abilityDesigns[0].name='Forge Skin';r.abilityDesigns[0].rules=[
  {when:'damage_calculation',condition:'contact',effect:'damage_multiplier',value:50,parameter:'incoming',target:'self'},
  {when:'switch_in',condition:'always',effect:'weather',value:5,parameter:'bright_sunlight',target:'field'}];})));
 assert.match(read(alternate.changes,'src/battle_util.c'),/case ABILITY_POKEBACON_CUSTOM:/);
 assert.match(read(alternate.changes,'src/data/abilities.h'),/"Forge Skin"/);
 assert.equal(alternate.changes.has('src/battle_main.c'),false);
 const {REVIEWED_NATIVE_ARCHIVE}=await import('../../dist/decomp-build/reviewed-native-tools.js');
 assert.match(nativeBuildProblem({...settings,archiveId:REVIEWED_NATIVE_ARCHIVE},reopened),/external Emerald Expansion source build/);
 console.log('PASS portable ability stable key/JSON reopen, primary/secondary/hidden bindings, distinct recipes, dispatch and source drift guards');
}

if(process.argv.includes('--group-promotion')){
 const {default:assert}=await import('node:assert/strict');
 const {makeSpriteGroup}=await import('../../dist/sprite-workbench.js');
 const {promoteSpriteGroup,updatePortableSpecies}=await import('../../dist/species-pack.js');
 const mon=exported.species[0],g=makeSpriteGroup(mon.name);
 g.views=structuredClone(mon.art);g.normal=colors.slice();g.shiny=shiny.slice();
 g.creature.types=[13,13];g.creature.stats=Object.values(mon.stats);g.creature.abilities=[1,0,0];g.creature.learnset=[{level:1,move:33},{level:2,move:22}];g.creature.evolutions=[{method:'level',target:2,param:6}];
 const fresh={assets:[],maps:[],spriteStudio:{version:1,groups:[g],palettes:[],drafts:{}}};
 const {group,report}=promoteSpriteGroup(fresh,g.id,{key:mon.key,shinyConfirmed:true,abilityNames:{1:'Overgrow'},moveNames:{33:'Tackle',22:'Vine Whip'},evolutionKeys:{2:exported.species[1].key}});
 assert.equal(group.id,g.id);assert.ok(report.missing.length);assert.throws(()=>compileEmeraldSpeciesCandidate(files,exportSpeciesPack(fresh.spriteStudio.groups)));
 const {art,...metadata}=mon;updatePortableSpecies(fresh,g.id,metadata);
 applySpeciesPack(fresh,{format:'pokebacon-species-pack',version:1,species:[exported.species[1]]});
 const recovered=JSON.parse(JSON.stringify(fresh)),out=compileEmeraldSpeciesCandidate(files,exportSpeciesPack(recovered.spriteStudio.groups));
 assert.deepEqual(out.species,compiled.species);for(const [p,b] of compiled.changes)assert.deepEqual(out.changes.get(p),b,p);
 console.log('PASS group-first promotion + portable completion and cold reopen, exact native source compiler output byte-identical to direct import; incomplete rejected.');
}

if(process.argv.includes('--guided-workshop')){
 const {default:assert}=await import('node:assert/strict');
 const {workshopProgress}=await import('../../dist/pokemon-workshop.js');
 const {updatePortableSpecies}=await import('../../dist/species-pack.js');
 for(const g of project.spriteStudio.groups)updatePortableSpecies(project,g.id,{...g.portableSpecies,drops:[]});
 for(const g of project.spriteStudio.groups)assert.equal(workshopProgress(project,g.id).done,6);
 const guided=exportSpeciesPack(project.spriteStudio.groups),candidate=compileEmeraldSpeciesCandidate(files,guided);assert.deepEqual(candidate.changes,compiled.changes);
 const changed=structuredClone(guided);changed.species[0].drops=[{item:'Potion',chance:100,quantity:1,on:'defeat'}];assert.throws(()=>compileEmeraldSpeciesCandidate(files,changed),/Custom item drops require/);
 const alternate=structuredClone(guided);alternate.species[0].evolutions=[];alternate.species[1].kind='alternate';alternate.species[1].formCriteria={method:'heldItem',item:'Oran Berry'};
 assert.throws(()=>compileEmeraldSpeciesCandidate(files,alternate,{heldFormItem:'ITEM_LEFTOVERS'}),/differs from the portable form criterion/);
 const valid=compileEmeraldSpeciesCandidate(files,alternate,{heldFormItem:'ITEM_ORAN_BERRY'});assert.equal(valid.heldForm.item,'ITEM_ORAN_BERRY');
 console.log('PASS workshop completion, identical native outputs, explicit item-drop refusal and matching held-item criterion');
}
