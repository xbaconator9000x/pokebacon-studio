import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {sourceBytes as b,sourceText as t,readSourceZip} from '../dist/source-archive.js';
import {sourceGameplayOptions,applySourceGameplayOptions} from '../dist/source-gameplay-options.js';
import {importSourceEntries,prepareSourceExport} from '../dist/source-project.js';
import {makeZip} from '../dist/zip.js';
const B='src/battle_script_commands.c',O='src/overworld.c',M='src/money.c';
const prize=B+'::POKEBACON_TRAINER_PRIZE_PERCENT',fr=O+'::POKEBACON_FR_WHITEOUT_PERCENT',em=O+'::POKEBACON_EM_WHITEOUT_WALLET_PERCENT';
const rows=(f,e)=>sourceGameplayOptions(f,e).filter(r=>r.category==='Economy');
const pins={pokefirered:['67f90a37044db87091b2174f78fe1e31ad2ef10d','339014da46ae8543143edc99ab72bf7496203a0d','4a9a4f464f9d1771386d6575faeaaad28b1eda3b'],pokeemerald:['3af09ec7a281b99508f5e0170bb15f535d11df47','1d6b81c1f6428cd9a31f4349a93c2207db71f1f3','88e1fea6400e0dde3ba7e9f1bea75fe9f47ae542']};
test('economy declines invalid or unreviewed source',()=>{
 const f=new Map([[B,b('void unknown(void) {}')],[O,b('')],[M,b('')]]);
 assert.deepEqual(rows(f,'pokeemerald'),[]);
 for(const [id,v] of [[prize,-1],[prize,501],[fr,501],[em,102],[em,1.5],[prize,'200']])assert.throws(()=>applySourceGameplayOptions(f,'pokeemerald',{[id]:v}),/Invalid setting/);
 assert.throws(()=>applySourceGameplayOptions(f,'pokeemerald',{[prize]:200}),/implementation changed/);
});
const fn=(s,sig)=>{const at=s.indexOf(sig+'\n{');assert.ok(at>=0,sig);return s.slice(at,s.indexOf('\n}',at)+2)};
const rename=(s,old,next)=>s.replace(old,next);
for(const [engine,hashes] of Object.entries(pins))test(engine+' exact prize and whiteout controls: roundtrip and native C semantics',{skip:!process.env.PB_ECONOMY_FIXTURES},async()=>{
 const ee=engine==='pokeemerald',loss=ee?em:fr,defaults={[prize]:100,[loss]:ee?50:100},values={[prize]:200,[loss]:ee?75:250};
 const files=[B,O,M].map((p,i)=>{
  const v=fs.readFileSync(path.join(process.env.PB_ECONOMY_FIXTURES,engine,path.basename(p)));
  assert.equal(createHash('sha1').update('blob '+v.length+'\0').update(v).digest('hex'),hashes[i]);return [p,v];
 });
 for(const eol of ['\n','\r\n']){
  const f=new Map(files.map(([p,v])=>[p,b(v.toString().replaceAll('\r\n','\n').replaceAll('\n',eol))]));
  assert.deepEqual(rows(f,engine).map(r=>r.value),Object.values(defaults));assert.deepEqual(rows(f,'cfru'),[]);
  const x=applySourceGameplayOptions(f,engine,values);
  assert.deepEqual(rows(x,engine).map(r=>r.value),Object.values(values));
  assert.deepEqual(applySourceGameplayOptions(x,engine,defaults),f);
  const zero=applySourceGameplayOptions(x,engine,{[prize]:0,[loss]:0});assert.deepEqual(rows(zero,engine).map(r=>r.value),[0,0]);
  assert.deepEqual(applySourceGameplayOptions(zero,engine,defaults),f);
  const custom=new Map(x);custom.set(B,b(t(x.get(B)).replace('moneyReward * 200 / 100','moneyReward * 201 / 100')));
  assert.ok(!rows(custom,engine).some(r=>r.id===prize));
  const wallet=new Map(f);wallet.set(M,b(t(f.get(M)).replace('MAX_MONEY 999999','MAX_MONEY 999998')));assert.equal(rows(wallet,engine).length,0);
 }
 const f=new Map([['Makefile',b('ROM_NAME = '+engine)],['src/main.c',b('')],['include/global.h',b('')],['data/layouts/layouts.json',b('{}')],...files]);
 const proj=await importSourceEntries(f,'Economy');proj.settings.features=values;
 const x=prepareSourceExport(proj.files,JSON.parse(JSON.stringify(proj.settings)),{}),back=await readSourceZip(new Uint8Array(await makeZip([...x.files]).arrayBuffer()));
 assert.deepEqual([...f].filter(([k,v])=>!Buffer.from(v).equals(Buffer.from(back.get(k)))).map(([k])=>k),[B,O]);
 assert.deepEqual((await importSourceEntries(back,'Economy reopened')).inventory.features.filter(r=>r.category==='Economy').map(r=>r.value),Object.values(values));
 const zero=applySourceGameplayOptions(f,engine,{[prize]:0,[loss]:0});
 const reward=s=>fn(t(s.get(B)),'static void Cmd_getmoneyreward(void)');
 const lossFn=s=>fn(t(s.get(O)),ee?'void DoWhiteOut(void)':'u32 ComputeWhiteOutMoneyLoss(void)');
 const src=t(f.get(M)),wallet=['u32 GetMoney(u32 *moneyPtr)','void SetMoney(u32 *moneyPtr, u32 newValue)','void AddMoney(u32 *moneyPtr, u32 toAdd)','void RemoveMoney(u32 *moneyPtr, u32 toSub)'].map(sig=>fn(src,sig)).join('\n');
 const c=`
#include <stdint.h>
#include <assert.h>
typedef uint8_t u8;typedef uint16_t u16;typedef uint32_t u32;
#define MAX_MONEY 999999
#define TRAINER_SECRET_BASE 99
#define F_TRAINER_PARTY_CUSTOM_MOVESET 1
#define F_TRAINER_PARTY_HELD_ITEM 2
#define BATTLE_TYPE_DOUBLE 1
#define BATTLE_TYPE_TWO_OPPONENTS 2
#define B_OUTCOME_WON 1
struct TrainerMonNoItemDefaultMoves{u8 lvl;};struct TrainerMonNoItemCustomMoves{u8 lvl;};struct TrainerMonItemDefaultMoves{u8 lvl;};struct TrainerMonItemCustomMoves{u8 lvl;};
static struct TrainerMonNoItemDefaultMoves mon={20};
struct Trainer {int partyFlags,partySize,trainerClass;union{const struct TrainerMonNoItemDefaultMoves*NoItemDefaultMoves;const struct TrainerMonNoItemCustomMoves*NoItemCustomMoves;const struct TrainerMonItemDefaultMoves*ItemDefaultMoves;const struct TrainerMonItemCustomMoves*ItemCustomMoves;}party;};
static struct Trainer gTrainers[3]={{0,1,1,{.NoItemDefaultMoves=&mon}},{0,1,1,{.NoItemDefaultMoves=&mon}},{0,1,1,{.NoItemDefaultMoves=&mon}}};
static struct {u8 classId,value;} gTrainerMoneyTable[]={{1,10},{255,0}};
static struct {struct {u8 levels[6];}party;}secret={{{20}}};
static struct {typeof(secret)*secretBase;}br={&secret},*gBattleResources=&br;
static struct {u32 moneyMultiplier;}bs={2},*gBattleStruct=&bs;
static struct {u32 money;}sb1,*gSaveBlock1Ptr=&sb1;
static struct {u32 encryptionKey;}sb2={123},*gSaveBlock2Ptr=&sb2;
static int gTrainerBattleOpponent_A=1,gTrainerBattleOpponent_B=2,gBattleOutcome=B_OUTCOME_WON,gBattleTypeFlags;
static u32 shown;static u8 instr[64],*gBattlescriptCurrInstr=instr;static int healed,warped,script;
#define PREPARE_WORD_NUMBER_BUFFER(b,n,m) (shown=(m))
#define T1_READ_PTR(p) (instr+32)
static void RunScriptImmediately(int n){script++;}static void HealPlayerParty(void){healed++;}
static void Overworld_ResetStateAfterWhiteOut(void){}static void SetWarpDestinationToLastHealLocation(void){}static void WarpIntoMap(void){warped++;}
#define EventScript_WhiteOut 1
static u8 CountBadgesForOverworldWhiteOutLossCalculation(void){return 0;}
static u8 GetPlayerPartyHighestLevel(void){return 20;}
static const u8 sWhiteOutMoneyLossMultipliers[]={2,4,6,9,12,16,20,25,30};
${wallet}
${ee?'':lossFn(back)}
${ee?fn(t(f.get(B)),'static u32 GetTrainerMoneyToGive(u16 trainerId)'):''}
${reward(back)}
${rename(reward(zero),'Cmd_getmoneyreward','ZeroReward')}
${ee?lossFn(back):''}
${rename(lossFn(zero),ee?'DoWhiteOut':'ComputeWhiteOutMoneyLoss', 'ZeroLoss')}
int main(void){
 SetMoney(&sb1.money,0);Cmd_getmoneyreward();assert(shown==3200&&GetMoney(&sb1.money)==3200);
 gBattleTypeFlags=${ee?'BATTLE_TYPE_TWO_OPPONENTS':'BATTLE_TYPE_DOUBLE'};Cmd_getmoneyreward();assert(shown==6400&&GetMoney(&sb1.money)==9600);
 gBattleTypeFlags=0;ZeroReward();assert(shown==0&&GetMoney(&sb1.money)==9600);
 gTrainerBattleOpponent_A=TRAINER_SECRET_BASE;Cmd_getmoneyreward();assert(shown==1600&&GetMoney(&sb1.money)==11200);
 gTrainerBattleOpponent_A=1;mon.lvl=255;bs.moneyMultiplier=255;gTrainerMoneyTable[0].value=255;Cmd_getmoneyreward();assert(shown==99999);
 SetMoney(&sb1.money,999990);Cmd_getmoneyreward();assert(GetMoney(&sb1.money)==999999);
 ${ee?'SetMoney(&sb1.money,101);DoWhiteOut();assert(GetMoney(&sb1.money)==25&&healed==1&&warped==1&&script==1);SetMoney(&sb1.money,101);ZeroLoss();assert(GetMoney(&sb1.money)==101&&healed==2);':'SetMoney(&sb1.money,1000);assert(ComputeWhiteOutMoneyLoss()==400&&ZeroLoss()==0);SetMoney(&sb1.money,200);assert(ComputeWhiteOutMoneyLoss()==200);gBattleOutcome=0;Cmd_getmoneyreward();assert(shown==200&&GetMoney(&sb1.money)==200);'}
 return 0;
}
`;
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pb-economy-c-'));try{fs.writeFileSync(path.join(dir,'test.c'),c);execFileSync('cc',['-std=gnu99',path.join(dir,'test.c'),'-o',path.join(dir,'test')]);execFileSync(path.join(dir,'test'));}finally{fs.rmSync(dir,{recursive:true,force:true});}
});

test('Emerald FireRed-style blackout uses reviewed badge/party ABI, exact reset and ZIP reattach',{skip:!process.env.PB_ECONOMY_FIXTURES},async()=>{
 const folder=path.join(process.env.PB_ECONOMY_FIXTURES,'pokeemerald');
 const f=new Map([['Makefile',b('ROM_NAME = pokeemerald')],['src/main.c',b('')],['include/global.h',b('')],['data/layouts/layouts.json',b('{}')]]);
 for(const [target,source]of [[O,'overworld.c'],[M,'money.c'],['src/pokemon.c','pokemon.c'],['src/event_data.c','event_data.c'],['include/pokemon.h','pokemon-main.h'],['include/constants/flags.h','flags.h']])f.set(target,new Uint8Array(fs.readFileSync(path.join(folder,source))));
 const setting=rows(f,'pokeemerald').find(r=>r.id===em);assert.equal(setting.max,101);assert.equal(setting.value,50);
 const edited=applySourceGameplayOptions(f,'pokeemerald',{[em]:101});assert.equal(rows(edited,'pokeemerald').find(r=>r.id===em).value,101);
 assert.deepEqual(applySourceGameplayOptions(edited,'pokeemerald',{[em]:50}),f);
 const unsupported=new Map(f);unsupported.delete('src/event_data.c');assert.equal(rows(unsupported,'pokeemerald').find(r=>r.id===em).max,100);assert.throws(()=>applySourceGameplayOptions(unsupported,'pokeemerald',{[em]:101}),/verified stock/);
 const p=await importSourceEntries(f,'Blackout');p.settings.features={[em]:101};
 const zipped=prepareSourceExport(p.files,JSON.parse(JSON.stringify(p.settings)),{}),back=await readSourceZip(new Uint8Array(await makeZip([...zipped.files]).arrayBuffer()));
 assert.deepEqual([...f].filter(([k,v])=>!Buffer.from(v).equals(Buffer.from(back.get(k)))).map(([k])=>k),[O]);
 assert.equal((await importSourceEntries(back,'Blackout reopened')).inventory.features.find(x=>x.id===em).value,101);
 const body=fn(t(edited.get(O)),'void DoWhiteOut(void)');const c=`
 #include <stdint.h>
 #include <stddef.h>
 #include <assert.h>
 typedef uint8_t u8;typedef uint16_t u16;typedef uint32_t u32;typedef int32_t s32;
 #define NELEMS(x) (sizeof(x)/sizeof((x)[0]))
 #define PARTY_SIZE 6
 #define FLAG_BADGE01_GET 0x867
 #define FLAG_BADGE02_GET 0x868
 #define FLAG_BADGE03_GET 0x869
 #define FLAG_BADGE04_GET 0x86a
 #define FLAG_BADGE05_GET 0x86b
 #define FLAG_BADGE06_GET 0x86c
 #define FLAG_BADGE07_GET 0x86d
 #define FLAG_BADGE08_GET 0x86e
 #define MON_DATA_SANITY_HAS_SPECIES 5
 #define MON_DATA_SANITY_IS_EGG 6
 #define MON_DATA_LEVEL 56
 #define EventScript_WhiteOut 1
 struct Mon{u8 valid,egg,level;};static struct Mon gPlayerParty[PARTY_SIZE];
 static struct{u32 money;}sb,*gSaveBlock1Ptr=&sb;static u8 badgeCount;static int healed,warped,script;
 static u32 GetMoney(u32*p){return *p;}static void SetMoney(u32*p,u32 v){*p=v;}
 static u8 FlagGet(u16 id){return id>=0x867&&id<0x867+badgeCount;}
 static u8 GetMonData(struct Mon*m,int field,void*p){return field==5?m->valid:field==6?m->egg:m->level;}
 static void RunScriptImmediately(int n){script++;}static void HealPlayerParty(void){healed++;}
 static void Overworld_ResetStateAfterWhiteOut(void){}static void SetWarpDestinationToLastHealLocation(void){}static void WarpIntoMap(void){warped++;}
 ${body}
 int main(void){gPlayerParty[0]=(struct Mon){1,0,5};sb.money=3001;DoWhiteOut();assert(sb.money==2961);
 badgeCount=8;gPlayerParty[1]=(struct Mon){1,0,60};gPlayerParty[2]=(struct Mon){1,1,100};gPlayerParty[3]=(struct Mon){0,0,99};
 sb.money=12345;DoWhiteOut();assert(sb.money==5145);sb.money=15;DoWhiteOut();assert(sb.money==0);assert(healed==3&&warped==3&&script==3);return 0;}
 `;
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pb-blackout-'));try{fs.writeFileSync(path.join(dir,'test.c'),c);execFileSync('cc',['-std=c99',path.join(dir,'test.c'),'-o',path.join(dir,'test')]);execFileSync(path.join(dir,'test'));}finally{fs.rmSync(dir,{recursive:true,force:true});}
});
