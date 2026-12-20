import {abilityDefinitions} from './ability-native.js';
import {matchesIncomingAbilityCondition} from './effect-recipes.js';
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
const conditions=new Set(['always','contact','non_contact','contact_non_fire','contact_fire','non_contact_fire','contact_water','non_contact_water','fire','water']);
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
export function emeraldAbilityFactors(rules){
 if(!Array.isArray(rules)||rules.length<1||rules.length>32)throw Error('Use 1–32 incoming damage rules.');
 for(const [i,r] of rules.entries())if(!r||!['damage_calculation','always'].includes(r.when)||r.effect!=='damage_multiplier'
  ||r.parameter!=='incoming'||(r.target&&r.target!=='self')||!conditions.has(r.condition)
  ||!Number.isFinite(r.value)||r.value<1||r.value>400)
   throw Error('Rule '+(i+1)+': use incoming Fire, Water or contact damage rules from 1% to 400%. Immunity and event effects are not supported.');
 return ['other','fire','water'].map(type=>[false,true].map(contact=>{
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
export function applyEmeraldSourceAbility(files,engine,id,project){
 if(id===undefined)return files;
 const target=emeraldAbilitySupport(files,engine);
 if(!target)throw Error('The attached source does not match the verified stock Emerald Expansion Fluffy case. Remove the binding or reattach supported source.');
 const factors=emeraldAbilityFactors(sourceAbilityRecipe(project,id).rules);
 const body=emeraldAbilityCase('ABILITY_FLUFFY',factors,target.eol);
 const next=new Map(files);
 next.set(EMERALD_ABILITY_PATH,sourceBytes(target.original.replace(target.anchor,()=>body)));
 return next;
}
function emeraldAbilityCase(symbol,factors,eol){
 return [
  '    case '+symbol+':',
  '    {',
  '        // PokeBacon: incoming rules compiled to six Q4.12 coefficients.',
  '        bool32 contact = '+contactCall+';',
  '        if (ctx->moveType == TYPE_FIRE)',
  '            modifier = contact ? '+factors[1][1]+' : '+factors[1][0]+';',
  '        else if (ctx->moveType == TYPE_WATER)',
  '            modifier = contact ? '+factors[2][1]+' : '+factors[2][0]+';',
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
const enumTail='    ABILITY_AURA_GUARD = 319,\n    ABILITIES_COUNT_GEN9,\n    ABILITIES_COUNT = ABILITIES_COUNT_GEN9,\n};';
const infoTail='    [ABILITY_AURA_GUARD] =\n    {\n        .name = _("Aura Guard"),\n        .description = COMPOUND_STRING("Unimplemented."),\n    },\n};';
const speciesSlots=Object.freeze({
 Bulbasaur:['ABILITY_OVERGROW','ABILITY_CHLOROPHYLL'],
 Charmander:['ABILITY_BLAZE','ABILITY_SOLAR_POWER'],
 Squirtle:['ABILITY_TORRENT','ABILITY_RAIN_DISH'],
});
export function emeraldCustomAbilitySupport(files,engine){
 const battle=emeraldAbilitySupport(files,engine);
 if(!battle||![enumPath,infoPath,speciesPath,enabledPath].every(p=>files.has(p)))return [];
 const en=sourceText(files.get(enumPath)), info=sourceText(files.get(infoPath)), sp=sourceText(files.get(speciesPath));
 if(!once(en,enumTail)||!once(en,'enum __attribute__((packed)) Ability\n{')||!once(info,infoTail)
  ||!once(info,'const struct AbilityInfo gAbilitiesInfo[ABILITIES_COUNT] =\n{')
  ||[en,info,sp,battle.original].some(text=>text.includes(EMERALD_CUSTOM_ABILITY)))return [];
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
export function applyEmeraldCustomAbility(files,engine,binding,project){
 if(binding===undefined)return files;
 if(!emeraldCustomAbilitySupport(files,engine).includes(binding.species))
  throw Error('This source does not match the stock Emerald Expansion custom ability sites.');
 const recipe=sourceAbilityRecipe(project,binding.recipeId);
 if(!validEmeraldCustomText(recipe.name,binding.description))throw Error('Use a name of up to 16 letters, numbers or spaces starting with a letter and a short plain-text description (up to 26 characters).');
 const battle=emeraldAbilitySupport(files,engine), factors=emeraldAbilityFactors(recipe.rules);
 const en=sourceText(files.get(enumPath)), info=sourceText(files.get(infoPath)), sp=sourceText(files.get(speciesPath));
 const site=customSpeciesSite(sp,binding.species), next=new Map(files), symbol=EMERALD_CUSTOM_ABILITY;
 next.set(enumPath,sourceBytes(en.replace(enumTail,()=>enumTail.replace('    ABILITIES_COUNT = ABILITIES_COUNT_GEN9,','    '+symbol+' = ABILITIES_COUNT_GEN9,\n    ABILITIES_COUNT,'))));
 const entry='    ['+symbol+'] =\n    {\n        .name = _("'+recipe.name+'"),\n        .description = COMPOUND_STRING("'+binding.description+'"),\n    },\n';
 next.set(infoPath,sourceBytes(info.replace(infoTail,()=>infoTail.slice(0,-2)+'\n'+entry+'};')));
 next.set(speciesPath,sourceBytes(sp.slice(0,site.at)+site.row.replace(site.old,symbol)+sp.slice(site.at+site.row.length)));
 next.set(EMERALD_ABILITY_PATH,sourceBytes(battle.original.replace(battle.anchor,()=>emeraldAbilityCase(symbol,factors,battle.eol)+battle.anchor)));
 return next;
}
