import test from 'node:test';
import assert from 'node:assert/strict';
import {checkedIntroSpecies,inspectIntroPokemon,validateIntroPokemon,applyIntroPokemon,customCampaignBuildProblem} from '../dist/source-intro-pokemon.js';
const bytes=s=>new TextEncoder().encode(s);
const constants='#define SPECIES_NONE 0\n#define SPECIES_PIKACHU 25\n#define SPECIES_RAICHU 26\n#define SPECIES_PIKACHU_ALOLA 1020\n#define SPECIES_TEST 152\n';
const config='#define P_GEN_1_POKEMON TRUE\n#define P_FAMILY_PIKACHU P_GEN_1_POKEMON\n';
const entry=k=>'    ['+k+'] =\n    {\n        .frontPic = gPicture,\n        .cryId = CRY_PIKACHU,\n    },\n';
const family='#if P_FAMILY_PIKACHU\n'+entry('SPECIES_PIKACHU')+entry('SPECIES_RAICHU')+entry('SPECIES_PIKACHU_ALOLA')+'#endif\n';
test('opening choices require reviewed Gen 1 base definitions, enabled family, sprite and cry',()=>{
 assert.deepEqual(checkedIntroSpecies(constants,config,family).map(x=>[x.key,x.id,x.label]),[['SPECIES_PIKACHU',25,'Pikachu'],['SPECIES_RAICHU',26,'Raichu']]);
 assert.deepEqual(checkedIntroSpecies(constants,config.replace('TRUE','FALSE'),family),[]);
 assert.deepEqual(checkedIntroSpecies(constants,config.replace('P_FAMILY_PIKACHU P_GEN_1_POKEMON','P_FAMILY_PIKACHU FALSE'),family),[]);
 assert.deepEqual(checkedIntroSpecies(constants,config,family.replaceAll('.cryId','.other')),[]);
});
test('unreviewed opening code is not rewritten and invalid choices are refused',()=>{
 const files=new Map([['src/oak_speech.c',bytes('#define INTRO_SPECIES SPECIES_NIDORAN_F\n')],['include/constants/species.h',bytes(constants)],['include/config/species_enabled.h',bytes(config)],['src/data/pokemon/species_info/gen_1_families.h',bytes(family)]]);
 assert.equal(inspectIntroPokemon(files,'pokeemerald'),null);
 assert.equal(applyIntroPokemon(files,files,'pokeemerald',{}),files);
 assert.throws(()=>applyIntroPokemon(files,files,'pokeemerald',{introPokemon:'SPECIES_PIKACHU'}),/not supported/);
 for(const choice of [42,'SPECIES_PIKACHU\n#include "bad"', 'Pikachu'])assert.throws(()=>validateIntroPokemon({introPokemon:choice}),/Invalid/);
});
test('custom PikaYellow project cannot silently use the generic compiler target',()=>{
 assert.equal(customCampaignBuildProblem(new Map([['Makefile',bytes('BUILD_NAME ?= emerald\n')]])),null);
 const a=new Map([['Makefile',bytes('    BUILD_NAME := pikayellow\n')]]);
 const b=new Map([['include/constants/pikayellow_campaign.h',bytes('')]])
 assert.match(customCampaignBuildProblem(a),/BUILD=pikayellow, CURATED_DEX=1/);
 assert.match(customCampaignBuildProblem(b),/wrong game/);
});
