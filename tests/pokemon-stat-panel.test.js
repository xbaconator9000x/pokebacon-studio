import assert from 'node:assert/strict';
import test from 'node:test';
import {calculatePokemonStats,natureNumber,nativeBaseOrder,statAllocationMaximum,randomPokemonEVs,randomPokemonIVs,sourcePokemonStats,pokemonRadarMarkup} from '../dist/pokemon-stat-panel.js';
const member={species:'SPECIES_CHARIZARD',level:100,nature:'NATURE_MODEST',ivs:[31,31,31,31,31,31],evs:[0,0,0,252,6,252]};
test('native order, integer nature rounding, levels and Shedinja HP are accurate',()=>{
 const base=nativeBaseOrder([78,84,78,100,109,85]);assert.deepEqual(base,[78,84,78,109,85,100]);
 assert.deepEqual(calculatePokemonStats(base,member),[297,183,192,348,207,299]);
 assert.equal(natureNumber('NATURE_ADAMANT'),3);assert.equal(natureNumber('Bashful'),18);assert.equal(natureNumber(0),0);
 const shedinja={...member,species:'SPECIES_SHEDINJA',level:5,nature:'NATURE_HARDY'};assert.equal(calculatePokemonStats([1,90,45,30,30,40],shedinja)[0],1);
 assert.equal(calculatePokemonStats(base,{...member,nature:undefined}),null);
 assert.equal(calculatePokemonStats(base,{...member,evs:undefined}),null);
 assert.equal(calculatePokemonStats(base,{...member,evs:[255,0,0,0,0,255]}),null);
 assert.equal(calculatePokemonStats(base,{...member,evs:[255,0,0,0,0,255]},{evMax:255})[0],360);
 assert.equal(calculatePokemonStats(null,member),null);
});
test('allocation budget, random EV/IV bounds and unknown values',()=>{
 assert.equal(statAllocationMaximum([0,252,252,0,0,0],3),6);
 assert.equal(statAllocationMaximum([0,252,252,6,0,0],3),6);
 assert.equal(statAllocationMaximum([0,255,255,0,0,0],3,{cap:255}),0);
 for(let i=0;i<30;i++){const e=randomPokemonEVs();assert.equal(e.reduce((a,b)=>a+b,0),510);assert.ok(e.every(v=>Number.isInteger(v)&&v>=0&&v<=252));const iv=randomPokemonIVs();assert.ok(iv.every(v=>Number.isInteger(v)&&v>=0&&v<=31));}
 const h= pokemonRadarMarkup(null,null);assert.match(h,/base unavailable/);assert.doesNotMatch(h,/ps-stat-shape/);
 const b=pokemonRadarMarkup([45,40,30,80,60,90],null,{baseOnly:true});assert.match(b,/HP: base 45/);assert.doesNotMatch(b,/calculated/);
});
const enc=x=>new TextEncoder().encode(x);
test('read exact attached source base stats and config without executing code, reject ambiguous source',()=>{
 const f=new Map([
 ['include/config/general.h',enc('#define GEN_2 1\n#define GEN_6 5\n#define GEN_9 8\n#define GEN_LATEST GEN_9')],
 ['include/config/pokemon.h',enc('#define P_UPDATED_STATS GEN_LATEST\n#define P_EV_CAP GEN_LATEST')],
 ['include/constants/pokemon.h',enc('#define MAX_PER_STAT_IVS 31\n#define MAX_PER_STAT_EVS ((P_EV_CAP >= GEN_6) ? 252 : 255)\n#define MAX_TOTAL_EVS 510')],
 ['src/data/pokemon/species_info/gen_1_families.h',enc(`#if P_UPDATED_STATS >= GEN_6
#define FOO_STAT 65
#else
#define FOO_STAT 60
#endif
    [SPECIES_EXAMPLE] = {
        .baseHP=45,
        .baseAttack=70,
        .baseDefense=P_UPDATED_STATS >= GEN_6 ? 50 : 40,
        .baseSpeed=95,
        .baseSpAttack=FOO_STAT,
        .baseSpDefense=P_UPDATED_STATS >= GEN_6 || P_UPDATED_STATS == GEN_2 ? 60 : 50,
        .description = "{ not a brace }",
    },
#define NOT_A_RECORD .baseHP = 120,
    [SPECIES_UNKNOWN] = {
        .baseHP=45,.baseAttack=70,.baseDefense=50,.baseSpeed=95,.baseSpAttack=65,.baseSpDefense=UNKNOWN_MACRO,
    },
    [SPECIES_CONFLICT] = {
        .baseHP=45,.baseAttack=70,.baseDefense=50,.baseSpeed=95,.baseSpAttack=65,.baseSpDefense=60,
#if UNKNOWN_BRANCH
        .baseHP=55,
#endif
    },
`)]
 ]);
 const s=sourcePokemonStats(f);assert.deepEqual(s.stats.get('SPECIES_EXAMPLE'),[45,70,50,65,60,95]);assert.equal(s.stats.has('SPECIES_UNKNOWN'),false);assert.equal(s.stats.has('SPECIES_CONFLICT'),false);assert.deepEqual([s.evMax,s.evTotal,s.ivMax],[252,510,31]);
});
