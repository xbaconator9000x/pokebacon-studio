// Synthetic learning tables and class metadata exercise production parsers without game assets.
import {policyFixture,rewritePolicyQaModule} from './synthetic-trainer-policy-source.mjs';
import {sha256Small} from '../dist/sha256.js';
const enc=s=>new TextEncoder().encode(s),p='src/data/pokemon/';
export function trainerPartyFixture(){
 const f=policyFixture(),files=f.files,put=(k,s)=>files.set(k,enc(s)),read=k=>new TextDecoder().decode(files.get(k));
 const labels={
  'include/constants/moves.h':read('include/constants/moves.h').replace(/};\s*$/m,'    MOVE_TUTOR_DEMO = 23,\n    MOVE_EGG_DEMO = 24,\n    MOVE_STRANGE_DEMO = 25,\n    MOVES_COUNT_GEN9,\n};'),
  'src/data/moves_info.h':'    [MOVE_TEST_SPLASH] = {\n        .type = TYPE_WATER,\n        .category = DAMAGE_CATEGORY_SPECIAL,\n        .power = 45,\n        .accuracy = 95,\n        .pp = 20,\n        .description = COMPOUND_STRING("A small splash hits the target."),\n    },\n    [MOVE_QUICK_HOP] =\n    [MOVE_TUTOR_DEMO] =\n    [MOVE_EGG_DEMO] =\n    [MOVE_STRANGE_DEMO] =\n',
  [p+'species_info/gen_1_families.h']:'    [SPECIES_PRACTICEFOX] =\n    {\n        .baseHP = 45,\n        .baseAttack = 65,\n        .baseDefense = 45,\n        .baseSpeed = 60,\n        .baseSpAttack = 70,\n        .baseSpDefense = 50,\n        .levelUpLearnset = sFoxLevelUpLearnset,\n        .teachableLearnset = sFoxTeachableLearnset,\n        .eggMoveLearnset = sFoxEggMoveLearnset,\n    },\n',
  [p+'species_info/gen_4_families.h']:'    [SPECIES_PRACTICEBIRD] =\n    {\n        .levelUpLearnset = sFoxLevelUpLearnset,\n        .teachableLearnset = sFoxTeachableLearnset,\n        .eggMoveLearnset = sFoxEggMoveLearnset,\n    },\n',
  [p+'level_up_learnsets/gen_3.h']:'sFoxLevelUpLearnset[] = {\n   LEVEL_UP_MOVE(1, MOVE_QUICK_HOP),\n   LEVEL_UP_MOVE(8, MOVE_TEST_SPLASH),\n};',
  [p+'level_up_learnsets/gen_7.h']:'sFoxLevelUpLearnset[] = {\n   LEVEL_UP_MOVE(1, MOVE_QUICK_HOP),\n   LEVEL_UP_MOVE(4, MOVE_TEST_SPLASH),\n};',
  [p+'level_up_learnsets_gen3.c']:'    [SPECIES_PRACTICEFOX] = sFoxLevelUpLearnset,\n',
  [p+'teachable_learnsets.h']:'sFoxTeachableLearnset[] = {\n    MOVE_TEST_SPLASH,\n    MOVE_TUTOR_DEMO,\n};',
  [p+'egg_moves.h']:'sFoxEggMoveLearnset[] = {\n    MOVE_EGG_DEMO,\n};',
  [p+'egg_moves_gen3.h']:'sFoxGen3EggMoveLearnset[] = {\n    MOVE_EGG_DEMO,\n};',
  [p+'egg_moves_gen3.c']:'    [SPECIES_PRACTICEFOX] = sFoxGen3EggMoveLearnset,\n',
  'include/constants/tms_hms.h':'#define FOREACH_TM(F) \\\n    F(TEST_SPLASH)\n#define FOREACH_HM(F) \\\n    F(EXAMPLE_HM)\n#else\n',
  'include/config/pokemon.h':'/* Synthetic rules */',
  'include/constants/pokemon.h':'#define NATURE_HARDY 0\n#define NATURE_ADAMANT 3\n#define MAX_PER_STAT_IVS 31\n#define MAX_PER_STAT_EVS 252\n#define MAX_TOTAL_EVS 510\n',
  'src/data/tutor_moves.h':'const unsigned short gTutorMoves[] = {\n    MOVE_TUTOR_DEMO,\n};',
  'src/pokemon.c':'/* Synthetic engine lookup */',
  'include/constants/trainers.h':'enum TrainerClassID\n{\n    TRAINER_CLASS_HIKER_FRLG,\n    TRAINER_CLASS_COUNT,\n};\n',
  'src/battle_main.c':'const struct TrainerClass gTrainerClasses[TRAINER_CLASS_COUNT] =\n{\n    [TRAINER_CLASS_HIKER_FRLG] = { _("HIKER"), 9 },\n};\n',
  'include/data.h':'/* Synthetic 8-bit class profile. */'
 };
 for(const [path,value] of Object.entries(labels))put(path,value);
 f.profile.files['include/constants/moves.h']=sha256Small(files.get('include/constants/moves.h'));
 f.learnProfile=Object.fromEntries(Object.keys(labels).filter(k=>!k.includes('moves_info')&&!k.endsWith('/moves.h')&&!k.endsWith('/trainers.h')&&!k.endsWith('/battle_main.c')&&!k.endsWith('/data.h')).map(k=>[k,sha256Small(files.get(k))]));
 return f;
}
export function rewriteTrainerPartyFixture(name,text,f){
 text=rewritePolicyQaModule(name,text,f);
 const digest=path=>sha256Small(f.files.get(path));
 if(name==='source-trainer-teams.js')text=text.replace(/'include\/constants\/pokemon\.h':'[a-f0-9]{64}'/, "'include/constants/pokemon.h':'"+digest('include/constants/pokemon.h')+"'");
 if(name==='source-trainer-learn-methods.js'){
  return text.replace(/const pins=\{[\s\S]*?\n\};/,'const pins='+JSON.stringify(f.learnProfile)+';')
    .replace(/const nativeMovePin='[^']+'/,"const nativeMovePin='"+digest('include/constants/moves.h')+"'")
    .replace(/const moveRuntimePin='[^']+'/,"const moveRuntimePin='"+digest('src/data/moves_info.h')+"'");
 }
 if(name==='source-trainer-class.js'){
  return text.replace(/const enumHash='[^']+'/,"const enumHash='"+digest('include/constants/trainers.h')+"'")
    .replace(/const tableHash='[^']+'/,"const tableHash='"+digest('src/battle_main.c')+"'")
    .replace(/const dataHash='[^']+'/,"const dataHash='"+digest('include/data.h')+"'");
 }
 return text;
}
