import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';import path from 'node:path';import os from 'node:os';
import {createHash} from 'node:crypto';import {execFileSync} from 'node:child_process';
import {sourceBytes as b,sourceText as t,readSourceZip} from '../dist/source-archive.js';
import {sourceGameplayOptions,applySourceGameplayOptions} from '../dist/source-gameplay-options.js';
import {importSourceEntries,prepareSourceExport} from '../dist/source-project.js';
import {makeZip} from '../dist/zip.js';
const C='src/field_player_avatar.c',S=C+'::POKEBACON_SIMPLE_FISHING',ids=['OLD_ROD_BITE_CHANCE','GOOD_ROD_BITE_CHANCE','SUPER_ROD_BITE_CHANCE','OLD_ROD_REEL_FRAMES','GOOD_ROD_REEL_FRAMES','SUPER_ROD_REEL_FRAMES','FISHING_ABILITY_BONUS'].map(n=>C+'::POKEBACON_'+n);
const stock=[50,50,50,36,33,30,85],values=[0,50,100,24,90,600,25];
const change=vs=>Object.fromEntries(vs.map((v,i)=>[ids[i],v])),opts=(f,e)=>sourceGameplayOptions(f,e).filter(x=>ids.includes(x.id));
const pins={pokefirered:'ef086dda3a6bf2d175861d6a7be1831790208ecb',pokeemerald:'5b22ff74c38fefbc3606945ac7f35f3bec303b3c'};
test('reject invalid fishing edits and unknown source',()=>{
 const f=new Map([[C,b('void nonsense(void) {}')]]);assert.deepEqual(opts(f,'pokeemerald'),[]);
 for(const [i,v] of [[0,-1],[1,101],[2,2.5],[3,0],[4,601],[5,'60'],[6,101]])assert.throws(()=>applySourceGameplayOptions(f,'pokeemerald',{[ids[i]]:v}),/Invalid setting/);
 assert.throws(()=>applySourceGameplayOptions(f,'pokeemerald',change(values)),/implementation changed/);
});
for(const [engine,pin] of Object.entries(pins))test(engine+' exact fishing controls roundtrip and compiled C semantics',{skip:!process.env.PB_FISH_FIXTURES},async()=>{
 const em=engine==='pokeemerald',n=em?7:6,raw=fs.readFileSync(path.join(process.env.PB_FISH_FIXTURES,engine,'field_player_avatar.c'));
 assert.equal(createHash('sha1').update('blob '+raw.length+'\0').update(raw).digest('hex'),pin);
 for(const eol of ['\n','\r\n']){
  const f=new Map([[C,b(raw.toString().replaceAll('\r\n','\n').replaceAll('\n',eol))]]);
  assert.deepEqual(opts(f,engine).map(r=>r.value),stock.slice(0,n));assert.deepEqual(opts(f,'cfru'),[]);
  const mixed=em?applySourceGameplayOptions(f,engine,{[S]:true}):f;
  const edited=applySourceGameplayOptions(mixed,engine,change(values.slice(0,n)));
  assert.deepEqual(opts(edited,engine).map(r=>r.value),values.slice(0,n));
  if(em)assert.equal(sourceGameplayOptions(edited,engine).find(r=>r.id===S).value,true);
  assert.deepEqual(applySourceGameplayOptions(edited,engine,change(stock.slice(0,n))),mixed);
  if(em)assert.deepEqual(applySourceGameplayOptions(edited,engine,{...change(stock),[S]:false}),f);
  for(const [needle,repl] of [['Random() & 1','Random() & 3'],['task->tFrameCounter >= reelTimeouts','task->tFrameCounter > reelTimeouts'],['#define FISHING_NO_BITE 11','#define FISHING_NO_BITE 10'],['FishingWildEncounter(task->tFishingRod);','Changed();']]){
   const bad=new Map(f);assert.ok(t(bad.get(C)).includes(needle));bad.set(C,b(t(bad.get(C)).replace(needle,repl)));assert.deepEqual(opts(bad,engine),[]);assert.throws(()=>applySourceGameplayOptions(bad,engine,change(values.slice(0,n))),/implementation changed/);
  }
 }
 const f=new Map([['Makefile',b('ROM_NAME = '+engine)],['src/main.c',b('')],['include/global.h',b('')],['data/layouts/layouts.json',b('{}')],[C,raw]]);
 const project=await importSourceEntries(f,'Reviewed Fishing');project.settings.features=change(values.slice(0,n));
 const out=prepareSourceExport(project.files,JSON.parse(JSON.stringify(project.settings)),{}),back=await readSourceZip(new Uint8Array(await makeZip([...out.files]).arrayBuffer()));
 assert.deepEqual([...f].filter(([k,v])=>!Buffer.from(v).equals(Buffer.from(back.get(k)))).map(([k])=>k),[C]);
 assert.deepEqual((await importSourceEntries(back,'Reopened')).inventory.features.filter(r=>ids.includes(r.id)).map(r=>r.value),values.slice(0,n));
 const str=t(back.get(C)),bite=em?'Fishing_CheckForBite':'Fishing6',reel=em?'Fishing_WaitForA':'Fishing8';
 const fn=name=>{const at=str.indexOf('static bool8 '+name+'(struct Task *task)\n{');assert.ok(at>=0);return str.slice(at,str.indexOf('\n}',at)+2);};
 const harness=`#include <stdint.h>
#include <assert.h>
typedef uint8_t u8;typedef uint8_t bool8;typedef int16_t s16;
#define TRUE 1
#define FALSE 0
#define OLD_ROD 0
#define GOOD_ROD 1
#define SUPER_ROD 2
#define FISHING_NO_BITE 11
#define FISHING_GOT_AWAY 12
#define ABILITY_SUCTION_CUPS 1
#define ABILITY_STICKY_HOLD 2
#define MON_DATA_SANITY_IS_EGG 1
#define A_BUTTON 1
#define JOY_NEW(k) (gMain.newKeys & (k))
struct Task {int tStep,tFishingRod,tFrameCounter;};
static struct {int spriteId;} gPlayerAvatar;
static struct {int newKeys;} gMain;
static int gSprites[1],gPlayerParty[1],map,egg,ability,anim,rolls,rng[2];
static int Random(void){assert(rolls<2);return rng[rolls++];}
static int DoesCurrentMapHaveFishingMons(void){return map;}
static int GetMonData(int*p,int what){return egg;}
static int GetMonAbility(int*p){return ability;}
static int GetPlayerFacingDirection(void){return 0;}
static int GetFishingBiteDirectionAnimNum(int d){return d;}
static void StartSpriteAnim(int*p,int d){anim++;}
static void AlignFishingAnimationFrames(${em?'void':'int *p'}){}
${fn(bite)}
${fn(reel)}
static void reset(int hasMap,int lead,int isEgg,int first,int second){map=hasMap;ability=lead;egg=isEgg;rng[0]=first;rng[1]=second;rolls=anim=gMain.newKeys=0;}
static int check(int rod,int expected,int count){struct Task t={5,rod,0};assert(${bite}(&t));assert(t.tStep==expected&&rolls==count);return anim;}
int main(void){
 reset(0,0,0,0,0);assert(check(2,11,0)==0);
 reset(1,0,0,0,0);assert(check(0,11,1)==0);
 reset(1,0,0,99,0);assert(check(2,6,1)==1);
 reset(1,0,0,98,0);assert(check(1,6,1)==1);
 reset(1,0,0,1,0);assert(check(1,11,1)==0);
 ${em?`reset(1,1,0,24,99);assert(check(0,6,1)==1);reset(1,2,0,25,0);assert(check(0,11,2)==0);reset(1,1,1,0,0);assert(check(0,11,1)==0);`:''}
 for(int rod=0;rod<3;rod++){
  int limits[3]={24,90,600};struct Task t={7,rod,limits[rod]-2};gMain.newKeys=0;
  assert(!${reel}(&t)&&t.tStep==7);assert(!${reel}(&t)&&t.tStep==12);
  t.tStep=7;t.tFrameCounter=limits[rod]-2;gMain.newKeys=1;
  assert(!${reel}(&t)&&t.tStep==8);
  t.tStep=7;t.tFrameCounter=limits[rod]-1;assert(!${reel}(&t)&&t.tStep==12);
 }
 return 0;
}`;
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'pb-fishing-'));try{fs.writeFileSync(path.join(tmp,'fishing.c'),harness);execFileSync('cc',['-std=c99','-O2',path.join(tmp,'fishing.c'),'-o',path.join(tmp,'fishing')]);execFileSync(path.join(tmp,'fishing'));}finally{fs.rmSync(tmp,{recursive:true,force:true});}
});
