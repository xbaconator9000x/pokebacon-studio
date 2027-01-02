import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
import {planYellowTrainerCapacity,reviewedYellowTrainerFlag,YELLOW_TRAINER_CAPACITY} from '../dist/source-trainer-capacity.js';

test('extension flag receipt reserves exactly 16 IDs, never partner IDs',()=>{
 const limits=YELLOW_TRAINER_CAPACITY;
 for(let id=0;id<=1520;id++)assert.equal(reviewedYellowTrainerFlag(id),id>=1495&&id<=1510?4192+id-1495:null);
 assert.equal(limits.partnerBase,1488);
 assert.equal(limits.partnerLimit,1495);
});
test('unreviewed or empty source fails closed',async()=>{
 await assert.rejects(planYellowTrainerCapacity(new Map(),'pokefirered'),/only reviewed/);
 await assert.rejects(planYellowTrainerCapacity(new Map(),'pokeemerald'),/unreviewed source/);
});
test('exact native source: fixed save map, former IDs and partner IDs preserved, no source mutation',{skip:!process.env.PB_YELLOW_CAPACITY_SOURCE},async()=>{
 const root=process.env.PB_YELLOW_CAPACITY_SOURCE,files=new Map();
 function walk(p){for(const e of fs.readdirSync(root+'/'+p,{withFileTypes:true})){const q=p+'/'+e.name;if(e.isDirectory())walk(q);else if(/\.(?:c|h|s|inc|json|party)$/.test(q))files.set(q,fs.readFileSync(root+'/'+q));}}
 for(const p of ['include','src','data','asm'])walk(p);
 const plan=await planYellowTrainerCapacity(files,'pokeemerald');
 assert.equal(plan.nativeProof,false);
 assert.equal(plan.changedPaths.length,9);
 const decoder=new TextDecoder();
 const oldPath='include/constants/pikayellow_campaign.h',flagPath='include/constants/flags.h';
 const old=decoder.decode(files.get(oldPath)),after=decoder.decode(plan.files.get(oldPath));
 assert(after.includes('PY_TRAINER_COUNT 1511'));
 assert(after.includes('PY_TRAINER_LEGACY_COUNT 1488'));
 assert(after.includes('PY_PROGRESSION_FLAG_BYTES 64'));
 const flag=(m,p)=>decoder.decode(m.get(p)).match(/^#define PY_TRAINER_FLAG\(id\).*$/m)[0];
 const oldFlag=flag(files,flagPath).replace('PY_TRAINER_FLAG','OLD_FLAG').replace('PY_TRAINER_COUNT','1488');
 const newFlag=flag(plan.files,flagPath);
 const constants='#define PY_TRAINER_BASE 864\n#define PY_TRAINER_FLAG_START 0xC00\n#define TRAINER_FLAGS_START 0x500\n#define PY_TRAINER_EXT_BASE 1495\n#define PY_TRAINER_COUNT 1511\n#define PY_TRAINER_LEGACY_COUNT 1488\n#define PY_TRAINER_EXT_FLAG_BASE 0x1060\n';
 let c=constants+oldFlag+'\n'+newFlag+'\n';
 for(let i=0;i<1488;i++)c+='_Static_assert(OLD_FLAG('+i+') == PY_TRAINER_FLAG('+i+'), "legacy flag");\n';
 // C preprocessor validates the actual emitted macro, not a parallel JS formula.
 for(let i=1488;i<1495;i++)c+='_Static_assert(PY_TRAINER_FLAG('+i+') == 0, "reserved partner");\n';
 for(let i=1495;i<1511;i++)c+='_Static_assert(PY_TRAINER_FLAG('+i+') == '+(4192+i-1495)+', "new flag");\n';
 const check=spawnSync('cc',['-x','c','-std=c11','-fsyntax-only','-'],{input:c,encoding:'utf8'});
 assert.equal(check.status,0,check.stderr);
 assert(decoder.decode(plan.files.get('include/constants/opponents.h')).includes('#define MAX_TRAINERS_COUNT PY_TRAINER_LEGACY_COUNT'));
 for(const p of ['src/save.c','src/event_data.c','include/global.h','include/constants/battle_partner.h','src/recorded_battle.c'])assert.equal(plan.files.get(p),files.get(p));
 assert.equal(decoder.decode(files.get(oldPath)),old);
 const missing=new Map(files);missing.delete('src/pokenav_radio.c');
 await assert.rejects(planYellowTrainerCapacity(missing,'pokeemerald'),/unreviewed source/);
 const drift=new Map(files),script=[...files.keys()].find(x=>x.startsWith('data/maps/')&&x.endsWith('/scripts.inc'));
 assert(script);
 drift.set(script,new TextEncoder().encode(decoder.decode(files.get(script))+'\nsetflag 0x001060u\n'));
 await assert.rejects(planYellowTrainerCapacity(drift,'pokeemerald'),/possible reserved progression flag reference/);
});
