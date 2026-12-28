import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';import path from 'node:path';import os from 'node:os';
import {createHash} from 'node:crypto';import {execFileSync} from 'node:child_process';
import {sourceBytes as b,sourceText as t,readSourceZip} from '../dist/source-archive.js';
import {sourceGameplayOptions,applySourceGameplayOptions} from '../dist/source-gameplay-options.js';
import {importSourceEntries,prepareSourceExport} from '../dist/source-project.js';
import {makeZip} from '../dist/zip.js';
const C='src/daycare.c',H='include/constants/daycare.h',G='include/global.h',names=['EGG_PRODUCTION_INTERVAL','EGG_HATCH_INTERVAL','EGG_LOW_CHANCE','EGG_MEDIUM_CHANCE','EGG_HIGH_CHANCE'];
const ids=names.map(n=>C+'::POKEBACON_'+n),stock=[256,256,20,50,70],values=[4,3,0,75,100];
const opts=(f,e)=>sourceGameplayOptions(f,e).filter(r=>ids.includes(r.id)),change=vs=>Object.fromEntries(vs.map((v,i)=>[ids[i],v]));
const pins={pokefirered:['efa5a951e7ecca5ba6c22d17ca9dfe86a0284d07','65ae403a2773415166d6d36d49f6b894caf2cbed','77155b09014aa854fcf87260e6ad2969e222da53'],pokeemerald:['ef4eaabb531c483187dd30f8b227c26d04d28f47','e412d2ab770706c1cb1b813dbe13243eef3b7189','f6248506501a8018512dd572accf13df19342f9d']};
test('reject unsupported or malformed Day Care settings',()=>{
 const f=new Map([[C,b('int arbitrary(void) {return 0;}')],[G,b('')],[H,b('')]]);
 for(const [i,v] of [[0,0],[0,4097],[1,0],[1,257],[2,-1],[3,101],[4,1.5],[4,'20']])assert.throws(()=>applySourceGameplayOptions(f,'pokeemerald',{[ids[i]]:v}),/Invalid setting/);
 assert.deepEqual(opts(f,'pokeemerald'),[]);assert.throws(()=>applySourceGameplayOptions(f,'pokeemerald',change(values)),/implementation changed/);
});
for(const [engine,pin] of Object.entries(pins))test(engine+' exact Day Care export, restoration and compiled semantics',{skip:!process.env.PB_DAYCARE_FIXTURES},async()=>{
 const dir=path.join(process.env.PB_DAYCARE_FIXTURES,engine);
 const raw=['daycare.c','daycare-constants.h','global.h'].map((n,i)=>{const data=fs.readFileSync(path.join(dir,n));assert.equal(createHash('sha1').update('blob '+data.length+'\0').update(data).digest('hex'),pin[i]);return data;});
 for(const eol of ['\n','\r\n']){
  const f=new Map([C,H,G].map((n,i)=>[n,b(raw[i].toString().replaceAll('\r\n','\n').replaceAll('\n',eol))]));
  assert.deepEqual(opts(f,engine).map(r=>r.value),stock);assert.deepEqual(opts(f,'cfru'),[]);
  const edited=applySourceGameplayOptions(f,engine,change(values));
  assert.deepEqual(opts(edited,engine).map(r=>r.value),values);assert.deepEqual(edited.get(G),f.get(G));assert.deepEqual(edited.get(H),f.get(H));
  assert.deepEqual(applySourceGameplayOptions(edited,engine,change(stock)),f);
  for(const [file,needle,repl] of [[C,'TriggerPendingDaycareEgg();','Changed();'],[C,'return PARENTS_INCOMPATIBLE;','return 100;'],[H,'PARENTS_LOW_COMPATIBILITY  20','PARENTS_LOW_COMPATIBILITY  21'],[G,'u8 stepCounter;','u16 stepCounter;']]){
   const bad=new Map(f);assert.ok(t(bad.get(file)).includes(needle));bad.set(file,b(t(bad.get(file)).replace(needle,repl)));assert.deepEqual(opts(bad,engine),[]);assert.throws(()=>applySourceGameplayOptions(bad,engine,change(values)),/implementation changed/);
  }
 }
 const f=new Map([['Makefile',b('ROM_NAME = '+engine)],['src/main.c',b('')],['data/layouts/layouts.json',b('{}')],[C,raw[0]],[H,raw[1]],[G,raw[2]]]);
 const project=await importSourceEntries(f,'Reviewed Day Care');project.settings.features=change(values);const out=prepareSourceExport(project.files,JSON.parse(JSON.stringify(project.settings)),{}),back=await readSourceZip(new Uint8Array(await makeZip([...out.files]).arrayBuffer()));
 assert.deepEqual([...f].filter(([k,v])=>!Buffer.from(v).equals(Buffer.from(back.get(k)))).map(([k])=>k),[C]);assert.deepEqual((await importSourceEntries(back,'Reopened')).inventory.features.filter(r=>ids.includes(r.id)).map(r=>r.value),values);
 const str=t(back.get(C)),sig='static bool8 TryProduceOrHatchEgg(struct DayCare *daycare)',start=str.indexOf(sig+'\n{');assert.ok(start>=0);
 const fn=str.slice(start,str.indexOf('\n}',start)+2);
 const harness=`#include <stdint.h>
#include <limits.h>
#include <assert.h>
#include <string.h>
typedef uint8_t u8; typedef uint8_t bool8; typedef uint16_t u16; typedef uint32_t u32;
#define TRUE 1
#define FALSE 0
#define DAYCARE_MON_COUNT 2
#define PARENTS_LOW_COMPATIBILITY 20
#define PARENTS_MED_COMPATIBILITY 50
#define PARENTS_MAX_COMPATIBILITY 70
#define MON_DATA_SANITY_HAS_SPECIES 1
#define MON_DATA_IS_EGG 2
#define MON_DATA_SANITY_IS_BAD_EGG 3
#define MON_DATA_FRIENDSHIP 4
struct BoxPokemon {int hasSpecies;};
struct DaycareMon {struct BoxPokemon mon;u32 steps;};
struct DayCare {struct DaycareMon mons[2];u32 offspringPersonality;u8 stepCounter;};
struct Pokemon {int egg,bad;u32 cycles;};
static struct Pokemon gPlayerParty[3];
static int gPlayerPartyCount,gSpecialVar_0x8004;
static struct DayCare d;
static int compatibility,checks,triggered;static u16 randomValue;
static int GetBoxMonData(struct BoxPokemon*m,int kind){assert(kind==1);return m->hasSpecies;}
static int GetDaycareCompatibilityScore(struct DayCare* x){assert(x==&d);return compatibility;}
static u16 Random(void){checks++;return randomValue;}
static void TriggerPendingDaycareEgg(void){d.offspringPersonality=1;triggered++;}
static u32 GetMonData(struct Pokemon*m,int kind){return kind==2?m->egg:kind==3?m->bad:m->cycles;}
static void SetMonData(struct Pokemon*m,int kind,u32*v){assert(kind==4);m->cycles=*v;}
static u8 GetEggCyclesToSubtract(void){return 2;}
${fn}
static void reset(int score,u16 rng){memset(&d,0,sizeof d);memset(gPlayerParty,0,sizeof gPlayerParty);d.mons[0].mon.hasSpecies=d.mons[1].mon.hasSpecies=1;compatibility=score;randomValue=rng;triggered=checks=gPlayerPartyCount=0;}
static void walk(int n){for(int i=0;i<n;i++)assert(!TryProduceOrHatchEgg(&d));}
int main(void){
 reset(70,USHRT_MAX);walk(2);assert(checks==0);walk(1);assert(checks==1&&triggered==1);walk(12);assert(checks==1&&triggered==1);
 reset(20,0);walk(11);assert(checks==3&&!triggered);
 reset(0,0);walk(11);assert(checks==3&&!triggered);
 reset(50,65535*74/100);walk(3);assert(triggered==1);
 reset(50,65535*76/100);walk(3);assert(!triggered);
 reset(70,0);d.mons[1].mon.hasSpecies=0;walk(20);assert(!checks);
 reset(0,0);gPlayerPartyCount=3;gPlayerParty[0]=(struct Pokemon){1,0,4};gPlayerParty[1]=(struct Pokemon){1,1,0};gPlayerParty[2]=(struct Pokemon){0,0,0};
 walk(2);assert(gPlayerParty[0].cycles==4);walk(1);assert(gPlayerParty[0].cycles==${engine==='pokeemerald'?2:3});
 walk(${engine==='pokeemerald'?3:9});assert(gPlayerParty[0].cycles==0);walk(2);assert(TryProduceOrHatchEgg(&d));assert(gSpecialVar_0x8004==0);
 return 0;
}`;
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'pb-daycare-'));try{fs.writeFileSync(path.join(tmp,'daycare.c'),harness);execFileSync('cc',['-std=c99','-O2',path.join(tmp,'daycare.c'),'-o',path.join(tmp,'daycare')]);execFileSync(path.join(tmp,'daycare'));}finally{fs.rmSync(tmp,{recursive:true,force:true});}
});
