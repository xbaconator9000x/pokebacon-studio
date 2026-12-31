// Synthetic source policy fixture: no game ROM, graphics, or private source.
import {placementFixture,rewritePlacementQaModule} from './synthetic-trainer-placement-source.mjs';
import {sha256Small} from '../dist/sha256.js';
const enc=s=>new TextEncoder().encode(s),dec=b=>new TextDecoder().decode(b);
export function policyFixture(){
 const f=placementFixture(),files=f.files,put=(p,s)=>files.set(p,enc(s));
 put('src/battle_setup.c','#include "battle_setup.h"\nvoid example(void)\n{\n    else if (DidPlayerForfeitNormalTrainerBattle())\n    { }\n}\n');
 put('src/battle_script_commands.c','#include "battle_setup.h"\nvoid example(void)\n{\n    u8 trainerMoney = 0;\n    if (FlagGet(B_FLAG_NO_WHITEOUT))\n        gBattlescriptCurrInstr = cmd->jumpInstr;\n}\n');
 for(const p of ['src/event_data.c','include/config/battle.h','include/constants/battle_ai.h','include/constants/flags_hns.h','asm/macros/event.inc'])put(p,'Synthetic exact policy anchor.\n');
 put('include/constants/pikayellow_campaign.h',dec(files.get('include/constants/pikayellow_campaign.h'))+'\n#define PY_PROGRESSION_FLAG_BASE 0xE70\n#define PY_PROGRESSION_FLAG_BYTES 64\n');
 put('include/constants/items.h','enum Item {\n    ITEM_TEST_CHARM = 1,\n    ITEM_POTION = 2,\n    ITEM_RARE_CANDY = 3,\n};\n');
 put('src/data/items.h','const struct ItemInfo items[] =\n{\n    [ITEM_POTION] =\n    {\n        .name = ITEM_NAME("POTION"),\n        .pocket = POCKET_MEDICINE,\n        .battleUsage = EFFECT_ITEM_RESTORE_HP,\n    },\n    [ITEM_RARE_CANDY] =\n    {\n        .name = ITEM_NAME("RARE CANDY"),\n        .pocket = POCKET_MEDICINE,\n    },\n};\n');
 put('charmap.txt',dec(files.get('charmap.txt'))+"\n',' = 77\n");
 f.profile.files['include/constants/items.h']=sha256Small(files.get('include/constants/items.h'));
 f.engineProfile['src/battle_setup.c']=sha256Small(files.get('src/battle_setup.c'));
 f.policyProfile=Object.fromEntries(['src/battle_setup.c','src/battle_script_commands.c','src/event_data.c','include/config/battle.h','include/constants/battle_ai.h','include/constants/flags_hns.h','asm/macros/event.inc'].map(p=>[p,[sha256Small(files.get(p))]]));
 return f;
}
export function rewritePolicyQaModule(name,text,f){
 text=rewritePlacementQaModule(name,text,f);
 if(name==='source-trainer-policy.js'){
  const r=/const PROFILE=\{[\s\S]*?\n\};/;if(!r.test(text))throw Error('Missing policy profile fixture anchor');
  return text.replace(r,'const PROFILE='+JSON.stringify(f.policyProfile)+';').replace('d8d199c3f69111198c434898e348d33ab3d50388aa0a4094f6bc2ab91927886a',sha256Small(f.files.get('src/data/items.h'))).replace('313650e37dd3f88c93c87803a984900673819d9dfdc36b720d1184c6d94d3c64',sha256Small(f.files.get('include/constants/items.h')));
 }
 return text;
}
