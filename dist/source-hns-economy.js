// Reviewed Heart & Soul / Yellow (Emerald Expansion) has one battle command
// for prize and blackout wallet accounting. Preserve its native Mom savings,
// original badge calculation, text buffer, healing and whiteout scripts.
import {sourceBytes,sourceText} from './source-archive.js';
import {sha256Small} from './sha256.js';
const MONEY='src/money.c',COMMAND='src/battle_script_commands.c';
const PRIZE=COMMAND+'::POKEBACON_TRAINER_PRIZE_PERCENT';
export const HNS_WHITEOUT_ID=COMMAND+'::POKEBACON_HNS_WHITEOUT_PERCENT';
const normal=s=>s.replaceAll('\r\n','\n'),unique=(s,x)=>s.indexOf(x)>=0&&s.indexOf(x)===s.lastIndexOf(x);
const text=(f,p)=>f.has(p)?normal(sourceText(f.get(p))):'';
const hash=s=>sha256Small(sourceBytes(s));
function body(s,sig){const start=sig+'\n{';if(!unique(s,start))return null;const at=s.indexOf(start),end=s.indexOf('\n}',at);if(end<0)return null;const b=s.slice(at,end+2);return unique(s,b)?b:null;}
const nativeBodies=[
 [MONEY,'u32 GetMoney(u32 *moneyPtr)','af1339efc212536efe4d61dcee781db5af5c0c8f8c179211677cb694922ffcc2'],
 [MONEY,'void SetMoney(u32 *moneyPtr, u32 newValue)','88fc5c5e0bbb95cfb79551b1251aa5433655a5d149e25861daa9c6ccd2cf4bd0'],
 [MONEY,'void AddMoney(u32 *moneyPtr, u32 toAdd)','a7a7dc5a815fa50038b3b9b569dc301e7a1ed83d98bedb54842e3b70f7c66d06'],
 [MONEY,'void RemoveMoney(u32 *moneyPtr, u32 toSub)','f01428a37befee7cef67f7c91ec5a0c2ce7d6a5011004c42cd5fe9986567fc99'],
 [MONEY,'bool8 IsEnoughMoney(u32 *moneyPtr, u32 cost)','6ec589175cc0b3c0e4ab4d2b53fcb642f8df04c36e0750487d6bea96c3256178'],
 [COMMAND,'static u32 GetTrainerMoneyToGive(u16 trainerId)','60d561ab6f70904af2ea53774a5cb0c47269734e90290f3fe4ee1480b2246a7d'],
 ['src/overworld.c','void DoWhiteOut(void)','0a47b826e354af055b608833b92f3b672183b76f3257d88ad262f14ef28ad08c'],
 ['src/mom_savings.c','bool8 Mom_IsSavingEnabled(void)','0aa8377b6d9c37d3c3c444e7cc204b4396b140d45451d48f8103dc000c4f2a18'],
 ['src/mom_savings.c','bool8 Mom_AutoDepositFromBattle(u32 amount)','1f1a2cfb644495fa5276d8275c2efc1edbd3e1dbc310e64e404db08cb4192c12']
];
const hasLine=(s,re)=>[...s.matchAll(re)].length===1;
const prizeOld='        AddMoney(&gSaveBlock1Ptr->money, money);';
const lossOld='        if (!IsEnoughMoney(&gSaveBlock1Ptr->money, money))';
const prizeMarker='hns trainer prize percent',lossMarker='hns whiteout penalty percent';
function scaled(old,marker,v){return v===100?old:[
 '        // PokeBacon: '+marker+' '+v,
 ...(v===0?['        money = 0;']:['        if (money > '+Math.floor(9999900/v)+')','            money = 99999;','        else','            money = money * '+v+' / 100;']),
 old].join('\n');}
const rawValue=(s,m)=>{const a=[...s.matchAll(new RegExp('^        // PokeBacon: '+m+' (0|[1-9]\\d{0,2})$','gm'))];if(a.length>1)return null;const n=a.length?+a[0][1]:100;return n>500||a.length&&n===100?null:n;};
export function hnsEconomyAnchor(files,engine,id){try{
 if(engine!=='pokeemerald'||![PRIZE,HNS_WHITEOUT_ID].includes(id))return null;
 const c=text(files,COMMAND),m=text(files,'include/money.h'),conf=text(files,'include/config/battle.h'),gen=text(files,'include/config/general.h'),flags=text(files,'include/constants/flags.h'),p=text(files,'include/constants/pokemon.h'),ev=text(files,'src/event_data.c');
 if(!nativeBodies.every(([path,sig,sha])=>{const b=body(text(files,path),sig);return b&&hash(b)===sha;})||
  hash(m)!=='7e7d8f3945f58e1b00bec2ee3cbd3a44a66c763047d14de9213864a10002e4fa'||
  hash(text(files,'include/battle_message.h'))!=='6c4564ae0afd53aaa76ceabb2108c7d6c2a5c22104abdb29b182fd5d7c6dd0d5'||
  !hasLine(conf,/^#define B_WHITEOUT_MONEY\s+GEN_LATEST\s+\/\/.*$/gm)||!hasLine(gen,/^#define GEN_LATEST GEN_9$/gm)||
  !hasLine(flags,/^#define NUM_BADGES_CAPPED\s+\(NUM_BADGES > 8 \? 8 : NUM_BADGES\)$/gm)||
  !hasLine(p,/^#define MAX_LEVEL 100$/gm)||
  !unique(ev,'const u16 gBadgeFlags[NUM_BADGES_CAPPED] =\n{\n    FLAG_BADGE01_GET,\n    FLAG_BADGE02_GET,\n    FLAG_BADGE03_GET,\n    FLAG_BADGE04_GET,\n    FLAG_BADGE05_GET,\n    FLAG_BADGE06_GET,\n    FLAG_BADGE07_GET,\n    FLAG_BADGE08_GET,\n};')||
  !unique(c,'static const u16 sWhiteOutBadgeMoney[9] = { 8, 16, 24, 36, 48, 64, 80, 100, 120 };'))return null;
 const a=body(c,'static void Cmd_getmoneyreward(void)');if(!a)return null;
 const prize=rawValue(a,prizeMarker),loss=rawValue(a,lossMarker);if(prize===null||loss===null)return null;
 const first=scaled(prizeOld,prizeMarker,prize),second=scaled(lossOld,lossMarker,loss);
 if(!unique(a,first)||!unique(a,second))return null;
 const stock=a.replace(first,prizeOld).replace(second,lossOld);
 if(hash(stock)!=='dd6ff08932abd4eaa40001ce5e7dc4aea5d628d5e54163bdfce2f8cf02b4d34d')return null;
 const original=sourceText(files.get(COMMAND)),fmt=s=>original.includes('\r\n')?s.replaceAll('\n','\r\n'):s;
 return {original,value:id===PRIZE?prize:loss,originalPart:fmt(a),replacement:v=>{
  if(!Number.isInteger(v)||v<0||v>500)throw Error('Use a whole percentage from 0 to 500.');
  return fmt(stock.replace(prizeOld,scaled(prizeOld,prizeMarker,id===PRIZE?v:prize)).replace(lossOld,scaled(lossOld,lossMarker,id===HNS_WHITEOUT_ID?v:loss)));
 }};
 }catch{return null;}}
