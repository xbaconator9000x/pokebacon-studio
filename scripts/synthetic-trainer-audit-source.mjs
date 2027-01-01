import {trainerFixture,bytes} from './synthetic-trainer-team-source.mjs';
export function trainerAuditFixture(){
 const {files}=trainerFixture(),put=(p,s)=>files.set(p,bytes(s)),party=[],header=[];
 const row=(id,name,cls,species,level,d='NORMAL')=>{
  party.push('=== '+id+' ===\nName: '+name+'\nClass: '+cls+'\nPic: Practice\nGender: Male\nMusic: Male\nDouble Battle: No\n'+(d==='NORMAL'?'':'Difficulty: '+d+'\n')+'\n'+species+'\nLevel: '+level+'\nIVs: 0 HP / 0 Atk / 0 Def / 0 SpA / 0 SpD / 0 Spe\n');
  header.push('    [DIFFICULTY_'+d+']['+id+'] =\n    {\n        .trainerName = _("'+name+'"),\n        .trainerClass = TRAINER_CLASS_'+cls.toUpperCase().replaceAll(' ','_')+',\n        .aiFlags = AI_FLAG_CHECK_BAD_MOVE,\n        .items = { ITEM_TEST_CHARM },\n        .partySize = 1,\n        .party = (const struct TrainerMon[])\n        {\n            {\n            .species = SPECIES_'+species.toUpperCase()+',\n            .lvl = '+level+',\n            .iv = TRAINER_PARTY_IVS(0, 0, 0, 0, 0, 0),\n            .nature = NATURE_HARDY,\n            .moves = { MOVE_PEBBLE_STEP },\n            },\n        },\n    },\n');
 };
 row('TRAINER_AUDIT_AVERY_HNS','AVERY','Youngster Hns','Practicefox',7);row('TRAINER_AUDIT_AVERY_HNS','AVERY','Youngster Hns','Practicefox',9,'HARD');
 row('TRAINER_AUDIT_AVERY_2_HNS','AVERY','Youngster Hns','Testbird',18);
 row('TRAINER_PY_FRLG_AUDIT_TORI','TORI','Hiker Frlg','Testfish',15);
 row('TRAINER_PY_FRLG_AUDIT_TORI_2','TORI','Hiker Frlg','Testfish',25);row('TRAINER_PY_FRLG_AUDIT_TORI_2','TORI','Hiker Frlg','Testfish',28,'HARD');
 row('TRAINER_AUDIT_LATER_HNS','LATER','Hiker Hns','Testbird',20);
 put('src/data/trainers_pikayellow.party',party.join('\n'));put('src/data/trainers_pikayellow.h',header.join('\n'));
 put('src/data.c','#if IS_PIKAYELLOW\n#include "data/trainers_pikayellow.h"\n#endif\n');
 put('include/config/battle.h','#define B_VAR_DIFFICULTY 0\n');
 put('src/difficulty.c','if (gTrainers[difficulty][trainerId].party == NULL)\n    return DIFFICULTY_NORMAL;\n');
 put('include/constants/opponents_hns.h','#define TRAINER_AUDIT_AVERY_HNS 7\n#define TRAINER_AUDIT_AVERY_2_HNS 483\n#define TRAINER_AUDIT_LATER_HNS 8\n');
 put('include/constants/pikayellow_campaign.h','#define PY_TRAINER_COUNT 1488\n#define TRAINER_PY_FRLG_AUDIT_TORI 900\n#define TRAINER_PY_FRLG_AUDIT_TORI_2 901\n');
 put('include/pikayellow_map_gate.h','static inline int PikaYellowEarlyMap(unsigned id)\n{ switch(id) {\ncase MAP_AUDIT_KANTO: return 1;\n}}\nstatic inline int PikaYellowMapAllowed(unsigned id) {}\n');
 put('include/constants/region_map_sections.h','#if IS_HNS\nenum {\n MAPSEC_ROUTE_11,\n MAPSEC_ROUTE_30,\n MAPSEC_WHIRL_ISLANDS,\n};\n#define KANTO_MAPSEC_START MAPSEC_ROUTE_11\n#define KANTO_MAPSEC_END MAPSEC_ROUTE_11\n#define JOHTO_MAPSEC_START MAPSEC_ROUTE_30\n#define JOHTO_MAPSEC_END MAPSEC_WHIRL_ISLANDS\n#else\n#endif\n');
 put('data/maps/AuditJohto_hns/map.json',JSON.stringify({id:'MAP_AUDIT_JOHTO',region_map_section:'MAPSEC_ROUTE_30',object_events:[{script:'AuditAvery',trainer_type:'TRAINER_TYPE_NORMAL',x:1,y:1}]}));
 put('data/maps/AuditKanto_Frlg/map.json',JSON.stringify({id:'MAP_AUDIT_KANTO',region_map_section:'MAPSEC_ROUTE_11',object_events:[{script:'AuditTori',trainer_type:'TRAINER_TYPE_NORMAL',x:1,y:1}]}));
 put('data/maps/AuditLater_hns/map.json',JSON.stringify({id:'MAP_AUDIT_LATER',region_map_section:'MAPSEC_ROUTE_11',object_events:[{script:'AuditLater',trainer_type:'TRAINER_TYPE_NORMAL',x:1,y:1}]}));
 put('data/maps/AuditJohto_hns/scripts.inc','AuditAvery::\n trainerbattle_single TRAINER_AUDIT_AVERY_HNS, Intro, Defeat\n end\nAuditRegisterAvery::\n register_matchcall TRAINER_AUDIT_AVERY_HNS\n end\n');
 put('data/maps/AuditLater_hns/scripts.inc','AuditLater::\n trainerbattle_single TRAINER_AUDIT_LATER_HNS, Intro, Defeat\n end\n');
 put('data/pikayellow/scripts/trainers_frlg.inc','AuditTori::\n\ttrainerbattle_single TRAINER_PY_FRLG_AUDIT_TORI, Intro, Defeat\n\tspecialvar VAR_RESULT, ShouldTryRematchBattle\n\tgoto_if_eq VAR_RESULT, TRUE, AuditToriAgain\n\tend\nAuditToriAgain::\n\ttrainerbattle_rematch TRAINER_PY_FRLG_AUDIT_TORI, Again, Defeat\n\tend\n');
 put('data/event_scripts.s','.include "data/maps/AuditJohto_hns/scripts.inc"\n.include "data/maps/AuditLater_hns/scripts.inc"\n.include "data/pikayellow/scripts/trainers_frlg.inc"\n');
 put('src/battle_setup.c','#if IS_HNS\nconst struct RematchTrainer gRematchTable[REMATCH_TABLE_ENTRIES] =\n{\n [REMATCH_AUDIT] = REMATCH(TRAINER_AUDIT_AVERY_HNS, TRAINER_AUDIT_AVERY_2_HNS, TRAINER_AUDIT_AVERY_2_HNS, TRAINER_AUDIT_AVERY_2_HNS, TRAINER_AUDIT_AVERY_2_HNS, MAP_AUDIT_JOHTO),\n};\n#else\n#endif\n');
 put('src/match_call.c','static const struct HnsMatchCallTrainerInfo sHnsMatchCallTrainers[] =\n{\n HNS_MC_ENTRY3(Avery, TRAINER_AUDIT_AVERY_HNS),\n};\n');
 return files;
}
