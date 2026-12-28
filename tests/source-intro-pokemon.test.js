import test from 'node:test';
import assert from 'node:assert/strict';
import {checkedIntroSpecies,inspectIntroPokemon,validateIntroPokemon,applyIntroPokemon,customCampaignBuildProblem,decodeIntroDisplay,encodeIntroDisplay,reviewedIntroAlternate} from '../dist/source-intro-pokemon.js';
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

const native='/* synthetic test harness */\n#define INTRO_SPECIES SPECIES_PIKACHU\n\nvoid test() {\n    spriteId = CreateSprite(&gMultiuseSpriteTemplate, 96, 96, 1);\n}\n';
test('only exact intro-local display stanza can be inserted and reversed',()=>{
 assert.equal(encodeIntroDisplay(native,{frame:'native',x:96,y:96}),native);
 for(const frame of ['native','base','alternate']){
  const value={frame,x:72,y:80},changed=encodeIntroDisplay(native,value);
  assert.deepEqual(decodeIntroDisplay(changed),{canonical:native,display:value});
  assert.match(changed,/CreateSprite\(&gMultiuseSpriteTemplate, PB_INTRO_DISPLAY_X, PB_INTRO_DISPLAY_Y, 1\)/);
  assert.match(changed,/gSprites\[spriteId\]\.anims = sPBIntroDisplayAnims/);
  assert.match(changed,/sPBIntroDisplayFrame,\n    sPBIntroDisplayFrame,/);
  assert.equal(decodeIntroDisplay(changed.replace('StartSpriteAnim(&gSprites[spriteId], 0)','StartSpriteAnim(&gSprites[spriteId], 1)')),null);
 }
 assert.throws(()=>encodeIntroDisplay(native.replace('96, 96','99, 96'),{frame:'base',x:72,y:80}),/anchor/);
 for(const d of [{frame:'base',x:72,y:81},{frame:'motion',x:72,y:80},{frame:'base',x:96,y:80},{frame:'base',x:72.5,y:80},{frame:'base',x:72,y:80,extra:true}])assert.throws(()=>validateIntroPokemon({introDisplay:d}),/Invalid/);
});
test('alternate requires both reviewed Pikachu source PNG banks and enabled two-frame sprites',()=>{
 const names=['anim_front','anim_front_gba'],b=new Uint8Array(24),v=new DataView(b.buffer);
 b.set([137,80,78,71,13,10,26,10]);b.set(bytes('IHDR'),12);v.setUint32(16,64);v.setUint32(20,128);
 const files=new Map([['include/config/pokemon.h',bytes('#define P_TWO_FRAME_FRONT_SPRITES TRUE\n')],['src/data/graphics/pokemon.h',bytes(names.map(n=>'const u32 gMonFrontPic_Pikachu[] = INCBIN_U32("graphics/pokemon/pikachu/'+n+'.4bpp.smol");').join('\n'))],...names.map(n=>['graphics/pokemon/pikachu/'+n+'.png',b])]);
 assert.equal(reviewedIntroAlternate(files,'SPECIES_PIKACHU'),true);
 assert.equal(reviewedIntroAlternate(files,'SPECIES_RAICHU'),false);
 files.delete('graphics/pokemon/pikachu/anim_front_gba.png');assert.equal(reviewedIntroAlternate(files,'SPECIES_PIKACHU'),false);
});
