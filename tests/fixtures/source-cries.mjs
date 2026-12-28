import assert from 'node:assert/strict';
import {writeWAV,readWAV} from '../dist/pcm-sample.js';
import {inspectSourceCries,sourceCrySample,applySourceCryEdits} from '../dist/source-cries.js';
export const P='sound/direct_sound_samples/cries/pikachu.wav',Q='sound/direct_sound_samples/cries/raichu.wav';
const b=s=>new TextEncoder().encode(s);
export function fixture(){return new Map([
 ['Makefile',b('ROM_NAME = pokeemerald')],['src/main.c',b('')],['include/global.h',b('')],['data/layouts/layouts.json',b('{"layouts":[]}')],
 ['audio_rules.mk',b('CRY_SUBDIR := sound/direct_sound_samples/cries\n$(CRY_BIN_DIR)/%.bin: $(CRY_SUBDIR)/%.wav\n\t$(WAV2AGB) -b -c -l 1 --no-pad $< $@\n')],
 ['include/constants/cries.h',b('enum PokemonCry\n{\n    CRY_NONE,\n    CRY_PIKACHU,\n    CRY_RAICHU,\n    CRY_COUNT,\n};\n')],
 ['sound/cry_tables.inc',b('gCryTable::\n\tcry Cry_Pikachu\n\tcry Cry_Raichu\ngCryTableReverse::\n\tcry_reverse Cry_Pikachu\n\tcry_reverse Cry_Raichu\n')],
 ['sound/direct_sound_data.inc',b('Cry_Pikachu::\n\t.incbin "sound/direct_sound_samples/cries/pikachu.bin"\nCry_Raichu::\n\t.incbin "sound/direct_sound_samples/cries/raichu.bin"\n')],
 ['src/data/pokemon/species_info/gen_1_families.h',b('    [SPECIES_PIKACHU] =\n    {\n        .cryId = CRY_PIKACHU,\n    },\n    [SPECIES_PIKACHU_STARTER] =\n    {\n        .cryId = CRY_PIKACHU,\n    },\n    [SPECIES_RAICHU] =\n    {\n        .cryId = CRY_RAICHU,\n    },\n')],
 [P,writeWAV({rate:10512,pcm:Uint8Array.of(0,20,255,200)})],[Q,writeWAV({rate:10512,pcm:Uint8Array.of(0,40,30,210)})]
]);}
export const edited={rate:10512,pcm:Uint8Array.of(25,240,50,201,0)};
