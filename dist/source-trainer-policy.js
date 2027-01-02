import {rematchBaseFile} from './source-rematch-runtime.js';
// Reviewed authored Yellow trainer policies. Default trainers and save layout remain unchanged.
import {sourceBytes,sourceText} from './source-archive.js';
import {sha256Small} from './sha256.js';
export const AI_OPTIONS=Object.freeze({
 tryFaint:{name:'Try To Faint',bit:1,label:'Prioritise knockouts'},
 viability:{name:'Check Viability',bit:2,label:'Consider move effectiveness'},
 try2HKO:{name:'Try To 2HKO',bit:5,label:'Favour a two-hit knockout'},
 preferBatonPass:{name:'Prefer Baton Pass',bit:6,label:'Prefer Baton Pass setup'},
 hpAware:{name:'HP Aware',bit:8,label:'Consider remaining HP'},
 powerfulStatus:{name:'Powerful Status',bit:9,label:'Favour field and side effects'},
 preferStatus:{name:'Prefer Status Moves',bit:12,label:'Favour status moves'},
 smartSwitching:{name:'Smart Switching',bit:14,label:'Consider switching'},
 ace:{name:'Ace Pokemon',bit:15,label:'Save the last Pokémon as the ace'},
 smartMonChoices:{name:'Smart Mon Choices',bit:17,label:'Choose the next Pokémon thoughtfully'},
 conservative:{name:'Conservative',bit:18,label:'Assume low damage rolls'},
 sequenceSwitching:{name:'Sequence Switching',bit:19,label:'Use party order; do not switch mid-battle'},
 randomizeSwitchin:{name:'Randomize Switchin',bit:32,label:'Vary eligible switch-in choices'}
});
const SIMPLE=new Set(['tryFaint','viability']);
const fail=s=>{throw Error('Trainer policy: '+s);};
export const advancedAi=ai=>(ai||[]).some(k=>!SIMPLE.has(k));
export function validateTrainerAi(ai=[]){if(!Array.isArray(ai)||ai.length>Object.keys(AI_OPTIONS).length||new Set(ai).size!==ai.length||ai.some(k=>!Object.hasOwn(AI_OPTIONS,k)))fail('Unknown or repeated AI setting.');
 if(ai.includes('sequenceSwitching')&&['smartSwitching','smartMonChoices','randomizeSwitchin'].some(k=>ai.includes(k)))fail('Party-order switching conflicts with smart or random switching.');
 if(ai.includes('randomizeSwitchin')&&!ai.some(k=>['smartSwitching','smartMonChoices'].includes(k)))fail('Random switch-ins need smart Pokémon choice or smart switching.');
 return ai;}
export function trainerAiNames(ai=[]){return ['Check Bad Move',...validateTrainerAi(ai).map(k=>AI_OPTIONS[k].name)];}
export function trainerAiMask(ai=[]){return validateTrainerAi(ai).reduce((v,k)=>v|(1n<<BigInt(AI_OPTIONS[k].bit)),1n);}
export const defaultPolicy=()=>({loss:'whiteout',lossText:'',basePrize:null,reward:null});
export const hasTrainerPolicy=p=>!!p&&(p.loss!=='whiteout'||p.basePrize!==null||p.reward!==null);
export function validateTrainerPolicy(p){if(p===undefined)return;if(!p||Object.keys(p).some(k=>!['loss','lossText','basePrize','reward','rewardBefore','rewardAfter'].includes(k))||!['whiteout','retry','complete'].includes(p.loss)||typeof p.lossText!=='string'||p.lossText.length>200||(p.loss!=='whiteout'&&!p.lossText.trim())||(p.basePrize!==null&&(!Number.isInteger(p.basePrize)||p.basePrize<0||p.basePrize>99999))||(p.reward!==null&&(typeof p.reward!=='string'||!/^ITEM_[A-Z0-9_]+$/.test(p.reward))))fail('Invalid loss, prize or item reward.');for(const k of ['rewardBefore','rewardAfter'])if(Object.hasOwn(p,k)&&(p.reward===null||typeof p[k]!=='string'||p[k].length>200))fail('Optional reward dialogue requires an item and no more than 200 characters.');}
const CAMP='include/constants/pikayellow_campaign.h',SETUP='src/battle_setup.c',BATTLE='src/battle_script_commands.c',HEADER='include/pb_authored_trainer_policy.h';
const PROFILE={
 'src/battle_setup.c':['84534203767ef381ba3ff60d95898cdf66b2970d1faa1d012ab84fe943258c62','37a77b0c9acf74202e1dd15be5fcb7b9813d24f7fc42e59f65b058231879c594'],
 'src/battle_script_commands.c':['0b4c3286b54d3b8f28aa68a1292b48a6b7fd1476a9923344211c3d61151fa086'],
 'src/event_data.c':['c759a32c8537dbbf563e26bf55726d62804763ef4c4b7ab3afabc76a8eddf525'],
 'include/config/battle.h':['3931482c53f028182a598e4fda76e7e69294349fa36f75e32b3c1ea544300571'],
 'include/constants/battle_ai.h':['2c4d6838df8d9a124e1d864a557d46fdd5d18db0de4fef5ff45835e251c9340b'],
 'include/constants/flags_hns.h':['f86c911035cdcd5a2de0b2e6c26ef150fb413f230d90e45d889554c3e82b9412','53c63eccfa78ed1f9b98426015e9298cd6f91d565d6eb21e41505b075a8a9b0c'],
 'asm/macros/event.inc':['effde33e2706ed3da118b0786e2b0e516bfa0f3fd8dd38be335372876e64eb47']
};
const include=['#include "battle_setup.h"','#include "battle_setup.h"\n#if IS_PIKAYELLOW\n#include "pb_authored_trainer_policy.h"\n#endif'];
const loss=['    else if (DidPlayerForfeitNormalTrainerBattle())\n','#if IS_PIKAYELLOW\n    else if (PBAuthoredTrainerLossPolicy() != PB_LOSS_WHITEOUT && (IsPlayerDefeated(gBattleOutcome) == TRUE || DidPlayerForfeitNormalTrainerBattle()))\n    {\n        HealPlayerParty();\n        if (PBAuthoredTrainerLossPolicy() == PB_LOSS_COMPLETE)\n            SetBattledTrainersFlags();\n        DowngradeBadPoison();\n        SetMainCallback2(CB2_ReturnToFieldContinueScriptPlayMapMusic);\n    }\n#endif\n    else if (DidPlayerForfeitNormalTrainerBattle())\n'];
const reward=['    u8 trainerMoney = 0;\n','    u8 trainerMoney = 0;\n#if IS_PIKAYELLOW\n    u32 authoredPrize;\n    if (PBAuthoredTrainerPrize(trainerId, &authoredPrize))\n        return authoredPrize * gBattleStruct->moneyMultiplier;\n#endif\n'];
const jump=['    if (FlagGet(B_FLAG_NO_WHITEOUT))\n        gBattlescriptCurrInstr = cmd->jumpInstr;','    if (FlagGet(B_FLAG_NO_WHITEOUT)\n#if IS_PIKAYELLOW\n        || PBAuthoredTrainerLossPolicy() != PB_LOSS_WHITEOUT\n#endif\n        )\n        gBattlescriptCurrInstr = cmd->jumpInstr;'];
const PATCHES={[SETUP]:[include,loss],[BATTLE]:[include,reward,jump]};
const one=(s,from,to)=>{if(s.split(from).length!==2)fail('Native hook anchor is missing or ambiguous.');return s.replace(from,to);};
export function policyBaseFile(path,b){if(!(b instanceof Uint8Array))return b;let s=sourceText(b);for(const [before,after] of [...(PATCHES[path]||[])].reverse())if(s.includes(after))s=one(s,after,before);return sourceBytes(s);}
const digest=b=>b instanceof Uint8Array?sha256Small(b):null;
const idOK=id=>Number.isInteger(id)&&id>=855&&id<=860;
const flag=(id,paid)=>0xf50+2*(id-855)+(paid?1:0);
const flagName=(id,paid)=>'FLAG_PB_TRAINER_REWARD_'+(paid?'PAID_':'EARNED_')+id;
const hex=x=>'0x'+x.toString(16).toUpperCase();
function policyHeader(rows){
 const valid=rows.every(r=>idOK(r.id)&&hasTrainerPolicy(r.policy));if(!valid||new Set(rows.map(r=>r.id)).size!==rows.length)fail('Invalid authored trainer policy registry.');for(const r of rows)validateTrainerPolicy(r.policy);
 return '#ifndef GUARD_PB_AUTHORED_TRAINER_POLICY_H\n#define GUARD_PB_AUTHORED_TRAINER_POLICY_H\n// PB_AUTHORED_TRAINER_POLICY_V1 '+JSON.stringify(rows)+'\n#include "battle_setup.h"\n#include "battle.h"\n#include "constants/battle_setup.h"\n#define PB_LOSS_WHITEOUT 0\n#define PB_LOSS_RETRY 1\n#define PB_LOSS_COMPLETE 2\nstatic inline bool32 PBAuthoredTrainerPolicyContext(void)\n{\n    return (gBattleTypeFlags & BATTLE_TYPE_TRAINER) && !(gBattleTypeFlags & (BATTLE_TYPE_LINK | BATTLE_TYPE_DOUBLE | BATTLE_TYPE_TWO_OPPONENTS | BATTLE_TYPE_INGAME_PARTNER)) && TRAINER_BATTLE_PARAM.opponentB == 0 && (GetTrainerBattleMode() == TRAINER_BATTLE_SINGLE || GetTrainerBattleMode() == TRAINER_BATTLE_CONTINUE_SCRIPT);\n}\nstatic inline u8 PBAuthoredTrainerLossPolicy(void)\n{\n    if (!PBAuthoredTrainerPolicyContext()) return PB_LOSS_WHITEOUT;\n    switch (TRAINER_BATTLE_PARAM.opponentA)\n    {\n'+rows.filter(r=>r.policy.loss!=='whiteout').map(r=>'    case '+r.id+': return '+(r.policy.loss==='retry'?'PB_LOSS_RETRY':'PB_LOSS_COMPLETE')+';\n').join('')+'    default: return PB_LOSS_WHITEOUT;\n    }\n}\nstatic inline bool32 PBAuthoredTrainerPrize(u16 id, u32 *amount)\n{\n    if (!PBAuthoredTrainerPolicyContext() || TRAINER_BATTLE_PARAM.opponentA != id) return FALSE;\n    switch (id)\n    {\n'+rows.filter(r=>r.policy.basePrize!==null).map(r=>'    case '+r.id+': *amount = '+r.policy.basePrize+'; return TRUE;\n').join('')+'    default: return FALSE;\n    }\n}\n#endif\n';}
function registry(f){if(!f.has(HEADER))return [];const s=sourceText(f.get(HEADER)),m=s.match(/^\/\/ PB_AUTHORED_TRAINER_POLICY_V1 (\[.*\])$/m);if(!m)fail('Unreviewed trainer policy registry.');let rows=JSON.parse(m[1]);if(!Array.isArray(rows)||policyHeader(rows)!==s)fail('Trainer policy registry changed manually.');return rows;}
export function campaignBaseForRematches(f){
 let s=sourceText(f.get(CAMP));
 for(const r of registry(f))if(r.policy.reward!==null)for(const paid of [false,true])s=one(s,'#define '+flagName(r.id,paid)+' '+hex(flag(r.id,paid))+'\n','');
 // The exact reviewed rematch donor already owns slots 855–858. Only its
 // native free 859 and 860 can be added by this combined source profile.
 for(const id of [859,860]){
  const row='#define TRAINER_PB_CUSTOM_'+id+' '+id+'\n';
  if(!s.includes(row))continue;
  const party=sourceText(f.get('src/data/trainers_pikayellow.party')),hdr=sourceText(f.get('src/data/trainers_pikayellow.h'));
  if(!party.includes('=== TRAINER_PB_CUSTOM_'+id+' ===\n')||!hdr.includes('[DIFFICULTY_NORMAL][TRAINER_PB_CUSTOM_'+id+']'))fail('Trainer ID does not match an authored record.');
  s=one(s,row,'');
 }
 return sourceBytes(s);
}
export function sourceTrainerPolicySupported(f,engine){try{
 if(engine!=='pokeemerald'||!Object.entries(PROFILE).every(([p,h])=>h.includes(digest(rematchBaseFile(p,policyBaseFile(p,f.get(p)))))))return false;
 const c=sourceText(f.get(CAMP));if(!/#define PY_PROGRESSION_FLAG_BASE 0xE70\b/.test(c)||!/#define PY_PROGRESSION_FLAG_BYTES 64\b/.test(c))return false;
 const rows=registry(f),installed=f.has(HEADER);
 for(const [p,patches] of Object.entries(PATCHES)){const s=sourceText(f.get(p));if(patches.some(([_,after])=>s.includes(after)!==installed))return false;}
 for(const r of rows)if(r.policy.reward!==null&&[false,true].some(paid=>!c.includes('#define '+flagName(r.id,paid)+' '+hex(flag(r.id,paid)))))return false;
 return true;
 }catch{return false;}}
export function sourceTrainerAdvancedAiSupported(f,engine){return engine==='pokeemerald'&&PROFILE['include/constants/battle_ai.h'].includes(digest(f.get('include/constants/battle_ai.h')));}
function checkRewardFlags(f,existing){
 const allowed=new Set(existing.flatMap(r=>r.policy.reward!==null?[false,true].map(paid=>'#define '+flagName(r.id,paid)+' '+hex(flag(r.id,paid))):[]));
 const literal=/\b0x0*F5[0-9AB]\b/ig;
 for(const [p,b] of f){if(!/^(include\/constants\/.*\.h|data\/.*\.(inc|json|s)|src\/.*\.[ch])$/.test(p)||b.length>16*1024*1024)continue;
  const lines=sourceText(b).split('\n');for(let i=0;i<lines.length;i++){literal.lastIndex=0;if(literal.test(lines[i])&&(p.startsWith('include/constants/')||/\b(?:FlagGet|FlagSet|FlagClear|checkflag|setflag|clearflag|goto_if_set|goto_if_unset|call_if_set|call_if_unset)\b|["']flag["']\s*:/i.test(lines[i]))&&!(p===CAMP&&allowed.has(lines[i].trim())))fail('Reward flag range is already referenced by '+p+':'+(i+1)+'.');}
 }}
export function installTrainerPolicies(original,out,engine,newRows){
 if(!newRows.length)return out;if(!sourceTrainerPolicySupported(original,engine)||!sourceTrainerPolicySupported(out,engine))fail('This exact source has no reviewed outcome/reward adapter.');
 const previous=registry(original);if(JSON.stringify(previous)!==JSON.stringify(registry(out)))fail('Trainer policy registry changed during export.');
 if(newRows.some(r=>!idOK(r.id)||previous.some(x=>x.id===r.id)))fail('An authored policy ID is already in use.');
 if(newRows.some(r=>r.policy.reward!==null))checkRewardFlags(original,previous);
 const rows=[...previous,...newRows].sort((a,b)=>a.id-b.id),next=new Map(out),camp=sourceText(next.get(CAMP));let defs='';
 for(const r of newRows)if(r.policy.reward!==null)for(const paid of [false,true])defs+='#define '+flagName(r.id,paid)+' '+hex(flag(r.id,paid))+'\n';
 if(defs)next.set(CAMP,sourceBytes(one(camp,'#define PY_PROGRESSION_FLAG_BASE 0xE70',defs+'#define PY_PROGRESSION_FLAG_BASE 0xE70')));
 for(const [p,patches] of Object.entries(PATCHES)){let s=sourceText(policyBaseFile(p,next.get(p)));for(const [a,b]of patches)s=one(s,a,b);next.set(p,sourceBytes(s));}
 next.set(HEADER,sourceBytes(policyHeader(rows)));return next;
}
export function trainerPolicyScript(id,e,tx){
 const p=e.policy,l='PBTrainer'+id,t='TRAINER_PB_CUSTOM_'+id;
 if(!hasTrainerPolicy(p))return null;
 const outcome=p.loss!=='whiteout'||p.reward!==null;
 const lines=['',l+'::','\ttrainerbattle_single '+t+', '+l+'_Intro, '+l+'_Defeat'+(outcome?', '+l+'_Result':''),'\tgoto '+l+'_Talk',''];
 if(outcome){
  lines.push(l+'_Result::','\tspecialvar VAR_RESULT, GetBattleOutcome','\tgoto_if_ne VAR_RESULT, B_OUTCOME_WON, '+l+'_Loss');
  if(p.reward!==null)lines.push('\tsetflag '+flagName(id,false));
  lines.push('\tgoto '+l+'_Talk','',l+'_Loss::');
  if(p.loss!=='whiteout')lines.push('\tmsgbox '+l+'_Lost, MSGBOX_AUTOCLOSE');
  lines.push('\treleaseall','\tend','');
 }
 lines.push(l+'_Talk::');
 if(p.reward!==null){
  lines.push('\tgoto_if_unset '+flagName(id,false)+', '+l+'_RegularPost','\tgoto_if_set '+flagName(id,true)+', '+l+'_RegularPost',...(tx.rewardBefore?['\tmsgbox '+l+'_RewardBefore, MSGBOX_AUTOCLOSE']:[]),'\tcheckitemspace '+p.reward+', 1','\tgoto_if_eq VAR_RESULT, FALSE, '+l+'_RewardFull','\tgiveitem '+p.reward+', 1','\tgoto_if_ne VAR_0x8007, TRUE, '+l+'_RewardFull','\tsetflag '+flagName(id,true),...(tx.rewardAfter?['\tmsgbox '+l+'_RewardAfter, MSGBOX_AUTOCLOSE']:[]),'\tgoto '+l+'_RegularPost','',l+'_RewardFull::','\tmsgbox '+l+'_RewardFullText, MSGBOX_AUTOCLOSE','\treleaseall','\tend','',l+'_RegularPost::');
 }
 lines.push('\tmsgbox '+l+'_Post, MSGBOX_AUTOCLOSE','\treleaseall','\tend','');
 for(const [k,n]of [['intro','Intro'],['defeat','Defeat'],['post','Post'],...(p.loss!=='whiteout'?[['lossText','Lost']]:[]),...(p.reward!==null?[['rewardFull','RewardFullText'],...(tx.rewardBefore?[['rewardBefore','RewardBefore']]:[]),...(tx.rewardAfter?[['rewardAfter','RewardAfter']]:[])]:[])])lines.push(l+'_'+n+'::','\t.string "'+tx[k]+'$"','');
 return lines.join('\n');
}
// Held-item catalogue is intentionally distinct from the trainer's usable bag
// and the player's one-time reward catalogue.
export function sourceTrainerPolicyItems(f,engine){
 const results={battle:new Set(),reward:new Set()};
 if(engine!=='pokeemerald'||digest(rematchBaseFile('src/data/items.h',f.get('src/data/items.h')))!=='d8d199c3f69111198c434898e348d33ab3d50388aa0a4094f6bc2ab91927886a'||digest(f.get('include/constants/items.h'))!=='313650e37dd3f88c93c87803a984900673819d9dfdc36b720d1184c6d94d3c64')return results;
 const ids=new Set([...sourceText(f.get('include/constants/items.h')).matchAll(/^    (ITEM_[A-Z0-9_]+) = [0-9]+,/gm)].map(m=>m[1]));
 for(const m of sourceText(f.get('src/data/items.h')).matchAll(/^    \[(ITEM_[A-Z0-9_]+)\] =\n    \{\n([\s\S]*?)\n    \},/gm)){
  const [_,id,body]=m;if(id==='ITEM_NONE'||!ids.has(id)||!/^        \.name = ITEM_NAME\(/m.test(body))continue;
  if(/^        \.battleUsage = EFFECT_ITEM_(?!NONE\b)[A-Z0-9_]+,/m.test(body))results.battle.add(id);
  if(/^        \.pocket = POCKET_(MEDICINE|ITEMS|POKE_BALLS|BERRIES|TREASURES|BATTLE_ITEMS),/m.test(body))results.reward.add(id);
 }
 return results;
}
