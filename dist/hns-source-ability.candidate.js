// Exact H&S source-only compiler; no native binary or new ability ID support.
// H&S 2.0.6 source pin 167aa6d537b109bb229c231ddce4616974c4da71.
import {usesEmeraldOnlyDamageConditions} from './effect-recipes.js';
import {crc32} from './zip.js';
import {sourceText,sourceBytes} from './source-archive.js';
import {emeraldAbilityFactors,emeraldAbilityFactorTypes} from './emerald-source-ability.js';

const path='src/battle_util.c';
const pins={
 [path]:[418461,0xfa414bdb],
 'include/constants/pokemon.h':[15622,0x375d9edc],
 'include/battle.h':[40774,0x53924f3a],
 'include/battle_util.h':[22410,0xac5653e4],
 'include/constants/abilities.h':[9896,0xd1c220e4],
 'include/config/battle.h':[48988,0xc1a301ef],
};
const bytelock=(files)=>Object.entries(pins).every(([p,[length,crc]])=>{const b=files?.get(p);return b?.length===length&&crc32(b)===crc;});
const contact='IsMoveMakingContact(ctx->battlerAtk, ctx->battlerDef, ctx->abilityAtk, ctx->holdEffectAtk, ctx->move)';
const anchor=`    case ABILITY_FLUFFY:\n        if (ctx->moveType == TYPE_FIRE && !${contact})\n        {\n            modifier = UQ_4_12(2.0);\n            recordAbility = TRUE;\n        }\n        if (ctx->moveType != TYPE_FIRE && ${contact})\n        {\n            modifier = UQ_4_12(0.5);\n            recordAbility = TRUE;\n        }\n        break;\n`;
const signature='static inline uq4_12_t GetDefenderAbilitiesModifier(struct BattleContext *ctx)\n';
const once=(str,needle)=>str.indexOf(needle)>=0&&str.indexOf(needle)===str.lastIndexOf(needle);
export function hnsFluffyCandidateSupport(files){
 if(!bytelock(files))return false;
 const code=sourceText(files.get(path));
 if(!once(code,signature)||!once(code,anchor))return false;
 const start=code.indexOf(signature),end=code.indexOf('\n}',start);
 if(end<0)return false;
 const section=code.slice(start,end);
 return section.includes(anchor)&&section.includes('switch (ctx->abilityDef)')&&section.includes('RecordAbilityBattle(ctx->battlerDef, ctx->abilityDef);');
}
export function compileHnsFluffyCandidate(files,rules){
 if(usesEmeraldOnlyDamageConditions(rules))throw Error('This additional elemental damage rule requires the reviewed Emerald Expansion source.');
 if(!hnsFluffyCandidateSupport(files))throw Error('Unreviewed H&S 2.0.6 battle source; no changes made.');
 const factors=emeraldAbilityFactors(rules),types=emeraldAbilityFactorTypes(rules),body=['    case ABILITY_FLUFFY:', '    {', '        bool32 contact = '+contact+';'];
 for(let i=1;i<types.length;i++)body.push(`        ${i===1?'if':'else if'} (ctx->moveType == TYPE_${types[i].toUpperCase()})`,`            modifier = contact ? ${factors[i][1]} : ${factors[i][0]};`);
 body.push('        else',`            modifier = contact ? ${factors[0][1]} : ${factors[0][0]};`,'        recordAbility = (modifier != UQ_4_12(1.0));','        break;','    }','');
 const result=new Map(files);
 result.set(path,sourceBytes(sourceText(files.get(path)).replace(anchor,()=>body.join('\n'))));
 return result;
}
