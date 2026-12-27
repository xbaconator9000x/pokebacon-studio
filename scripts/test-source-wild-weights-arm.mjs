// Actual ARM7TDMI picker proof using the exact generated registry and native
// wrapper from a reviewed source export. Only RNG/lure and untouched default
// selectors are fixture stubs; the tested selection code is not reimplemented.
import assert from'node:assert/strict';import fs from'node:fs';import os from'node:os';import path from'node:path';import{execFileSync}from'node:child_process';import{nativeRuntime}from'./native-runtime.mjs';import{WILD_PROFILE_FILES,WILD_PROFILE_PIN,WILD_SOURCE_PATH,sourceWildCatalogue,snapshotSourceWildEdit,applySourceWildEdits}from'../dist/source-wild-encounters.js';import{WILD_WEIGHT_HOOK_PROFILE,WILD_WEIGHT_HEADER}from'../dist/source-wild-weights.js';
const root=path.resolve(process.argv[2]||'');assert.equal(execFileSync('git',['-C',root,'rev-parse','HEAD'],{encoding:'utf8'}).trim(),WILD_PROFILE_PIN);const bin=process.env.PB_ARM_BIN;if(!bin)throw Error('Set PB_ARM_BIN to the ARM toolchain bin directory.');const tool=name=>path.join(bin,'arm-none-eabi-'+name),env={...process.env,PATH:bin+':'+process.env.PATH},scratch=fs.mkdtempSync(path.join(os.tmpdir(),'pb-wild-arm-'));let emulator;
try{const files=new Map([...new Set([...Object.keys(WILD_PROFILE_FILES),...Object.keys(WILD_WEIGHT_HOOK_PROFILE),WILD_SOURCE_PATH])].map(p=>[p,fs.readFileSync(path.join(root,p))])),c=sourceWildCatalogue(files),land=c.records.get('MAP_ROUTE101:gRoute101:land_mons'),water=c.records.get('MAP_ROUTE103:gRoute103:water_mons'),fish=c.records.get('MAP_ROUTE103:gRoute103:fishing_mons'),rocks=[...c.records.values()].find(e=>e.field==='rock_smash_mons'&&!/FireRed|LeafGreen/.test(e.label));assert.ok(rocks);const data=[[land,[0,60,40,0,0,0,0,0,0,0,0,0],'LandMons','WILD_AREA_LAND'],[water,[10,0,0,0,90],'WaterMons','WILD_AREA_WATER'],[rocks,[0,0,100,0,0],'RockSmashMons','WILD_AREA_ROCKS'],[fish,[0,100,10,0,90,0,20,30,50,0],'FishingMons','WILD_AREA_FISHING']],edits=data.map(([r,w])=>snapshotSourceWildEdit(c,r.map,r.label,r.field,r.table,w)),out=applySourceWildEdits(files,files,{sourceWildEdits:edits});const src=Buffer.from(out.files.get('src/wild_encounter.c')).toString(),wrapper=src.slice(src.indexOf('// PB table-aware base slot choice.'),src.indexOf('u8 ChooseWildMonLevel('));assert.match(wrapper,/PB_SelectWeightedSlot/);
 const symbol=([r,,suffix])=>r.label+'_'+suffix+'Info',groups=[{i:0,first:0,count:12,rod:0},{i:1,first:0,count:5,rod:0},{i:2,first:0,count:5,rod:0},{i:3,first:0,count:2,rod:0},{i:3,first:2,count:3,rod:1},{i:3,first:5,count:5,rod:2}];fs.writeFileSync(path.join(scratch,'registry.h'),out.files.get(WILD_WEIGHT_HEADER));
 const prefix=`typedef unsigned char u8;typedef unsigned short u16;typedef unsigned int u32;typedef u8 bool8;
#define TRUE 1
#define FALSE 0
#define NULL ((void*)0)
#define EMERALD 1
#define NUM_LAND_MONS_ENCOUNTER_SLOTS 12
#define NUM_WATER_MONS_ENCOUNTER_SLOTS 5
#define NUM_ROCK_SMASH_MONS_ENCOUNTER_SLOTS 5
#define OLD_ROD 0
#define GOOD_ROD 1
#define SUPER_ROD 2
enum WildPokemonArea {WILD_AREA_LAND,WILD_AREA_WATER,WILD_AREA_ROCKS,WILD_AREA_FISHING,WILD_AREA_HIDDEN};
struct WildPokemonInfo {u8 fixtureIdentity;};
`+data.map((r,i)=>'const struct WildPokemonInfo '+symbol(r)+'={ '+(i+1)+' };').join('\n')+`
const struct WildPokemonInfo untouched={99};
static u32 rngCalls,defaultCalls,firstRand,secondRand,lure;
#define LURE_STEP_COUNT lure
static u16 Random(void){return ++rngCalls==1?firstRand:secondRand;}
static u32 ChooseWildMonIndex_Land(void){defaultCalls++;return 11;}
static u32 ChooseWildMonIndex_Water(void){defaultCalls++;return 4;}
static u32 ChooseWildMonIndex_Rocks(void){defaultCalls++;return 3;}
static u32 ChooseWildMonIndex_Fishing(u8 rod){defaultCalls++;return rod+5;}
static u8 GetLandEncounterSlotForMatchCall(void){defaultCalls++;return 9;}
static u8 GetWaterEncounterSlotForMatchCall(void){defaultCalls++;return 2;}
#include "registry.h"
`;
 const body=`
struct TestGroup {const struct WildPokemonInfo *info; enum WildPokemonArea area;u8 rod,first,count;};
static const struct TestGroup groups[]={`+groups.map(g=>'{&'+symbol(data[g.i])+','+data[g.i][3]+','+g.rod+','+g.first+','+g.count+'}').join(',')+`};
__attribute__((noreturn,used)) void run(void){
 volatile u32 *out=(volatile u32*)0x02000000;
 u32 g,mode,roll,i,pos=4,fail=0,checks=0;
 out[0]=0;
 for(g=0;g<sizeof(groups)/sizeof(groups[0]);g++)for(mode=0;mode<3;mode++){
  volatile u32 counts[12];for(i=0;i<12;i++)counts[i]=0;
  for(roll=0;roll<100;roll++){
   u32 slot;firstRand=roll;secondRand=0;rngCalls=defaultCalls=0;lure=mode!=0;
   slot=PB_ChooseWildMonIndex(groups[g].info,groups[g].area,groups[g].rod,mode!=2);
   if(slot<groups[g].first||slot>=groups[g].first+groups[g].count)fail++;
   else counts[slot]++;
   if(rngCalls!=(mode==1?2:1)||defaultCalls!=0)fail++;
   checks++;
  }
  for(i=0;i<12;i++)out[pos++]=counts[i];
 }
 // An unmodified pointer must delegate to original selector once without
 // consuming any extra RNG in this wrapper, even while lure is active.
 lure=1;for(i=0;i<6;i++){
  u32 slot;firstRand=99;rngCalls=defaultCalls=0;
  switch(i){
  case 0:slot=PB_ChooseWildMonIndex(&untouched,WILD_AREA_LAND,0,TRUE);break;
  case 1:slot=PB_ChooseWildMonIndex(&untouched,WILD_AREA_LAND,0,FALSE);break;
  case 2:slot=PB_ChooseWildMonIndex(&untouched,WILD_AREA_WATER,0,TRUE);break;
  case 3:slot=PB_ChooseWildMonIndex(&untouched,WILD_AREA_WATER,0,FALSE);break;
  case 4:slot=PB_ChooseWildMonIndex(&untouched,WILD_AREA_ROCKS,0,TRUE);break;
  default:slot=PB_ChooseWildMonIndex(&untouched,WILD_AREA_FISHING,1,TRUE);break;
  }
  out[pos++]=slot;if(defaultCalls!=1||rngCalls!=0)fail++;checks++;
 }
 out[1]=fail;out[2]=checks;out[3]=pos;out[0]=0x50425754;
 for(;;){}
}
`;
 fs.writeFileSync(path.join(scratch,'picker.c'),prefix+wrapper+body);fs.writeFileSync(path.join(scratch,'start.s'),'.section .text.start,"ax"\n.arm\n.global _start\n_start:\n b entry\n .space 0xbc\nentry:\n ldr sp,=0x03007f00\n ldr r0,=run\n bx r0\n.ltorg\n');fs.writeFileSync(path.join(scratch,'link.ld'),'ENTRY(_start)\nSECTIONS { .text 0x08000000 : { KEEP(*(.text.start)) *(.text*) *(.rodata*) *(.data*) } .bss 0x02001000 (NOLOAD): { *(.bss*) *(COMMON) } }\n');
 const run=(name,args)=>execFileSync(tool(name),args,{cwd:scratch,env,stdio:'pipe'});const flags=['-mthumb','-march=armv4t','-Os','-ffreestanding','-fno-builtin','-fno-merge-constants','-fno-unwind-tables','-fno-asynchronous-unwind-tables'];run('gcc',[...flags,'-c','picker.c','-o','picker.o']);run('as',['-mcpu=arm7tdmi','start.s','-o','start.o']);run('gcc',['-mthumb','-march=armv4t','-nostdlib','-Wl,-T,link.ld','start.o','picker.o','-lgcc','-o','picker.elf']);run('objcopy',['-O','binary','picker.elf','picker.gba']);execFileSync(path.join(root,'tools/gbafix/gbafix'),[path.join(scratch,'picker.gba'),'-p','-tPBWEIGHTTEST','-cPBWT','--silent']);emulator=await nativeRuntime(path.join(scratch,'picker.gba'));emulator.frames(30);assert.equal(emulator.u32(0x02000000),0x50425754,'ARM test completion');assert.equal(emulator.u32(0x02000004),0,'native RNG/slot bounds controls');assert.equal(emulator.u32(0x02000008),1806);let pos=4;for(const g of groups)for(let mode=0;mode<3;mode++){const w=data[g.i][1],expected=Array(12).fill(0);for(let i=g.first;i<g.first+g.count;i++){const reverse=g.first+g.count-1-(i-g.first),chosen=mode===1&&w[reverse]>0?reverse:i;expected[chosen]+=w[i];}const observed=Array.from({length:12},()=>emulator.u32(0x02000000+4*pos++));assert.deepEqual(observed,expected,data[g.i][0].label+' rod '+g.rod+' mode '+mode);if(mode===0)console.log(data[g.i][0].label,data[g.i][0].field,'rod',g.rod,'100 native draws:',observed.slice(g.first,g.first+g.count).join('/'));}const untouched=Array.from({length:6},()=>emulator.u32(0x02000000+4*pos++));assert.deepEqual(untouched,[11,9,4,2,3,6]);assert.equal(emulator.u32(0x0200000c),pos);console.log('PASS compiled ARM7TDMI actual exported registry + wrapper in mGBA: 1,800 exhaustive rolls across land/water/rocks/three rods, lure and no-lure sampling, zero exclusion, six unmodified selector delegations with zero extra RNG. Fixture RNG/default stubs; not a normal game battle.');
}finally{emulator?.core.unload();fs.rmSync(scratch,{recursive:true,force:true});}
