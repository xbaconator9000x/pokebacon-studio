import {abilityDefinitions} from './ability-native.js';
import {crc32} from './zip.js';
import {AUDACITY_RULE,EXTRA_SOURCE_DAMAGE_TYPES,EXTRA_SOURCE_DAMAGE_CONDITIONS,matchesIncomingAbilityCondition} from './effect-recipes.js';
import {sourceBytes, sourceText} from './source-archive.js';

// Verified with pokeemerald-expansion 79dd436920845ebc145577649de624f65298c209.
// Replace only this stock damage case inside the defender's modifier. Unrecognised
// engines, hand-edited hooks and already-generated cases are deliberately locked.
export const EMERALD_ABILITY_PATH='src/battle_util.c';
const signature='static inline uq4_12_t GetDefenderAbilitiesModifier(struct DamageContext *ctx)\n';
const switchAnchor='    switch (ctx->abilities[ctx->battlerDef])\n';
const recording='    if (recordAbility && ctx->updateFlags)\n        RecordAbilityBattle(ctx->battlerDef, ctx->abilities[ctx->battlerDef]);';
const contactCall='IsMoveMakingContact(ctx->battlerAtk, ctx->battlerDef, ctx->abilities[ctx->battlerAtk], ctx->holdEffects[ctx->battlerAtk], ctx->move)';
const originalCase=[
 '    case ABILITY_FLUFFY:',
 '        if (ctx->moveType == TYPE_FIRE && !'+contactCall+')',
 '        {',
 '            modifier = UQ_4_12(2.0);',
 '            recordAbility = TRUE;',
 '        }',
 '        if (ctx->moveType != TYPE_FIRE && '+contactCall+')',
 '        {',
 '            modifier = UQ_4_12(0.5);',
 '            recordAbility = TRUE;',
 '        }',
 '        break;',
].join('\n')+'\n';
const conditions=new Set(['always','contact','non_contact','contact_non_fire','contact_fire','non_contact_fire','contact_water','non_contact_water','fire','water',...EXTRA_SOURCE_DAMAGE_CONDITIONS]);
const once=(s,v)=>s.indexOf(v)>=0&&s.indexOf(v)===s.lastIndexOf(v);
export function emeraldAbilitySupport(files,engine){
 if(engine!=='pokeemerald'||!files?.has('include/config/battle.h')||!files.has(EMERALD_ABILITY_PATH))return null;
 const original=sourceText(files.get(EMERALD_ABILITY_PATH)), text=original.replaceAll('\r\n','\n');
 if(!once(text,signature)||!once(text,originalCase))return null;
 const start=text.indexOf(signature), end=text.indexOf('\n}',start);
 if(end<0)return null;
 const fn=text.slice(start,end), stock=fn.indexOf(originalCase);
 if(stock<0||!once(fn,switchAnchor)||!once(fn,recording)||fn.indexOf(switchAnchor)>=stock||fn.indexOf(recording)<=stock
  ||!fn.includes('bool32 recordAbility = FALSE;')||!fn.includes('uq4_12_t modifier = UQ_4_12(1.0);')
  ||!fn.includes('    return modifier;'))return null;
 const eol=original.includes('\r\n')?'\r\n':'\n',anchor=originalCase.replaceAll('\n',eol);
 return once(original,anchor)?{original,anchor,eol}:null;
}
const extraConditions=new Set(EXTRA_SOURCE_DAMAGE_CONDITIONS);
const extendedTypesHeader='include/constants/pokemon.h';
const matchesBytes=(bytes,size,checksum)=>bytes?.length===size&&crc32(bytes)===checksum;
export const usesExtendedAbilityTypes=rules=>rules?.some(r=>extraConditions.has(r?.condition))||false;
export function supportsExtendedAbilityTypes(files,engine){
 if(engine!=='pokeemerald'||!matchesBytes(files?.get(extendedTypesHeader),15671,0x47d61a97))return false;
 const battle=files.get(EMERALD_ABILITY_PATH);
 return matchesBytes(battle,424256,0x3d450eb9)||matchesBytes(battle,424086,0x4805134f);
}
// Reuse a reviewed weather case only in the switch-in dispatcher.
const switchWeather=Object.freeze({
 rain:['DRIZZLE','RAIN'],
 bright_sunlight:['DROUGHT','SUN'],
 sandstorm:['SAND_STREAM','SANDSTORM'],
 hail:['SNOW_WARNING','HAIL'],
 snow:['SNOW_WARNING','SNOW'],
});
const switchHead='    case ABILITYEFFECT_ON_SWITCHIN:\n        gBattleScripting.battler = battler;\n        switch (gLastUsedAbility)\n        {\n';
const switchEnd='    case ABILITYEFFECT_ENDTURN:';
function weatherSwitchSite(text,eol,weather){
 if(!Object.hasOwn(switchWeather,weather))return null;
 const [ability,type]=switchWeather[weather];
 const head=switchHead.replaceAll('\n',eol);
 const cold=weather==='hail'||weather==='snow';
 const expr=cold?'GetConfig(B_SNOW_WARNING) >= GEN_9 ? BATTLE_WEATHER_SNOW : BATTLE_WEATHER_HAIL':'BATTLE_WEATHER_'+type;
 const anchor=(`        case ABILITY_${ability}:\n`
 +(weather==='bright_sunlight'?'        case ABILITY_ORICHALCUM_PULSE:\n':'')
 +`            if (shouldAbilityTrigger && TryChangeWeatherWithAbility(battler, ${expr}, gLastUsedAbility))\n`
 +'                effect++;\n'
 +'            break;\n').replaceAll('\n',eol);
 if(!once(text,head)||!once(text,anchor)||!once(text,switchEnd))return null;
 const i=text.indexOf(anchor);
 return text.indexOf(head)<i&&i<text.indexOf(switchEnd)?anchor:null;
}
export function supportsEmeraldSwitchWeather(files,engine,weather){
 if(!supportsExtendedAbilityTypes(files,engine))return false;
 const site=emeraldAbilitySupport(files,engine);
 return !!site&&!!weatherSwitchSite(site.original,site.eol,weather);
}
export const supportsEmeraldSwitchRain=(files,engine)=>supportsEmeraldSwitchWeather(files,engine,'rain');
export function isEmeraldSwitchWeatherRule(rule){
 return rule?.when==='switch_in'&&rule.condition==='always'&&rule.target==='field'
  &&rule.effect==='weather'&&Object.hasOwn(switchWeather,rule.parameter)&&rule.value===5;
}
// New end-turn actions run exactly once in the native third ability event
// block, after weather damage. Merely adding an AbilityBattleEffects case is
// insufficient because the actual native scheduler whitelists ability IDs.
export const EMERALD_END_TURN_SCHEDULE_PATH='src/battle_end_turn.c';
const scheduleAnchor='        case ABILITY_SPEED_BOOST:\n            if (AbilityBattleEffects(ABILITYEFFECT_ENDTURN, battler, ability, MOVE_NONE, TRUE))\n';
function endTurnScheduleSite(files){
 const raw=files?.get(EMERALD_END_TURN_SCHEDULE_PATH);
 if(!matchesBytes(raw,59442,0xf33d5168))return null;
 const original=sourceText(raw),eol=original.includes('\r\n')?'\r\n':'\n',anchor=scheduleAnchor.replaceAll('\n',eol),head='    case THIRD_EVENT_BLOCK_ABILITIES:',tail='    case THIRD_EVENT_BLOCK_ITEMS:';
 if(!once(original,head)||!once(original,tail)||!once(original,anchor))return null;
 return original.indexOf(head)<original.indexOf(anchor)&&original.indexOf(anchor)<original.indexOf(tail)?{original,eol,anchor}:null;
}
const endTurnStats=Object.freeze({Attack:'STAT_ATK',Defense:'STAT_DEF',Speed:'STAT_SPEED','Sp. Attack':'STAT_SPATK','Sp. Defense':'STAT_SPDEF'});
const endTurnWeather=Object.freeze({rain:'B_WEATHER_RAIN',bright_sunlight:'B_WEATHER_SUN',sandstorm:'B_WEATHER_SANDSTORM',hail:'B_WEATHER_HAIL',snow:'B_WEATHER_SNOW'});
const speedCase=[
 '            case ABILITY_SPEED_BOOST:',
 '                if (CompareStat(battler, STAT_SPEED, MAX_STAT_STAGE, CMP_LESS_THAN, gLastUsedAbility) && !BattlerJustSwitchedIn(battler))',
 '                {',
 '                    gEffectBattler = gBattlerAbility = battler;',
 '                    SetStatChange(battler, STAT_SPEED, 1);',
 '                    BattleScriptCall(BattleScript_AbilityStatChange);',
 '                    effect++;',
 '                }',
 '                break;',
].join('\n')+'\n';
function endTurnSite(text,eol){
 const a=speedCase.replaceAll('\n',eol),head='    case ABILITYEFFECT_ENDTURN:',tail='    case ABILITYEFFECT_COLOR_CHANGE:';
 if(!once(text,a)||!once(text,head)||!once(text,tail))return null;
 return text.indexOf(head)<text.indexOf(a)&&text.indexOf(a)<text.indexOf(tail)?a:null;
}
export function supportsEmeraldEndTurn(files,engine){
 if(engine!=='pokeemerald'||!matchesBytes(files?.get(EMERALD_ABILITY_PATH),424256,0x3d450eb9)||!matchesBytes(files?.get(extendedTypesHeader),15671,0x47d61a97))return false;
 const site=emeraldAbilitySupport(files,engine);
 return !!site&&!!endTurnSite(site.original,site.eol)&&!!endTurnScheduleSite(files);
}
export function isEmeraldEndTurnRule(r){
 return r?.when==='turn_end'&&r.target==='self'&&(
  (r.effect==='stat_stage'&&r.condition==='always'&&[1,2].includes(r.value)&&Object.hasOwn(endTurnStats,r.parameter))||
  (r.effect==='heal_percent'&&r.condition==='weather'&&r.value===6.25&&Object.hasOwn(endTurnWeather,r.parameter)));
}
function makeEndTurnCase(symbol,r,eol){
 const stat=endTurnStats[r.parameter],weather=endTurnWeather[r.parameter],cold=['hail','snow'].includes(r.parameter);
 const lines=r.effect==='stat_stage'?
  ['                if (CompareStat(battler, '+stat+', MAX_STAT_STAGE, CMP_LESS_THAN, gLastUsedAbility) && !BattlerJustSwitchedIn(battler))',
   '                {','                    gEffectBattler = gBattlerAbility = battler;',
   '                    SetStatChange(battler, '+stat+', '+r.value+');','                    BattleScriptCall(BattleScript_AbilityStatChange);'] :
  ['                if (IsBattlerWeatherAffected(GetBattlerHoldEffect(battler), GetWeather(), '+weather+')',
   '                 && !IsBattlerAtMaxHp(battler)',
   ...(cold?['                 && gBattleMons[battler].volatiles.semiInvulnerable != STATE_UNDERGROUND','                 && gBattleMons[battler].volatiles.semiInvulnerable != STATE_UNDERWATER']:[]),
   '                 && !gBattleMons[battler].volatiles.healBlockTimer)',
   '                {','                    SetHealAmount(battler, GetNonDynamaxMaxHP(battler) / 16);','                    BattleScriptCall(BattleScript_AbilityHpHeal);'];
 return ['            case '+symbol+':',...lines,'                    effect++;','                }','                break;',''].join(eol);
}
const audacityMain='src/battle_main.c';
// Independent effects use the first matching clause of that effect; explicit 0
// clauses are exceptions. Only damaging moves are covered by these native hooks.
const offensiveEffects=new Set(['change_move_type','skip_accuracy','bypass_soundproof']);
const attackConditions=new Map([['sound_attack',1],['non_sound_attack',2],['damaging_move',3]]);
const moveTypes=new Set(['primary_type','normal','fire','water','electric','grass','ice','fighting','poison','ground','flying','psychic','bug','rock','ghost','dragon','dark','steel','fairy']);
function offensivePlan(rules){
 const grouped={};
 for(const r of rules){
  const mask=attackConditions.get(r.condition), type=r.effect==='change_move_type';
  if(r.when!=='move_used'||!mask||r.target!==(r.effect==='bypass_soundproof'?'enemy':'self')||![0,1].includes(r.value)
   ||(type?(r.value===1?!moveTypes.has(r.parameter):!!r.parameter):!!r.parameter))
   throw Error('Offensive rule: choose a damaging move condition, the required target, 1 to enable or 0 for an exception, and a valid type only for type changes.');
  const list=grouped[r.effect]??=[];
  const covered=list.reduce((m,c)=>m|attackConditions.get(c.condition),0);
  if((mask&~covered)===0)throw Error('Unreachable or conflicting offensive rule: move the exception before the broad rule.');
  list.push(r);
 }
 for(const list of Object.values(grouped))if(!list.some(r=>r.value===1))throw Error('An offensive effect needs at least one enabled clause.');
 return grouped;
}
function predicate(condition,move){
 const sound=`IsSoundMove(${move})`;
 return condition==='sound_attack'?sound:condition==='non_sound_attack'?'!'+sound:'TRUE';
}
function enabledClauses(rules,ability,move,symbol){
 const prior=[];
 return (rules||[]).flatMap(r=>{
  const pred=predicate(r.condition,move);
  const clause=`${ability} == ${symbol} && ${pred} && !IsBattleMoveStatus(${move})`+(prior.length?' && !('+prior.join(' || ')+')':'');
  prior.push(pred);
  return r.value===1?[{clause,parameter:r.parameter}]:[];
 });
}
const disjunction=clauses=>clauses.length===1?clauses[0].clause:'('+clauses.map(c=>'('+c.clause+')').join(' || ')+')';
const audacityEdits=[
 [audacityMain,'    if (IsSoundMove(move) && ability == ABILITY_LIQUID_VOICE)\n',(clauses)=>
  clauses.map(c=>`    if (${c.clause})\n        return ${c.parameter==='primary_type'?'types[0]':'TYPE_'+c.parameter.toUpperCase()};\n\n`).join(''),'change_move_type','ability','move'],
 [EMERALD_ABILITY_PATH,'    else if (cv->abilities[battlerAtk] == ABILITY_NO_GUARD\n',(clauses)=>
  `    else if (${disjunction(clauses)}\n          && !IsSemiInvulnerable(battlerDef, CHECK_ALL) && !shouldAvoidSkyDropBattlers)\n    {\n        effect = TRUE;\n        ability = cv->abilities[battlerAtk];\n    }\n`,'skip_accuracy','cv->abilities[battlerAtk]','cv->move'],
 [EMERALD_ABILITY_PATH,'    case ABILITY_SOUNDPROOF:\n        if (IsSoundMove(ctx->move))\n',(clauses)=>
  `    case ABILITY_SOUNDPROOF:\n        if (IsSoundMove(ctx->move) && !(${disjunction(clauses)}))\n`,'bypass_soundproof','ctx->abilities[ctx->battlerAtk]','ctx->move',true],
];
export function supportsEmeraldAudacity(files,engine){
 return engine==='pokeemerald'
  &&matchesBytes(files?.get(audacityMain),229088,0x420ca156)
  &&matchesBytes(files.get(EMERALD_ABILITY_PATH),424256,0x3d450eb9)
  &&matchesBytes(files.get(extendedTypesHeader),15671,0x47d61a97)
  &&audacityEdits.every(([path,anchor])=>once(sourceText(files.get(path)),anchor));
}
export function emeraldCustomAbilityPlan(rules){
 if(!Array.isArray(rules)||rules.length<1||rules.length>32)throw Error('Use 1–32 rules.');
 // Legacy R27 JSON remains readable but is normalized to ordinary clauses.
 if(rules.some(r=>r?.effect==='audacity')){
  if(rules.length!==1||!Object.entries(AUDACITY_RULE).every(([key,value])=>rules[0][key]===value))
   throw Error('Use the standalone legacy Audacity rule without editing it.');
  return emeraldCustomAbilityPlan([{when:'move_used',condition:'sound_attack',effect:'change_move_type',value:1,parameter:'primary_type',target:'self'},{when:'move_used',condition:'sound_attack',effect:'skip_accuracy',value:1,parameter:'',target:'self'},{when:'move_used',condition:'sound_attack',effect:'bypass_soundproof',value:1,parameter:'',target:'enemy'}]);
 }
 const offensive=offensivePlan(rules.filter(r=>offensiveEffects.has(r?.effect)));
 rules=rules.filter(r=>!offensiveEffects.has(r?.effect));
 let weather=null,endTurn=null;
 const damage=[];
 for(const r of rules){
  if(r?.when==='turn_end'){
   if(endTurn||!isEmeraldEndTurnRule(r))throw Error('Use one supported end-turn self stat boost or 6.25% weather healing rule.');
   endTurn={...r};continue;
  }
  if(r?.when!=='switch_in'){damage.push(r);continue;}
  if(weather||!isEmeraldSwitchWeatherRule(r))
   throw Error('Use one unconditional switch-in weather rule (rain, sunlight, sandstorm, hail or snow) with value 5. Duration follows native weather settings.');
  weather=r.parameter;
 }
 const factors=damage.length?emeraldAbilityFactors(damage):null;
 return {weather,damage,factors,...(endTurn?{endTurn}:{}),...(Object.keys(offensive).length?{offensive}: {})};
}
function guardExtendedAbilityTypes(original,files,engine,rules){
 if(usesExtendedAbilityTypes(rules)&&(!supportsExtendedAbilityTypes(original,engine)
    ||!matchesBytes(files?.get(extendedTypesHeader),15671,0x47d61a97)))
  throw Error('Additional elemental rules require the exact reviewed Emerald Expansion battle source.');
}
export const emeraldAbilityFactorTypes=rules=>['other','fire','water',...EXTRA_SOURCE_DAMAGE_TYPES.filter(type=>rules.some(r=>[type,'contact_'+type,'non_contact_'+type].includes(r?.condition)))];
export function emeraldAbilityFactors(rules){
 if(!Array.isArray(rules)||rules.length<1||rules.length>32)throw Error('Use 1–32 incoming damage rules.');
 for(const [i,r] of rules.entries())if(!r||!['damage_calculation','always'].includes(r.when)||r.effect!=='damage_multiplier'
  ||r.parameter!=='incoming'||(r.target&&r.target!=='self')||!conditions.has(r.condition)
  ||!Number.isFinite(r.value)||r.value<1||r.value>400)
   throw Error('Rule '+(i+1)+': use incoming elemental or contact damage rules from 1% to 400%. Immunity and event effects are not supported.');
 return emeraldAbilityFactorTypes(rules).map(type=>[false,true].map(contact=>{
  const value=rules.reduce((factor,r)=>matchesIncomingAbilityCondition(r.condition,type,contact)?factor*r.value/100:factor,1);
  const coefficient=Math.round(value*4096);
  if(coefficient<1||coefficient>65535)throw Error('Combined rules must fit Emerald’s Q4.12 damage multiplier.');
  return coefficient;
 }));
}
export function sourceAbilityRecipe(project,id){
 const matching=abilityDefinitions(project).filter(a=>a.id===id);
 if(matching.length!==1)throw Error('The selected ability recipe is missing or duplicated. Choose it again in Engine & source.');
 return matching[0];
}
export function applyEmeraldSourceAbility(files,engine,id,project,original=files){
 if(id===undefined)return files;
 const target=emeraldAbilitySupport(files,engine);
 if(!target)throw Error('The attached source does not match the verified stock Emerald Expansion Fluffy case. Remove the binding or reattach supported source.');
 const {rules}=sourceAbilityRecipe(project,id);
 guardExtendedAbilityTypes(original,files,engine,rules);
 const factors=emeraldAbilityFactors(rules);
 const body=emeraldAbilityCase('ABILITY_FLUFFY',factors,target.eol,emeraldAbilityFactorTypes(rules));
 const next=new Map(files);
 next.set(EMERALD_ABILITY_PATH,sourceBytes(target.original.replace(target.anchor,()=>body)));
 return next;
}
function emeraldAbilityCase(symbol,factors,eol,types){
 return [
  '    case '+symbol+':',
  '    {',
  '        // PokeBacon: incoming rules compiled to '+(types.length===3?'six':types.length*2)+' Q4.12 coefficients.',
  '        bool32 contact = '+contactCall+';',
  '        if (ctx->moveType == TYPE_FIRE)',
  '            modifier = contact ? '+factors[1][1]+' : '+factors[1][0]+';',
  '        else if (ctx->moveType == TYPE_WATER)',
  '            modifier = contact ? '+factors[2][1]+' : '+factors[2][0]+';',
  ...types.slice(3).flatMap((type,i)=>['        else if (ctx->moveType == TYPE_'+type.toUpperCase()+')','            modifier = contact ? '+factors[i+3][1]+' : '+factors[i+3][0]+';']),
  '        else',
  '            modifier = contact ? '+factors[0][1]+' : '+factors[0][0]+';',
  '        recordAbility = (modifier != UQ_4_12(1.0));',
  '        break;',
  '    }',
  '',
 ].join(eol);
}

const enumPath='include/constants/abilities.h';
const infoPath='src/data/abilities.h';
const enabledPath='include/config/species_enabled.h';
const speciesPath='src/data/pokemon/species_info/gen_1_families.h';
export const EMERALD_CUSTOM_ABILITY='ABILITY_POKEBACON_CUSTOM';
// Slots 320–326 cover two imported species' six slots and one starter host.
export const emeraldCustomAbilitySymbol=n=>n===0?EMERALD_CUSTOM_ABILITY:EMERALD_CUSTOM_ABILITY+'_'+(n+1);
const enumTail='    ABILITY_AURA_GUARD = 319,\n    ABILITIES_COUNT_GEN9,\n    ABILITIES_COUNT = ABILITIES_COUNT_GEN9,\n};';
const infoTail='    [ABILITY_AURA_GUARD] =\n    {\n        .name = _("Aura Guard"),\n        .description = COMPOUND_STRING("Unimplemented."),\n    },\n};';
const speciesSlots=Object.freeze({
 Bulbasaur:['ABILITY_OVERGROW','ABILITY_CHLOROPHYLL'],
 Charmander:['ABILITY_BLAZE','ABILITY_SOLAR_POWER'],
 Squirtle:['ABILITY_TORRENT','ABILITY_RAIN_DISH'],
});
function reviewedRegistration(files,engine){
 const battle=emeraldAbilitySupport(files,engine);
 if(!battle||![enumPath,infoPath,speciesPath].every(p=>files.has(p)))return false;
 const en=sourceText(files.get(enumPath)), info=sourceText(files.get(infoPath)), sp=sourceText(files.get(speciesPath));
 if(!once(en,enumTail)||!once(en,'enum __attribute__((packed)) Ability\n{')||!once(info,infoTail)
  ||!once(info,'const struct AbilityInfo gAbilitiesInfo[ABILITIES_COUNT] =\n{')
  ||[en,info,sp,battle.original].some(text=>text.includes(EMERALD_CUSTOM_ABILITY)))return false;
 return true;
}
export function emeraldCustomAbilitySupport(files,engine){
 if(!reviewedRegistration(files,engine)||!files.has(enabledPath))return [];
 const sp=sourceText(files.get(speciesPath));
 const enabled=sourceText(files.get(enabledPath));
 const macro=name=>Array.from(enabled.matchAll(new RegExp('^#\\s*define[\\t ]+'+name+'[\\t ]+([A-Za-z0-9_]+)(?:[\\t ]*//[^\\r\\n]*)?[\\t ]*\\r?$','gm')),m=>m[1]);
 const isTrue=name=>{const m=macro(name);return m.length===1&&m[0]==='TRUE';};
 return Object.keys(speciesSlots).filter(name=>{
  const flags=macro('P_FAMILY_'+name.toUpperCase());
  return flags.length===1&&(flags[0]==='TRUE'||(flags[0]==='P_GEN_1_POKEMON'&&isTrue(flags[0])))&&customSpeciesSite(sp,name);
 });
}
function customSpeciesSite(text,name){
 if(!Object.hasOwn(speciesSlots,name))return null;
 const key=name.toUpperCase(), header='#if P_FAMILY_'+key+'\n    [SPECIES_'+key+'] =\n    {\n';
 if(!once(text,header))return null;
 const start=text.indexOf(header)+header.length;
 const end=text.indexOf('\n    },',start);
 if(end<0)return null;
 const section=text.slice(start,end), [old,hidden]=speciesSlots[name];
 const row='        .abilities = { '+old+', ABILITY_NONE, '+hidden+' },';
 if(!once(section,row)||!once(section,'        .speciesName = _("'+name+'"),')||section.indexOf('.abilities')!==section.lastIndexOf('.abilities'))return null;
 return {at:start+section.indexOf(row),row,old};
}
export function validEmeraldCustomText(name,description){
 return typeof name==='string'&&/^[A-Za-z][A-Za-z0-9 ]{0,15}$/.test(name)&&name===name.trim()
  &&typeof description==='string'&&/^[A-Za-z0-9 .,!?-]{1,26}$/.test(description)&&description===description.trim();
}
export function applyEmeraldCustomAbility(files,engine,binding,project,original=files){
 if(binding===undefined)return files;
 if(!emeraldCustomAbilitySupport(files,engine).includes(binding.species))
  throw Error('This source does not match the stock Emerald Expansion custom ability sites.');
 return applyEmeraldRegisteredAbility(files,engine,{...sourceAbilityRecipe(project,binding.recipeId),description:binding.description},original,binding.species);
}
export function applyEmeraldRegisteredAbility(files,engine,recipe,original=files,starter){
 return applyEmeraldRegisteredAbilities(files,engine,[recipe],original,starter);
}
export function applyEmeraldRegisteredAbilities(files,engine,recipes,original=files,starter,{exact=false}={}){
 if(!recipes.length)return files;
 if(recipes.length>7)throw Error('Too many custom abilities for this reviewed source profile.');
 if(!reviewedRegistration(original,engine)||!reviewedRegistration(files,engine))throw Error('This source does not match the reviewed Emerald Expansion ability registration sites.');
 if(exact||recipes.length>1){
  const required=[[enumPath,10151,0xe9f74036],[infoPath,63016,0x176a73f8],[speciesPath,785373,0xa264e586],
   [EMERALD_ABILITY_PATH,424256,0x3d450eb9]];
  if(!required.every(([path,len,crc])=>matchesBytes(original.get(path),len,crc)&&matchesBytes(files.get(path),len,crc)))
   throw Error('Multiple or portable custom abilities require the exact reviewed Emerald Expansion registration and battle source.');
 }
 if(starter&&!emeraldCustomAbilitySupport(files,engine).includes(starter))throw Error('This source does not match the stock Emerald Expansion custom ability sites.');
 const battle=emeraldAbilitySupport(files,engine);
 const plans=recipes.map((recipe,i)=>{
  if(!validEmeraldCustomText(recipe.name,recipe.description))throw Error('Use a name of up to 16 letters, numbers or spaces starting with a letter and a short plain-text description (up to 26 characters).');
  guardExtendedAbilityTypes(original,files,engine,recipe.rules);
  const plan=emeraldCustomAbilityPlan(recipe.rules);
  if(plan.offensive&&(!supportsEmeraldAudacity(original,engine)||!supportsEmeraldAudacity(files,engine)))
   throw Error('Offensive effects require the exact reviewed Emerald Expansion move-type, accuracy and Soundproof dispatchers.');
  const weatherAnchor=plan.weather?weatherSwitchSite(battle.original,battle.eol,plan.weather):null;
  if(plan.weather&&(!weatherAnchor||!supportsEmeraldSwitchWeather(original,engine,plan.weather)
       ||battle.original!==sourceText(original.get(EMERALD_ABILITY_PATH))
       ||!matchesBytes(files?.get(extendedTypesHeader),15671,0x47d61a97)))
   throw Error('Switch-in weather requires the exact reviewed Emerald Expansion weather dispatcher.');
  const endTurnAnchor=plan.endTurn?endTurnSite(battle.original,battle.eol):null;
  if(plan.endTurn&&(!endTurnAnchor||!supportsEmeraldEndTurn(original,engine)||!supportsEmeraldEndTurn(files,engine)||battle.original!==sourceText(original.get(EMERALD_ABILITY_PATH))))
   throw Error('End-turn effects require the exact reviewed Emerald Expansion end-turn dispatcher.');
  return {...plan,weatherAnchor,endTurnAnchor,recipe,symbol:emeraldCustomAbilitySymbol(i)};
 });
 const en=sourceText(files.get(enumPath)),info=sourceText(files.get(infoPath)),sp=sourceText(files.get(speciesPath));
 // No native collision between stock source and generated references. The
 // portable species compiler adds its own known uses only after this guard.
 for(const path of [audacityMain,'src/data/pokemon/species_info.h'])
  if(files.has(path)&&sourceText(files.get(path)).includes(EMERALD_CUSTOM_ABILITY))throw Error('Existing custom ability symbol in '+path);
 const site=starter?customSpeciesSite(sp,starter):null,next=new Map(files);
 const entries=plans.map(({symbol,recipe})=>'    ['+symbol+'] =\n    {\n        .name = _("'+recipe.name+'"),\n        .description = COMPOUND_STRING("'+recipe.description+'"),\n    },\n').join('');
 next.set(enumPath,sourceBytes(en.replace(enumTail,()=>enumTail.replace('    ABILITIES_COUNT = ABILITIES_COUNT_GEN9,',plans.map(({symbol},i)=>'    '+symbol+(i===0?' = ABILITIES_COUNT_GEN9':'')+',\n').join('')+'    ABILITIES_COUNT,'))));
 next.set(infoPath,sourceBytes(info.replace(infoTail,()=>infoTail.slice(0,-2)+'\n'+entries+'};')));
 if(site)next.set(speciesPath,sourceBytes(sp.slice(0,site.at)+site.row.replace(site.old,plans[0].symbol)+sp.slice(site.at+site.row.length)));
 let body=battle.original;
 const damageCases=plans.filter(p=>p.factors).map(p=>emeraldAbilityCase(p.symbol,p.factors,battle.eol,emeraldAbilityFactorTypes(p.damage)));
 if(damageCases.length)body=body.replace(battle.anchor,()=>damageCases.join('')+battle.anchor);
 for(const anchor of new Set(plans.map(p=>p.weatherAnchor).filter(Boolean)))
  body=body.replace(anchor,()=>plans.filter(p=>p.weatherAnchor===anchor).map(p=>{
   const head='        case '+p.symbol+':'+battle.eol;
   if(p.weather!=='hail'&&p.weather!=='snow')return head;
   // Explicit hail and snow are separate author choices, unlike stock Snow Warning
   // which follows the generation configuration. Preserve its original case.
   return head+'            if (shouldAbilityTrigger && TryChangeWeatherWithAbility(battler, BATTLE_WEATHER_'+p.weather.toUpperCase()+', gLastUsedAbility))'+battle.eol+
    '                effect++;'+battle.eol+'            break;'+battle.eol;
  }).join('')+anchor);
 for(const anchor of new Set(plans.map(p=>p.endTurnAnchor).filter(Boolean)))
  body=body.replace(anchor,()=>plans.filter(p=>p.endTurnAnchor===anchor).map(p=>makeEndTurnCase(p.symbol,p.endTurn,battle.eol)).join('')+anchor);
 const endTurnPlans=plans.filter(p=>p.endTurn);
 if(endTurnPlans.length){
  const schedule=endTurnScheduleSite(files);
  if(!schedule||schedule.original!==sourceText(original.get(EMERALD_END_TURN_SCHEDULE_PATH)))throw Error('End-turn effects require the exact reviewed Emerald Expansion scheduler.');
  next.set(EMERALD_END_TURN_SCHEDULE_PATH,sourceBytes(schedule.original.replace(schedule.anchor,()=>endTurnPlans.map(p=>'        case '+p.symbol+':'+schedule.eol).join('')+schedule.anchor)));
 }
 next.set(EMERALD_ABILITY_PATH,sourceBytes(body));
 for(const [path,anchor,code,effect,ability,move,replace] of audacityEdits){
  const clauses=plans.flatMap(p=>enabledClauses(p.offensive?.[effect],ability,move,p.symbol));
  if(!clauses.length)continue;
  const current=sourceText(next.get(path));
  next.set(path,sourceBytes(current.replace(anchor,()=>code(clauses)+(replace?'':anchor))));
 }
 return next;
}
