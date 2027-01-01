import test from 'node:test';
import assert from 'node:assert/strict';
import {installGiftWildHook,originalGiftWildSource,GIFT_RUNTIME_HEADER,GIFT_RUNTIME_C} from '../dist/source-gift-runtime.js';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync,execFileSync} from 'node:child_process';
import {giftFixture as fixture,wild} from '../scripts/synthetic-source-gift.mjs';
const enc=s=>new TextEncoder().encode(s),dec=b=>new TextDecoder().decode(b);
test('wild runtime patch is uniquely reversible and refuses drift',()=>{const installed=installGiftWildHook(wild);assert.deepEqual(originalGiftWildSource(installed),{source:wild,installed:true});assert.throws(()=>installGiftWildHook(installed));assert.throws(()=>originalGiftWildSource(installed.replace('species = PBGiftRareSpecies(species);','species = 0;')));});
test('source gift queue, one-time registry and exact base wild data round trip',()=>{const{files,event,p,tools}=fixture();const before=files.get(event);const q=tools.queue(files,'pokeemerald',[p]);const out=tools.apply(files,files,'pokeemerald',{sourceGiftEvents:q});assert.deepEqual(files.get(event),before);assert.deepEqual(out.get('src/data/wild_encounters.json'),files.get('src/data/wild_encounters.json'));assert.equal(tools.inspect(out,'pokeemerald').entries.length,1);assert.match(dec(out.get('src/data/pb_source_gifts.inc')), /0xF70, SPECIES_BULBASAUR, 10, PB_GIFT_FRIENDSHIP, 255/);assert.throws(()=>tools.queue(out,'pokeemerald',[p]),/next unallocated/);const changed=new Map(files);changed.set(event,enc(dec(before)+'\n'));assert.throws(()=>tools.apply(files,changed,'pokeemerald',{sourceGiftEvents:q}),/source edits changed/);});
test('unsafe source gift conditions, terrain and reservation conflicts are refused',()=>{const{files,p,tools}=fixture();assert.throws(()=>tools.queue(files,'pokeemerald',[{...p,condition:{kind:'friendship',value:256}}]));assert.throws(()=>tools.queue(files,'pokeemerald',[{...p,x:0,y:0}]));assert.throws(()=>tools.queue(files,'pokeemerald',[{...p,species:'SPECIES_PRACTICEFOX'}]),/already present/);const changed=new Map(files);changed.set('include/constants/another.h',enc('#define FLAG_USED 0xF70\n'));assert.throws(()=>tools.queue(changed,'pokeemerald',[p]),/Reserved gift flag/);});
test('walkable roof overlays are refused while native covered artwork below sprites remains usable',()=>{
 const{files,p,tools}=fixture(),changed=new Map(files),path='data/tilesets/primary/synthetic/metatiles.bin',art=files.get(path).slice();new DataView(art.buffer,art.byteOffset,art.byteLength).setUint16(1*16+8,1,true);changed.set(path,art);assert.throws(()=>tools.queue(changed,'pokeemerald',[p]),/upper artwork may hide/);
 const ap='data/tilesets/primary/synthetic/metatile_attributes.bin',attr=files.get(ap).slice();new DataView(attr.buffer,attr.byteOffset,attr.byteLength).setUint32(4,0x20000000,true);changed.set(ap,attr);assert.ok(tools.queue(changed,'pokeemerald',[p]));
});
test('native helper exhaustive accepted RNG counts and gift status/result behavior (C host harness)',t=>{
 if(spawnSync('cc',['--version']).status!==0){t.skip('Host C compiler not installed');return;}
 const dir=mkdtempSync(join(tmpdir(),'pb-gift-native-'));
 try{
 const w=(p,s)=>writeFileSync(join(dir,p),s);mkdirSync(join(dir,'data'));mkdirSync(join(dir,'constants'));
 w('pb_source_gifts.h',GIFT_RUNTIME_HEADER);w('helper.c',GIFT_RUNTIME_C);
 w('global.h',`#ifndef GLOBAL_H
#define GLOBAL_H
#include <stdint.h>
#include <stddef.h>
typedef uint16_t u16;typedef uint8_t u8;
#define IS_PIKAYELLOW 1
#define ARRAY_COUNT(a) (sizeof(a)/sizeof((a)[0]))
#define PARTY_SIZE 6
#define SPECIES_NONE 0
#define MON_GIVEN_TO_PARTY 0
#define MON_GIVEN_TO_PC 1
#define MON_CANT_GIVE 2
#define MON_DATA_SPECIES 0
#define MON_DATA_IS_EGG 1
#define MON_DATA_SANITY_IS_EGG 2
#define MON_DATA_FRIENDSHIP 3
#define SCREFF_V1 1
#define SCREFF_SAVE 2
#define Script_RequestEffects(x) ((void)(x))
struct Pokemon {unsigned data[4];};
struct ScriptContext{int x;};
struct SaveBlock {struct {u8 mapGroup,mapNum;} location;};
extern struct SaveBlock *gSaveBlock1Ptr;
extern struct Pokemon gPlayerParty[6];extern unsigned gSpecialVar_0x8004,gSpecialVar_Result;
unsigned GetMonData(struct Pokemon*,unsigned);int FlagGet(u16);void FlagSet(u16);u16 Random(void);
void CreateRandomMon(struct Pokemon*,u16,u8);unsigned GiveScriptedMonToPlayer(struct Pokemon*,u8);
#endif
`);
 for(const p of ['event_data.h','pokemon.h','random.h','script.h','constants/maps.h','constants/pokemon.h','constants/pikayellow_campaign.h'])w(p,'#include "global.h"\n');
 w('data/pb_source_gifts.inc',`static const struct PBGift sPBGifts[3]={{0xF70,1,10,PB_GIFT_FRIENDSHIP,255},{0xF71,4,10,PB_GIFT_NONE,0},{0xF72,7,10,PB_GIFT_BADGE,0xBF5}};
static const struct PBRareGift sPBRareGifts[]={{0x100,0xF70,1,1},{0x101,0xF71,4,1},{0x102,0xF72,7,1},{0xFFFF,0,0,0}};
`);
 w('main.c',`#include "global.h"
#include "pb_source_gifts.h"
#include <assert.h>
struct Pokemon gPlayerParty[6];struct SaveBlock save,*gSaveBlock1Ptr=&save;unsigned gSpecialVar_0x8004,gSpecialVar_Result;
static int flags[4096],given,draws,mode=2,roll;
unsigned GetMonData(struct Pokemon*m,unsigned d){return m->data[d];}
int FlagGet(u16 f){return flags[f];}void FlagSet(u16 f){flags[f]=1;}
u16 Random(void){draws++;if(roll==65535){roll=100;return 65535;}return roll;}
void CreateRandomMon(struct Pokemon*m,u16 s,u8 l){m->data[0]=s;assert(l==10);}
unsigned GiveScriptedMonToPlayer(struct Pokemon*m,u8 slot){assert(slot==6);given++;assert(m->data[0]==(gSpecialVar_0x8004==0?1:gSpecialVar_0x8004==1?4:7));return mode;}
int main(void){unsigned n=0,rare=0,reject=0;
for(unsigned i=0;i<65536;i++){int r=PBGiftRareRoll(i,1);if(r<0)reject++;else{n++;rare+=r;}}assert(n==65500&&rare==655&&reject==36);
save.location.mapGroup=1;save.location.mapNum=0;assert(PBGiftRareSpecies(9)==9&&draws==0);
gPlayerParty[2].data[0]=25;gPlayerParty[2].data[3]=254;PBGiftReceive(0);assert(gSpecialVar_Result==4&&!given);
gPlayerParty[2].data[3]=255;gPlayerParty[2].data[1]=1;PBGiftReceive(0);assert(gSpecialVar_Result==4&&!given);
gPlayerParty[2].data[1]=0;PBGiftCheck(0);assert(gSpecialVar_Result==5);PBGiftReceive(0);assert(gSpecialVar_Result==2&&given==1&&!flags[0xF70]);assert(PBGiftRareSpecies(9)==9&&draws==0);
mode=1;PBGiftReceive(0);assert(gSpecialVar_Result==1&&given==2&&flags[0xF70]);PBGiftReceive(0);assert(gSpecialVar_Result==3&&given==2);
roll=65535;assert(PBGiftRareSpecies(9)==1&&draws==2);roll=1;assert(PBGiftRareSpecies(9)==9&&draws==3);save.location.mapNum=1;assert(PBGiftRareSpecies(9)==9&&draws==3);
gSpecialVar_0x8004=1;mode=0;PBGiftReceive(0);assert(gSpecialVar_Result==0&&flags[0xF71]);gSpecialVar_0x8004=2;PBGiftCheck(0);assert(gSpecialVar_Result==4);flags[0xBF5]=1;PBGiftReceive(0);assert(gSpecialVar_Result==0&&flags[0xF72]);gSpecialVar_0x8004=9;PBGiftCheck(0);assert(gSpecialVar_Result==6);return 0;}
`);
 execFileSync('cc',['-std=c99','-Wall','-Wextra','-Werror','-I',dir,join(dir,'helper.c'),join(dir,'main.c'),'-o',join(dir,'qa')]);execFileSync(join(dir,'qa'));
 }finally{rmSync(dir,{recursive:true,force:true});}
});
