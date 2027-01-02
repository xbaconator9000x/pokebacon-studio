import {sha256} from './sha256.js';

// Native Yellow trainer allocation is append-only and separate from partner ids.
// Reviewed exact Yellow H&S pair-source profile; this is not a general ROM offset patch.
export const YELLOW_TRAINER_CAPACITY=Object.freeze({legacyCount:1488,partnerBase:1488,partnerLimit:1495,first:1495,limit:1511,firstFlag:0x1060,lastFlag:0x106f});
const P='include/constants/pikayellow_campaign.h',F='include/constants/flags.h',O='include/constants/opponents.h',H='include/data.h',D='src/difficulty.c',U='src/frontier_util.c',B='src/battle_partner.c',R='src/pokenav_radio.c',G='src/debug.c';
const hashes=Object.freeze({
 [P]:'8936984ac8676e1e594f7ae2a7c91bbb24559eb28b380c22c024406585a0c5bf',
 [F]:'6288455cc2427c9e867a0d20b1c5bf41e1fae46d3c33df78544a7443fdb4e262',
 [O]:'b53b9d79e3c2476f8391386bcd0d380df3f301587768f33d138f461be298c437',
 [H]:'c45cc01ef73d324416b910764b7730755a17df4251e2acbaa6e5fd199f1675a4',
 [D]:'ebe5428df5a1dee3bac77a47a16cd332fa5c174ef75df90fbdaf0ab8c3dd1760',
 [U]:'b690bcdeff7e010c0eca2bfd895abe266cd5bfd6f162b113d0389746b9dcfefe',
 [B]:'ef103185c606c04268760b1bb21e6709e123d556d910fde00057f673136f19e0',
 [R]:'18ffc0e6b524b9df7e64863b2b4b837d3c532bb00b57d8d373d1f0d05549c719',
 [G]:'b152e7adc48a3f1967eab4849b6ca8bd904f1ea5503183d7487e048fa203b41e',
 'src/event_data.c':'c759a32c8537dbbf563e26bf55726d62804763ef4c4b7ab3afabc76a8eddf525',
 'src/save.c':'3523b3e2aae525e2829c88c087378318b75bbec6f1005c32a2d6eba122caaea4',
 'include/global.h':'dc80bf34707dddbef318ac711294160cadd590ac1212c16690927583ff736ceb',
 'src/data.c':'27883fd7b8fc21100535b85f1b046ff0c080aabec31b3f81bc6a7a11c4a72f77',
 'include/constants/battle_partner.h':'d94a72cb4ec5e41faa71957bca87674c803fa46b08a4d8c26d74b2db4dd61864',
 'src/recorded_battle.c':'472f1ab9dfa1665457d8ba4edf20194ef9a243bd1ee0d2e2f594c7853d5c4f89',
 'include/recorded_battle.h':'0765f20c54154f382d32827023b3d8c924514938f043710d4cabbedafa2582ec',
 'src/battle_setup.c':'37a77b0c9acf74202e1dd15be5fcb7b9813d24f7fc42e59f65b058231879c594',
 'src/trainer_see.c':'06c9df62b7f601a06902b7362b6c68cdae2f0079fa33a4279b3c3d52a6ec39d4',
 'include/constants/opponents_hns.h':'a2d344bd330fa9f36de76a8b051df8d00c0ae49682526b2933c103d15216d849',
 'include/constants/opponents_frlg.h':'af273667901f94d4b178a5957ae90b97b7834a4134e8b16de0a60282dc8b8103',
 'include/constants/flags_hns.h':'53c63eccfa78ed1f9b98426015e9298cd6f91d565d6eb21e41505b075a8a9b0c',
 'include/constants/rematches.h':'e68b2562235a0b6d557859f3d80e92f536d1205a1ebc0479b14b269c4650aeda',
 'asm/macros/event.inc':'effde33e2706ed3da118b0786e2b0e516bfa0f3fd8dd38be335372876e64eb47',
});
const knownNonFlags=Object.freeze({
 'data/battle_anim_scripts.s':'9dcfce69d9244f6006b1f26d5f8477e353add023245074f274b5a10602f9f9c2',
 'src/title_screen.c':'f5b85971af035229d1fe2616667924d5c261dbc14d22d9bb20ed65e9e0adb1ac',
 'src/intro_hns.c':'8c8f83d2cac18bc56fb0f058271c4835413522eb8e382f974d56f30ed87c10c3',
 'src/battle_script_commands.c':'0b4c3286b54d3b8f28aa68a1292b48a6b7fd1476a9923344211c3d61151fa086',
 'src/data/pokemon/species_info/gen_4_families.h':'8b9d53cd7c9e380c37b4a45e3c98d2d693cfcd20a3c97958f0acf1a08a62e355',
});
const enc=new TextEncoder(), dec=new TextDecoder();
const hash=async bytes=>bytes?sha256(bytes):'';
const src=(files,path)=>dec.decode(files.get(path));
const guard=(condition,message)=>{if(!condition)throw Error('Trainer capacity: '+message);};
const replaceOne=(source,old,replacement)=>{guard(source.includes(old)&&source.indexOf(old)===source.lastIndexOf(old),'reviewed source anchor changed');return source.replace(old,()=>replacement);};
const extended='(trainerId >= PY_TRAINER_EXT_BASE && trainerId < PY_TRAINER_COUNT)';
const condition='#if IS_PIKAYELLOW && defined(PY_TRAINER_EXT_BASE)\n';
const oldFlag='#define PY_TRAINER_FLAG(id) ((id) > PY_TRAINER_BASE && (id) < PY_TRAINER_COUNT ? PY_TRAINER_FLAG_START + (id) - PY_TRAINER_BASE : ((id) < PY_TRAINER_BASE ? TRAINER_FLAGS_START + (id) : 0))';
const legacyFlag=oldFlag.replace('PY_TRAINER_COUNT','PY_TRAINER_LEGACY_COUNT');
const rules=[
 [P,'#define PY_TRAINER_COUNT 1488','#define PY_TRAINER_LEGACY_COUNT 1488\n#define PY_TRAINER_EXT_BASE 1495\n#define PY_TRAINER_EXT_FLAG_BASE 0x1060\n#define PY_TRAINER_COUNT 1511'],
 [F,oldFlag,'#define PY_TRAINER_FLAG(id) ((id) >= PY_TRAINER_EXT_BASE && (id) < PY_TRAINER_COUNT ? PY_TRAINER_EXT_FLAG_BASE + (id) - PY_TRAINER_EXT_BASE : '+legacyFlag.slice('#define PY_TRAINER_FLAG(id) '.length)+')'],
 [O,'#define MAX_TRAINERS_COUNT PY_TRAINER_COUNT','#define MAX_TRAINERS_COUNT PY_TRAINER_LEGACY_COUNT'],
 [H,'    assertf(trainerId < TRAINERS_COUNT, "invalid trainer: %d", trainerId)',condition+'    if (trainerId >= PY_TRAINER_LEGACY_COUNT && trainerId < PY_TRAINER_EXT_BASE)\n        return TRAINER_NONE;\n#endif\n    assertf(trainerId < TRAINERS_COUNT, "invalid trainer: %d", trainerId)'],
 [D,'    if (partnerId > TRAINER_PARTNER(PARTNER_NONE))',condition+'    if (partnerId >= PY_TRAINER_EXT_BASE && partnerId < PY_TRAINER_COUNT)\n        return GetTrainerDifficultyLevel(partnerId);\n#endif\n    if (partnerId > TRAINER_PARTNER(PARTNER_NONE))'],
 [U,'    u8 trainerClass = 0;\n    enum DifficultyLevel difficulty = GetBattlePartnerDifficultyLevel(trainerId);','    u8 trainerClass = 0;\n'+condition+'    if '+extended+'\n        return GetTrainerClassFromId(trainerId);\n#endif\n    enum DifficultyLevel difficulty = GetBattlePartnerDifficultyLevel(trainerId);'],
 [U,'    s32 i = 0;\n    enum DifficultyLevel difficulty = GetBattlePartnerDifficultyLevel(trainerId);','    s32 i = 0;\n'+condition+'    if '+extended+'\n    {\n        StringCopy(dst, GetTrainerNameFromId(trainerId));\n        return;\n    }\n#endif\n    enum DifficultyLevel difficulty = GetBattlePartnerDifficultyLevel(trainerId);'],
 [B,'    enum DifficultyLevel difficulty = GetBattlePartnerDifficultyLevel(trainerId);',condition+'    // Extension IDs are native opponents, not battle partners.\n    if '+extended+'\n        return;\n#endif\n    enum DifficultyLevel difficulty = GetBattlePartnerDifficultyLevel(trainerId);'],
 [R,'                    trainerId = (Random() % (TRAINERS_COUNT - 1)) + 1;',condition+'                    // Preserve native radio range and never sample unallocated extension slots.\n                    trainerId = (Random() % (PY_TRAINER_LEGACY_COUNT - 1)) + 1;\n#else\n                    trainerId = (Random() % (TRAINERS_COUNT - 1)) + 1;\n#endif'],
 [G,'        u32 max = TRAINERS_COUNT - 1;',condition+'        u32 max = PY_TRAINER_LEGACY_COUNT - 1;\n#else\n        u32 max = TRAINERS_COUNT - 1;\n#endif'],
 [G,'            max = TRAINERS_COUNT - 1;',condition+'            max = PY_TRAINER_LEGACY_COUNT - 1;\n#else\n            max = TRAINERS_COUNT - 1;\n#endif'],
];
export function reviewedYellowTrainerFlag(id){
 const c=YELLOW_TRAINER_CAPACITY;
 if(Number.isInteger(id)&&id>=c.first&&id<c.limit)return c.firstFlag+id-c.first;
 return null;
}
async function audit(files){
 guard(files instanceof Map,'attach the complete reviewed native source tree');
 for(const [path,digest] of Object.entries(hashes))guard(await hash(files.get(path))===digest,'unreviewed source '+path);
 // The candidate uses the existing versioned 64-byte progression storage, not a
 // save-layout change. Search source/script text for any new raw flag aliases.
 const inventory=[...files.keys()].filter(path=>/^(?:include|src|data|asm)\//.test(path)&&/\.(?:c|h|s|inc|json|party)$/.test(path)).sort();
 guard(inventory.length===9156&&await hash(enc.encode(inventory.join('\n')))==='6d2fdbf9915b239248a7ef0b3d75dd26830aa31db897c6116968063fb5686d7b','reviewed text inventory differs; no capacity change made');
 let maps=0,headers=0;
 for(const [path,bytes] of files){
  if(!/^(?:include|src|data|asm)\//.test(path)||!(/\.(?:c|h|s|inc|json|party)$/.test(path)))continue;
  if(path.startsWith('data/maps/')&&path.endsWith('/map.json'))maps++;
  if(path.startsWith('include/constants/'))headers++;
  let text=dec.decode(bytes);
  if(/^src\/data\/trainers[^/]*\.h$/.test(path))text=text.replace(/^\s*#line\s+\d+[^\n]*$/gm,'');
  if(!/\b(?:0x0*106[0-9a-f]|0*419[2-9]|0*420[0-7])(?:[uUlL]{0,3})\b/i.test(text))continue;
  guard(await hash(bytes)===knownNonFlags[path],'possible reserved progression flag reference in '+path);
 }
 guard(maps>=1000&&headers>=50,'source inventory incomplete; attach the full tree');
 guard(!/^\s*#define\s+TRAINER_\w+\s+(?:148[89]|149\d|150\d|1510)\b/m.test(src(files,P)),'opponent identifier overlaps the extension or partner range');
}
export async function planYellowTrainerCapacity(files,engine){
 guard(engine==='pokeemerald','only reviewed Yellow H&S source is eligible');
 await audit(files);
 const out=new Map(files);
 for(const [path,old,replacement] of rules)out.set(path,enc.encode(replaceOne(src(out,path),old,replacement)));
 return {files:out,slots:Array.from({length:16},(_,i)=>({id:1495+i,flag:0x1060+i})),changedPaths:[...new Set(rules.map(x=>x[0]))],nativeProof:false};
}
