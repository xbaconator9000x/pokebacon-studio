import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';import path from 'node:path';import os from 'node:os';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {sourceBytes as b,sourceText as t,readSourceZip} from '../dist/source-archive.js';
import {sourceGameplayOptions,applySourceGameplayOptions} from '../dist/source-gameplay-options.js';
import {importSourceEntries,prepareSourceExport} from '../dist/source-project.js';
import {makeZip} from '../dist/zip.js';
const I='src/item_use.c',W='src/wild_encounter.c',ids=[...['REPEL','SUPER_REPEL','MAX_REPEL'].map(n=>I+'::POKEBACON_'+n+'_STEPS'),W+'::POKEBACON_REPEL_ALL_LEVELS'];
const defaults=[0,0,0,false],values=[1500,0,65535,true],changes=vs=>Object.fromEntries(ids.map((id,i)=>[id,vs[i]])),rows=(f,e)=>sourceGameplayOptions(f,e).filter(r=>ids.includes(r.id));
const pins={pokefirered:['954f4821d469a342865875f4e36cd1abec91409f','fa358c0280880b741161fb14807beea6779d3060'],pokeemerald:['1884801d69f341abba8cff6f2699e503f0ccc8c8','e50855a573c09e3faec5c8f6d6bde6492789ce63']};
test('repel options reject invalid inputs and unsupported source',()=>{
 const f=new Map([[I,b('void unknown(void) {}')],[W,b('void unknown(void) {}')]]);
 assert.deepEqual(rows(f,'pokeemerald'),[]);
 for(const [i,v] of [[0,-1],[0,65536],[1,1.5],[2,'200'],[3,1]])assert.throws(()=>applySourceGameplayOptions(f,'pokeemerald',{[ids[i]]:v}),/Invalid setting/);
 assert.throws(()=>applySourceGameplayOptions(f,'pokeemerald',changes(values)),/implementation changed/);
});
for(const [engine,hashes] of Object.entries(pins))test(engine+' exact repel duration, source roundtrip and native C semantics',{skip:!process.env.PB_REPEL_FIXTURES},async()=>{
 const em=engine==='pokeemerald',files=[I,W].map((p,i)=>{
  const raw=fs.readFileSync(path.join(process.env.PB_REPEL_FIXTURES,engine,path.basename(p)));
  assert.equal(createHash('sha1').update('blob '+raw.length+'\0').update(raw).digest('hex'),hashes[i]);return [p,raw];
 });
 for(const eol of ['\n','\r\n']){
  const f=new Map(files.map(([p,v])=>[p,b(v.toString().replaceAll('\r\n','\n').replaceAll('\n',eol))]));
  assert.deepEqual(rows(f,engine).map(r=>r.value),defaults);assert.deepEqual(rows(f,'cfru'),[]);
  const edited=applySourceGameplayOptions(f,engine,changes(values));
  assert.deepEqual(rows(edited,engine).map(r=>r.value),values);
  assert.deepEqual(applySourceGameplayOptions(edited,engine,changes(defaults)),f);
  const later=applySourceGameplayOptions(edited,engine,{[ids[1]]:999,[ids[3]]:false});
  assert.deepEqual(rows(later,engine).map(r=>r.value),[1500,999,65535,false]);
  assert.deepEqual(applySourceGameplayOptions(later,engine,changes(defaults)),f);
  for(const [p,a,z] of [[W,'steps--;','steps -= 2;'],[W,'wildLevel < ourLevel','wildLevel <= ourLevel'],[I,'VAR_REPEL_STEP_COUNT) == 0','VAR_REPEL_STEP_COUNT) == 1']]){
   const bad=new Map(f);assert.ok(t(bad.get(p)).includes(a));bad.set(p,b(t(bad.get(p)).replace(a,z)));
   assert.ok(!rows(bad,engine).some(r=>r.id===ids[0]));assert.throws(()=>applySourceGameplayOptions(bad,engine,{[ids[0]]:10}),/implementation changed/);
  }
 }
 const f=new Map([['Makefile',b('ROM_NAME = '+engine)],['src/main.c',b('')],['include/global.h',b('')],['data/layouts/layouts.json',b('{}')],...files]);
 const proj=await importSourceEntries(f,'Repel');proj.settings.features=changes(values);
 const exported=prepareSourceExport(proj.files,JSON.parse(JSON.stringify(proj.settings)),{}),back=await readSourceZip(new Uint8Array(await makeZip([...exported.files]).arrayBuffer()));
 assert.deepEqual([...f].filter(([k,v])=>!Buffer.from(v).equals(Buffer.from(back.get(k)))).map(([k])=>k),[I,W]);
 assert.deepEqual((await importSourceEntries(back,'Repel reopened')).inventory.features.filter(r=>ids.includes(r.id)).map(r=>r.value),values);
 const fn=(s,sig)=>{const at=s.indexOf(sig+'\n{');assert.ok(at>=0);return s.slice(at,s.indexOf('\n}',at)+2)};
 const use=fn(t(back.get(I)),'static void Task_UseRepel(u8 taskId)'),counter=fn(t(back.get(W)),'bool8 UpdateRepelCounter(void)'),level=fn(t(back.get(W)),'static bool8 IsWildLevelAllowedByRepel(u8 wildLevel)');
 const normalLevel=fn(t(f.get(W)),'static bool8 IsWildLevelAllowedByRepel(u8 wildLevel)').replace('IsWildLevelAllowedByRepel','StockLevel');
 const c=`
#include <stdint.h>
#include <assert.h>
#include <stddef.h>
typedef uint8_t u8;typedef uint8_t bool8;typedef uint16_t u16;
#define TRUE 1
#define FALSE 0
#define ITEM_REPEL 1
#define ITEM_SUPER_REPEL 2
#define ITEM_MAX_REPEL 3
#define VAR_REPEL_STEP_COUNT 1
#define PYRAMID_LOCATION_NONE 0
#define QL_STATE_PLAYBACK 2
#define QL_EVENT_USED_ITEM 0
#define FONT_NORMAL 0
#define PARTY_SIZE 6
#define MON_DATA_HP 1
#define MON_DATA_IS_EGG 2
#define MON_DATA_LEVEL 3
static u16 steps,gSpecialVar_ItemId;static int consumed,expired,room,pike,pyramid,sound,gQuestLogState;
static int gStringVar4,EventScript_RepelWoreOff,CloseItemMessage,Task_ReturnToBagFromContextMenu,Task_CloseBattlePyramidBagMessage;
static u8 gPlayerParty[6][4]={{0,9,0,20}};
static unsigned GetMonData(u8 (*m)[4],int k){return (*m)[k];}
static int VarGet(int k){return steps;}static void VarSet(int k,u16 n){steps=n;}
static int InUnionRoom(void){return room;}static int InBattlePike(void){return pike;}static int CurrentBattlePyramidLocation(void){return pyramid;}
static void ScriptContext_SetupScript(int s){expired++;}
static int IsSEPlaying(void){return sound;}static void RemoveUsedItem(void){consumed++;}
static int GetItemHoldEffectParam(int id){return id==1?100:id==2?200:id==3?250:77;}
#define ItemId_GetHoldEffectParam GetItemHoldEffectParam
#define ItemUse_SetQuestLogEvent(...) ((void)0)
#define DisplayItemMessageInBag(...) ((void)0)
#define DisplayItemMessageInBattlePyramid(...) ((void)0)
#define DisplayItemMessage(...) ((void)0)
${use}
${counter}
${level}
${normalLevel}
int main(void){
 gSpecialVar_ItemId=1;sound=1;Task_UseRepel(0);assert(consumed==0 && steps==0);
 sound=0;Task_UseRepel(0);assert(consumed==1 && steps==1500);
 gSpecialVar_ItemId=2;Task_UseRepel(0);assert(steps==200);
 gSpecialVar_ItemId=3;Task_UseRepel(0);assert(steps==65535);
 gSpecialVar_ItemId=4;Task_UseRepel(0);assert(steps==77 && consumed==4);
 room=1;assert(!UpdateRepelCounter() && steps==77);room=0;
 ${em?'pike=1;assert(!UpdateRepelCounter() && steps==77);pike=0;pyramid=1;assert(!UpdateRepelCounter() && steps==77);pyramid=0;':'gQuestLogState=2;assert(!UpdateRepelCounter() && steps==77);gQuestLogState=0;'}
 assert(!UpdateRepelCounter() && steps==76);
 assert(!IsWildLevelAllowedByRepel(100) && !IsWildLevelAllowedByRepel(1));assert(StockLevel(20) && !StockLevel(19));
 steps=1;assert(UpdateRepelCounter() && steps==0 && expired==1);assert(IsWildLevelAllowedByRepel(1));assert(!UpdateRepelCounter() && expired==1);
 return 0;
}
`;
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pb-repel-c-'));try{fs.writeFileSync(path.join(dir,'test.c'),c);execFileSync('cc',['-std=c99',path.join(dir,'test.c'),'-o',path.join(dir,'test')]);execFileSync(path.join(dir,'test'));}finally{fs.rmSync(dir,{recursive:true,force:true});}
});
