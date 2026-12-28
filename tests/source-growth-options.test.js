import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {createHash} from 'node:crypto';import {execFileSync} from 'node:child_process';
import {sourceBytes as b,sourceText as t,readSourceZip} from '../dist/source-archive.js';
import {sourceGameplayOptions,applySourceGameplayOptions} from '../dist/source-gameplay-options.js';
import {importSourceEntries,prepareSourceExport} from '../dist/source-project.js';import {makeZip} from '../dist/zip.js';
const H='include/constants/pokemon.h',P='src/pokemon.c',PH='include/pokemon.h',B='src/battle_script_commands.c',C='src/battle_controllers.c',CP='src/battle_controller_player.c',CH='include/battle_controllers.h';
const ids=[H+'::SHINY_ODDS',B+'::POKEBACON_WILD_EXP_PERCENT',B+'::POKEBACON_TRAINER_EXP_PERCENT'];
const filenames=['pokemon.h','pokemon.c','pokemon-main.h','battle_script_commands.c','battle_controllers.c','battle_controller_player.c','battle_controllers.h'],paths=[H,P,PH,B,C,CP,CH];
const pins={
 pokefirered:['21c678744f21693825a0c03bb73efa77a256af8b','66a5c3d233e8b1b85fe5045aeb6667332cd61d4c','414dc41767295aed38f299e8495c5e2f8d25ddc9','67f90a37044db87091b2174f78fe1e31ad2ef10d','a2662c39a6f66adb48b38d7b5797f8be54a6cc6b','d8e1fe71e4e06303476313c15ab371fee1f82139','334485c15be1e7ad2327f96417b7c73be3567c51'],
 pokeemerald:['b8b27fc6d9dc3a797b2953fd220bddd67d51987b','4b5c197140eb7b21f4fb3377d4cbe3d1a4c01eb0','1794ab37c1d690eb746382aa6c1662ce3792516c','3af09ec7a281b99508f5e0170bb15f535d11df47','5357f40ccbc726308216bd5fbf21ed93979ed1f0','45bf1a17edaa8050a532f23993acee0a82291028','9df6ec8a11c297b6b89cd836349330acefa5f3ce']
};
const rows=(f,e)=>sourceGameplayOptions(f,e).filter(r=>r.category==='Pokémon & growth');
const obj=v=>Object.fromEntries(ids.map((id,i)=>[id,v[i]]));
const fn=(s,sig)=>{const at=s.indexOf(sig+'\n{');assert.ok(at>=0,sig);return s.slice(at,s.indexOf('\n}',at)+2)};
test('growth options refuse unknown profiles and unsafe values',()=>{
 const f=new Map;assert.deepEqual(rows(f,'pokeemerald'),[]);
 for(const [id,v] of [[ids[0],-1],[ids[0],32769],[ids[1],0],[ids[2],501],[ids[2],1.5]])assert.throws(()=>applySourceGameplayOptions(f,'pokeemerald',{[id]:v}),/Invalid setting/);
 assert.throws(()=>applySourceGameplayOptions(f,'pokeemerald',{[ids[0]]:16}),/implementation changed/);
});
for(const [engine,hashes] of Object.entries(pins))test(engine+' exact shiny and independent EXP source controls, ZIP and compiled C checks',{skip:!process.env.PB_GROWTH_FIXTURES},async()=>{
 const ee=engine==='pokeemerald',files=paths.map((p,i)=>{
  const v=fs.readFileSync(path.join(process.env.PB_GROWTH_FIXTURES,engine,filenames[i]));
  assert.equal(createHash('sha1').update('blob '+v.length+'\0').update(v).digest('hex'),hashes[i]);return [p,v];
 });
 const defaults=[8,100,100],values=[16,175,250];
 for(const eol of ['\n','\r\n']){
  const f=new Map(files.map(([p,v])=>[p,b(v.toString().replaceAll('\r\n','\n').replaceAll('\n',eol))]));
  assert.deepEqual(rows(f,engine).map(r=>r.value),defaults);assert.deepEqual(rows(f,'cfru'),[]);
  const x=applySourceGameplayOptions(f,engine,obj(values));assert.deepEqual(rows(x,engine).map(r=>r.value),values);
  assert.deepEqual(applySourceGameplayOptions(x,engine,obj(defaults)),f);
  const other=applySourceGameplayOptions(x,engine,{[ids[1]]:100,[ids[0]]:32768});assert.deepEqual(rows(other,engine).map(r=>r.value),[32768,100,250]);
  const corrupt=new Map(x);corrupt.set(B,b(t(x.get(B)).replace('3276700 / pbExpScale','3276701 / pbExpScale')));
  assert.equal(rows(corrupt,engine).length,1);
  const malformed=new Map(f);malformed.set(P,b(t(f.get(P)).replace('shinyValue < SHINY_ODDS','shinyValue <= SHINY_ODDS')));
  assert.ok(!rows(malformed,engine).some(r=>r.id===ids[0]));
  const controller=new Map(f);controller.set(CP,b(t(f.get(CP)).replace('s16 expPointsToGive','u16 expPointsToGive')));
  assert.equal(rows(controller,engine).length,1);
 }
 const f=new Map([['Makefile',b('ROM_NAME = '+engine)],['src/main.c',b('')],['include/global.h',b('')],['data/layouts/layouts.json',b('{}')],...files]);
 const p=await importSourceEntries(f,'Growth');p.settings.features=obj(values);
 const out=prepareSourceExport(p.files,JSON.parse(JSON.stringify(p.settings)),{}),back=await readSourceZip(new Uint8Array(await makeZip([...out.files]).arrayBuffer()));
 assert.deepEqual([...f].filter(([k,v])=>!Buffer.from(v).equals(Buffer.from(back.get(k)))).map(([k])=>k),[H,B]);
 assert.deepEqual((await importSourceEntries(back,'Growth reopened')).inventory.features.filter(r=>r.category==='Pokémon & growth').map(r=>r.value),values);
 const orig=t(f.get(P)),macro=t(f.get(PH)).match(/^#define GET_SHINY_VALUE.*$/m)[0],pred=fn(orig,(ee?'':'static ')+'bool8 IsShinyOtIdPersonality(u32 otId, u32 personality)');
 const pal=fn(orig,'const struct CompressedSpritePalette *GetMonSpritePalStructFromOtIdPersonality(u16 species, u32 otId , u32 personality)');
 const create=orig.slice(orig.indexOf('    if (otIdType == OT_ID_RANDOM_NO_SHINY)'),orig.indexOf('    else if (otIdType == OT_ID_PRESET)',orig.indexOf('    if (otIdType == OT_ID_RANDOM_NO_SHINY)')));
 assert.ok(create.includes('while (shinyValue < SHINY_ODDS)'));
 const expBlock=(m)=>{const body=t(m.get(B));const st=body.indexOf('                    // PokeBacon: experience percent '),end=body.indexOf('                    PREPARE_WORD_NUMBER_BUFFER(gBattleTextBuff3, 5, gBattleMoveDamage);',st);assert.ok(st>=0&&end>st);return body.slice(st,end);};
 const other=applySourceGameplayOptions(f,engine,{[ids[1]]:100,[ids[2]]:1});
 const max=applySourceGameplayOptions(f,engine,{[ids[1]]:500,[ids[2]]:500});
 const emit=fn(t(f.get(C)),'void BtlController_EmitExpUpdate(u8 bufferId, u8 partyId, u16 expPoints)');
 const c=`
#include <stdint.h>
#include <assert.h>
typedef uint8_t bool8;typedef uint8_t u8;typedef uint16_t u16;typedef uint32_t u32;typedef int16_t s16;typedef int32_t s32;
#define TRUE 1
#define FALSE 0
#define HIHALF(n) ((u16)((n)>>16))
#define LOHALF(n) ((u16)(n))
${macro}
struct CompressedSpritePalette{int a;};static struct CompressedSpritePalette gMonPaletteTable[3],gMonShinyPaletteTable[3];
#define OT_ID_RANDOM_NO_SHINY 2
static int calls;static u32 nextRandom;static u32 Random32(void){calls++;return calls==1?0:nextRandom;}
${[0,8,16,32768].map(v=>`#define SHINY_ODDS ${v}
${pred.replace('IsShinyOtIdPersonality','Check'+v)}
${pal.replace('GetMonSpritePalStructFromOtIdPersonality','Pal'+v)}
static u32 Generate${v}(u32 personality){u32 value=9;u8 otIdType=2;${create}return value;}
#undef SHINY_ODDS`).join('\n')}
#define BATTLE_TYPE_TRAINER 8
static s32 gBattleMoveDamage;static u32 gBattleTypeFlags;
static int Scale(s32 v,u32 f){gBattleMoveDamage=v;gBattleTypeFlags=f;${expBlock(back)}return gBattleMoveDamage;}
static int Other(s32 v,u32 f){gBattleMoveDamage=v;gBattleTypeFlags=f;${expBlock(other)}return gBattleMoveDamage;}
static int Max(s32 v,u32 f){gBattleMoveDamage=v;gBattleTypeFlags=f;${expBlock(max)}return gBattleMoveDamage;}
#define CONTROLLER_EXPUPDATE 4
static u8 sBattleBuffersTransferData[4];static void PrepareBufferDataTransfer(u8 buf,u8 *data,int n){assert(n==4&&data[0]==CONTROLLER_EXPUPDATE);}
${emit}
int main(void){
 for(u32 n=0;n<65536;n++){
  assert(Check0(0,n)==0&&Check8(0,n)==(n<8)&&Check16(0,n)==(n<16)&&Check32768(0,n)==(n<32768));
  assert(Pal16(1,0,n)==(n<16?&gMonShinyPaletteTable[1]:&gMonPaletteTable[1]));
 }
 calls=0;nextRandom=16;assert(Generate16(0)==16&&calls==2);
 calls=0;nextRandom=32768;assert(Generate32768(0)==32768&&calls==2);
 calls=0;assert(Generate0(0)==0&&calls==1);
 assert(Scale(200,0)==350&&Scale(200,BATTLE_TYPE_TRAINER)==500);
 assert(Scale(0,0)==0&&Other(1,BATTLE_TYPE_TRAINER)==1&&Other(35000,0)==35000);
 assert(Max(2147483647,0)==32767&&Max(6554,0)==32767&&Max(6553,0)==32765);
 BtlController_EmitExpUpdate(0,1,Max(100000,BATTLE_TYPE_TRAINER));
 assert((s16)(sBattleBuffersTransferData[2]|sBattleBuffersTransferData[3]<<8)==32767);
 return 0;
}
`;
 const d=fs.mkdtempSync(path.join(os.tmpdir(),'pb-growth-c-'));try{fs.writeFileSync(path.join(d,'test.c'),c);execFileSync('cc',['-std=gnu99',path.join(d,'test.c'),'-o',path.join(d,'test')]);execFileSync(path.join(d,'test'));}finally{fs.rmSync(d,{recursive:true,force:true});}
});
