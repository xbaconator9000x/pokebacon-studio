import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {applyEmeraldSourceAbility,emeraldCustomAbilitySupport,applyEmeraldCustomAbility,emeraldAbilityFactors,emeraldAbilitySupport,EMERALD_ABILITY_PATH} from '../dist/emerald-source-ability.js';
import {prepareSourceExport} from '../dist/source-project.js';
import {sourceBytes,sourceText} from '../dist/source-archive.js';

const rule=(condition,value)=>({when:'damage_calculation',condition,effect:'damage_multiplier',target:'self',parameter:'incoming',value});
const rules=[rule('contact',50),rule('fire',200),rule('contact_water',50),rule('non_contact_water',75)];
const ability={id:'guard',name:'Guard',rules}, project={abilityStudio:{abilities:[ability]}};
test('Emerald source combines multiple incoming rules and rejects impossible coefficients',()=>{
 assert.deepEqual(emeraldAbilityFactors(rules),[[4096,2048],[8192,4096],[3072,1024]]);
 assert.throws(()=>emeraldAbilityFactors([rule('water',0)]),/Immunity/);
 assert.throws(()=>emeraldAbilityFactors([rule('weather',90)]),/Rule 1/);
 assert.throws(()=>emeraldAbilityFactors(Array.from({length:4},()=>rule('always',400))),/Q4.12/);
 assert.throws(()=>emeraldAbilityFactors(Array.from({length:4},()=>rule('always',1))),/Q4.12/);
});
test('Emerald export fails closed for unknown source and leaves it intact without a binding',()=>{
 const files=new Map([[EMERALD_ABILITY_PATH,sourceBytes('custom unknown code')]]);
 assert.equal(applyEmeraldSourceAbility(files,'pokeemerald',undefined,project),files);
 assert.throws(()=>applyEmeraldSourceAbility(files,'pokeemerald','guard',project),/does not match/);
 assert.equal(sourceText(files.get(EMERALD_ABILITY_PATH)),'custom unknown code');
 assert.equal(emeraldAbilitySupport(files,'pokefirered'),null);
});
test('Pinned Expansion source export: modifies only stock defender case, keeps project and refuses drift',
 {skip:!process.env.PB_ABILITY_EXPANSION},()=>{
 const root=process.env.PB_ABILITY_EXPANSION;
 const paths=['Makefile','src/main.c','data/layouts/layouts.json','include/global.h','include/config/battle.h',EMERALD_ABILITY_PATH];
 const files=new Map(paths.map(p=>[p,new Uint8Array(fs.readFileSync(root+'/'+p))]));
 const settings={version:1,engine:'pokeemerald',archiveId:'source-'+'a'.repeat(64),name:'Expansion',features:{},sprites:[],music:[],fluffyRecipe:'guard'};
 const p=JSON.parse(JSON.stringify({...project,sourceEngine:settings}));
 const target=emeraldAbilitySupport(files,'pokeemerald');
 assert(target);
 const result=prepareSourceExport(files,p.sourceEngine,p);
 const code=sourceText(result.files.get(EMERALD_ABILITY_PATH));
 assert.match(code,/modifier = contact \? 1024 : 3072;/);
 assert.deepEqual(result.report.ability,{slot:'ABILITY_FLUFFY',recipeId:'guard'});
 assert.deepEqual(result.report.changes.map(c=>c.path),[EMERALD_ABILITY_PATH]);
 assert.equal(sourceText(files.get(EMERALD_ABILITY_PATH)),target.original);
 assert.throws(()=>prepareSourceExport(result.files,p.sourceEngine,p),/does not match/);
 assert.throws(()=>prepareSourceExport(files,p.sourceEngine,{abilityStudio:{abilities:[]}}),/missing or duplicated/);
});

test('Fresh custom ability uses ID 320 and selected primary slot without changing stock names or Fluffy',
 {skip:!process.env.PB_ABILITY_EXPANSION},()=>{
 const root=process.env.PB_ABILITY_EXPANSION;
 const en='include/constants/abilities.h', info='src/data/abilities.h', species='src/data/pokemon/species_info/gen_1_families.h', config='include/config/species_enabled.h';
 const paths=['Makefile','src/main.c','data/layouts/layouts.json','include/global.h','include/config/battle.h',EMERALD_ABILITY_PATH,en,info,species,config];
 const files=new Map(paths.map(p=>[p,new Uint8Array(fs.readFileSync(root+'/'+p))]));
 assert.deepEqual(emeraldCustomAbilitySupport(files,'pokeemerald'),['Bulbasaur','Charmander','Squirtle']);
 const binding={recipeId:'guard',species:'Squirtle',description:'Softens incoming blows.'};
 const settings={version:1,engine:'pokeemerald',archiveId:'source-'+'a'.repeat(64),name:'Expansion',features:{},sprites:[],music:[],customSourceAbility:binding};
 const build=prepareSourceExport(files,settings,project);
 function txt(path){return sourceText(build.files.get(path));}
 assert.match(txt(en),/ABILITY_AURA_GUARD = 319,\s+ABILITIES_COUNT_GEN9,\s+ABILITY_POKEBACON_CUSTOM = ABILITIES_COUNT_GEN9,\s+ABILITIES_COUNT,/);
 assert.match(txt(info),/\[ABILITY_POKEBACON_CUSTOM\] =\s+\{\s+\.name = _\("Guard"\),\s+\.description = COMPOUND_STRING\("Softens incoming blows\."\),/);
 const old=sourceText(files.get(species));
 assert.equal(txt(species).replace('ABILITY_POKEBACON_CUSTOM, ABILITY_NONE, ABILITY_RAIN_DISH','ABILITY_TORRENT, ABILITY_NONE, ABILITY_RAIN_DISH'),old);
 assert(txt(EMERALD_ABILITY_PATH).includes(emeraldAbilitySupport(files,'pokeemerald').anchor));
 assert.match(txt(EMERALD_ABILITY_PATH),/case ABILITY_POKEBACON_CUSTOM:[\s\S]*?modifier = contact \? 1024 : 3072;/);
 assert.deepEqual(build.report.customAbility,{slot:'ABILITY_POKEBACON_CUSTOM',...binding});
 assert.equal(prepareSourceExport(files,{...settings,fluffyRecipe:'guard'},project).report.ability.recipeId,'guard');
 assert.throws(()=>applyEmeraldCustomAbility(build.files,'pokeemerald',binding,project),/does not match/);
 const disabled=new Map(files);
 disabled.set(config,sourceBytes(sourceText(files.get(config)).replace(/(P_FAMILY_SQUIRTLE\s+)P_GEN_1_POKEMON/,'$1FALSE')));
 assert.deepEqual(emeraldCustomAbilitySupport(disabled,'pokeemerald'),['Bulbasaur','Charmander']);
 assert.throws(()=>applyEmeraldCustomAbility(disabled,'pokeemerald',binding,project),/does not match/);
 assert.throws(()=>applyEmeraldCustomAbility(files,'pokeemerald',{...binding,description:'" injected'},project),/short plain-text/);
 assert.equal(applyEmeraldCustomAbility(files,'pokeemerald',undefined,project),files);
});

test('Emerald type and contact conditions compound while the direct ROM compiler stays locked',async()=>{
 const {emeraldAbilityFactorTypes,supportsExtendedAbilityTypes}=await import('../dist/emerald-source-ability.js');
 const {previewDamageRules}=await import('../dist/effect-recipes.js');
 const {nativeAbilityRuleIssues}=await import('../dist/ability-native.js');
 const typed=[rule('contact',50),rule('ice',50),rule('contact_electric',50),rule('ground',150)];
 assert.deepEqual(emeraldAbilityFactorTypes(typed),['other','fire','water','ice','electric','ground']);
 assert.deepEqual(emeraldAbilityFactors(typed),[[4096,2048],[4096,2048],[4096,2048],[2048,1024],[4096,1024],[6144,3072]]);
 assert.equal(previewDamageRules(typed,{type:'electric',contact:true}),0.25);
 assert.equal(previewDamageRules(typed,{type:'electric',contact:false}),1);
 assert.equal(previewDamageRules([rule('non_contact_ground',125)],{type:'ground'}),1.25);
 assert(nativeAbilityRuleIssues(typed)[2]);
 assert.equal(supportsExtendedAbilityTypes(new Map(),'pokeemerald'),false);
 assert.throws(()=>emeraldAbilityFactors([rule('fire || injected',150)]),/Rule 1/);
});

test('The custom rainy recipe is one exact switch-in rule, optionally combined with incoming damage',async()=>{
 const {emeraldCustomAbilityPlan}=await import('../dist/emerald-source-ability.js');
 const rain={when:'switch_in',condition:'always',target:'field',effect:'weather',parameter:'rain',value:5};
 assert.deepEqual(emeraldCustomAbilityPlan([rain]),{weather:'rain',damage:[],factors:null});
 const damage=rule('contact',50);
 assert.deepEqual(emeraldCustomAbilityPlan([damage,rain]),{weather:'rain',damage:[damage],factors:[[4096,2048],[4096,2048],[4096,2048]]});
 assert.throws(()=>emeraldCustomAbilityPlan([rain,rain]),/one unconditional switch-in weather/);
 for(const change of [{value:8},{target:'self'},{condition:'weather'},{parameter:'strong_winds'},{effect:'stat_stage'}])
  assert.throws(()=>emeraldCustomAbilityPlan([{...rain,...change}]),/one unconditional switch-in weather/);
 assert.throws(()=>emeraldCustomAbilityPlan([rain,{...rain,when:'turn_end',effect:'heal_percent'}]),/one supported end-turn/);
 assert.throws(()=>emeraldAbilityFactors([rain]),/event effects are not supported/);
});

test('Pinned Emerald rain-only custom ability hooks the stock dispatcher, never changes Fluffy and rejects drift',
 {skip:!process.env.PB_ABILITY_EXPANSION},async()=>{
 const {supportsEmeraldSwitchRain}=await import('../dist/emerald-source-ability.js');
 const root=process.env.PB_ABILITY_EXPANSION;
 const paths=['Makefile','src/main.c','data/layouts/layouts.json','include/global.h','include/config/battle.h','include/constants/pokemon.h',EMERALD_ABILITY_PATH,
  'include/constants/abilities.h','src/data/abilities.h','src/data/pokemon/species_info/gen_1_families.h','include/config/species_enabled.h'];
 const files=new Map(paths.map(p=>[p,new Uint8Array(fs.readFileSync(root+'/'+p))]));
 const rain={when:'switch_in',condition:'always',target:'field',effect:'weather',parameter:'rain',value:5};
 const rainy={abilityStudio:{abilities:[{id:'rain',name:'Rain Shell',rules:[rain]}]}};
 const binding={recipeId:'rain',species:'Squirtle',description:'Sets rain on switch-in.'};
 const settings={version:1,engine:'pokeemerald',archiveId:'source-'+'a'.repeat(64),name:'Expansion',features:{},sprites:[],music:[],customSourceAbility:binding};
 assert(supportsEmeraldSwitchRain(files,'pokeemerald'));
 const old=sourceText(files.get(EMERALD_ABILITY_PATH));
 const build=prepareSourceExport(files,settings,rainy);
 const now=sourceText(build.files.get(EMERALD_ABILITY_PATH));
 assert.equal(now.replace('        case ABILITY_POKEBACON_CUSTOM:\n',''),old);
 assert.throws(()=>prepareSourceExport(files,{...settings,fluffyRecipe:'rain'},rainy),/event effects are not supported/);
 const unsupported=new Map(files);
 unsupported.set(EMERALD_ABILITY_PATH,sourceBytes(old+'\n// drift'));
 assert.equal(supportsEmeraldSwitchRain(unsupported,'pokeemerald'),false);
 assert.throws(()=>prepareSourceExport(unsupported,settings,rainy),/reviewed Emerald Expansion weather dispatcher/);
 const changed=new Map(files);
 changed.set(EMERALD_ABILITY_PATH,sourceBytes(old.replace('case ABILITY_DRIZZLE:', 'case ABILITY_DRIZZLE: /* drift */')));
 assert.throws(()=>applyEmeraldCustomAbility(changed,'pokeemerald',binding,rainy,files),/reviewed Emerald Expansion weather dispatcher/);
 assert.throws(()=>applyEmeraldCustomAbility(unsupported,'pokeemerald',binding,rainy,files),/reviewed Emerald Expansion weather dispatcher/);
});

test('Drought template is one exact new-ability weather rule, cannot mix with another weather', async()=>{
 const {ABILITY_TEMPLATES}=await import('../dist/effect-recipes.js');
 const {emeraldCustomAbilityPlan}=await import('../dist/emerald-source-ability.js');
 const [sun]=ABILITY_TEMPLATES.drought.rules;
 const rain=ABILITY_TEMPLATES.drizzle.rules[0];
 assert.deepEqual(emeraldCustomAbilityPlan([sun]), {weather:'bright_sunlight',damage:[],factors:null});
 const damage=rule('contact',50);
 assert.deepEqual(emeraldCustomAbilityPlan([sun,damage]), {weather:'bright_sunlight',damage:[damage],factors:[[4096,2048],[4096,2048],[4096,2048]]});
 for(const rules of [[rain,sun],[sun,rain],[sun,sun],[{...sun,value:8}],[{...sun,parameter:'strong_winds'}],[{...sun,parameter:'__proto__'}]])
  assert.throws(()=>emeraldCustomAbilityPlan(rules),/one unconditional switch-in/);
});
test('Exact source export adds Drought dispatch without replacing its IDs or giving Orichalcum Pulse', {skip:!process.env.PB_ABILITY_EXPANSION},async()=>{
 const {ABILITY_TEMPLATES}=await import('../dist/effect-recipes.js');
 const {supportsEmeraldSwitchWeather}=await import('../dist/emerald-source-ability.js');
 const root=process.env.PB_ABILITY_EXPANSION;
 const paths=['Makefile','src/main.c','data/layouts/layouts.json','include/global.h','include/config/battle.h','include/constants/pokemon.h',EMERALD_ABILITY_PATH,
  'include/constants/abilities.h','src/data/abilities.h','src/data/pokemon/species_info/gen_1_families.h','include/config/species_enabled.h'];
 const files=new Map(paths.map(p=>[p,new Uint8Array(fs.readFileSync(root+'/'+p))]));
 const project={abilityStudio:{abilities:[{id:'solar',name:'Solar Wake',rules:ABILITY_TEMPLATES.drought.rules}]}};
 const binding={recipeId:'solar',species:'Charmander',description:'Sets sun on switch-in.'};
 const settings={version:1,engine:'pokeemerald',archiveId:'source-'+'a'.repeat(64),name:'Expansion',features:{},sprites:[],music:[],customSourceAbility:binding};
 assert(supportsEmeraldSwitchWeather(files,'pokeemerald','bright_sunlight'));
 const old=sourceText(files.get(EMERALD_ABILITY_PATH));
 const build=prepareSourceExport(files,settings,project);
 const now=sourceText(build.files.get(EMERALD_ABILITY_PATH));
 assert.equal(now,old.replace('        case ABILITY_DROUGHT:', '        case ABILITY_POKEBACON_CUSTOM:\n        case ABILITY_DROUGHT:'));
 assert.match(sourceText(build.files.get(paths[9])),/\.abilities = \{ ABILITY_POKEBACON_CUSTOM, ABILITY_NONE, ABILITY_SOLAR_POWER \}/);
 assert.throws(()=>prepareSourceExport(files,{...settings,fluffyRecipe:'solar'},project),/event effects are not supported/);
 const changed=new Map(files);
 changed.set(EMERALD_ABILITY_PATH,sourceBytes(old.replace('case ABILITY_ORICHALCUM_PULSE:', 'case ABILITY_ORICHALCUM_PULSE: /* drift */')));
 assert.equal(supportsEmeraldSwitchWeather(changed,'pokeemerald','bright_sunlight'),false);
 assert.throws(()=>applyEmeraldCustomAbility(changed,'pokeemerald',binding,project,files),/reviewed Emerald Expansion weather dispatcher/);
});

test('Independently authored sandstorm, hail and snow compose with damage and retain stock Snow Warning logic', {skip:!process.env.PB_ABILITY_EXPANSION},async()=>{
 const {applyEmeraldRegisteredAbilities,emeraldCustomAbilityPlan,supportsEmeraldSwitchWeather}=await import('../dist/emerald-source-ability.js');
 const root=process.env.PB_ABILITY_EXPANSION;
 const paths=['Makefile','src/main.c','data/layouts/layouts.json','include/global.h','include/config/battle.h','include/constants/pokemon.h',EMERALD_ABILITY_PATH,'include/constants/abilities.h','src/data/abilities.h','src/data/pokemon/species_info/gen_1_families.h','include/config/species_enabled.h'];
 const files=new Map(paths.map(p=>[p,new Uint8Array(fs.readFileSync(root+'/'+p))]));
 const weathers=['sandstorm','hail','snow'];
 const recipes=weathers.map((weather,i)=>({name:['Dust Wake','Ice Wake','Snow Wake'][i],description:'Changes the weather.',rules:[{when:'switch_in',condition:'always',target:'field',effect:'weather',value:5,parameter:weather},rule('contact',50)]}));
 for(const [i,weather] of weathers.entries()){
  assert.equal(emeraldCustomAbilityPlan(recipes[i].rules).weather,weather);
  assert(supportsEmeraldSwitchWeather(files,'pokeemerald',weather));
 }
 const out=applyEmeraldRegisteredAbilities(files,'pokeemerald',recipes,files,'Charmander',{exact:true});
 const old=sourceText(files.get(EMERALD_ABILITY_PATH)), now=sourceText(out.get(EMERALD_ABILITY_PATH));
 assert.match(now,/case ABILITY_POKEBACON_CUSTOM:\n        case ABILITY_SAND_STREAM:/);
 for(const weather of ['HAIL','SNOW'])assert.match(now,new RegExp('case ABILITY_POKEBACON_CUSTOM_[0-9]+:\\n            if \\(shouldAbilityTrigger && TryChangeWeatherWithAbility\\(battler, BATTLE_WEATHER_'+weather+', gLastUsedAbility\\)\\)'));
 const stock=old.match(/case ABILITY_SNOW_WARNING:\n[^]*?            break;/)[0];
 assert(now.includes(stock)); assert.equal(sourceText(files.get(EMERALD_ABILITY_PATH)),old);
 const drift=new Map(files);drift.set(EMERALD_ABILITY_PATH,sourceBytes(old.replace('case ABILITY_SNOW_WARNING:', 'case ABILITY_SNOW_WARNING: /* drift */')));
 assert.equal(supportsEmeraldSwitchWeather(drift,'pokeemerald','hail'),false);
 assert.throws(()=>applyEmeraldRegisteredAbilities(drift,'pokeemerald',recipes,files,'Charmander',{exact:true}),/exact reviewed/);
});
