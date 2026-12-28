import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {sourceBytes as b,sourceText as t,readSourceZip} from '../dist/source-archive.js';
import {sourceGameplayOptions,applySourceGameplayOptions} from '../dist/source-gameplay-options.js';
import {importSourceEntries,prepareSourceExport} from '../dist/source-project.js';
import {makeZip} from '../dist/zip.js';
const C='src/field_control_avatar.c',P='src/field_poison.c',ids=[C+'::POKEBACON_FIELD_POISON_INTERVAL',C+'::POKEBACON_WALK_FRIENDSHIP_INTERVAL'];
const pins={pokefirered:['b1b6465941133b927505be92d189a7c283e4722f','d44e32b63d4ee402752735917fb45cd34d09c2fe'],pokeemerald:['ed96a8772598908442f9a0e7d84dbcd86df594ec','1b8ae9409415936ed3c8cd03f73e781f67188996']};
const opts=(f,e,rows=[])=>sourceGameplayOptions(f,e,rows).filter(r=>ids.includes(r.id)),changes=(p,f)=>({[ids[0]]:p,[ids[1]]:f});
const body=(s,sig)=>{const start=s.indexOf(sig+'\n{');assert.notEqual(start,-1);return s.slice(start,s.indexOf('\n}',start)+2);};
test('walking counter invalid values and unsupported source refuse',()=>{
 const f=new Map([[C,b('static bool8 UpdatePoisonStepCounter(void)\n{\n return FALSE;\n}')],[P,b('')]]);
 for(const v of [-1,256,2.5,true,'0'])assert.throws(()=>applySourceGameplayOptions(f,'pokeemerald',{[ids[0]]:v}),/Invalid setting/);
 for(const v of [0,4097,2.5])assert.throws(()=>applySourceGameplayOptions(f,'pokeemerald',{[ids[1]]:v}),/Invalid setting/);
 assert.deepEqual(opts(f,'pokeemerald'),[]);assert.throws(()=>applySourceGameplayOptions(f,'pokeemerald',changes(0,64)),/implementation changed/);
});
for(const [engine,pin] of Object.entries(pins))test(engine+' exact walking controls export and C predicate harness',{skip:!process.env.PB_WALK_FIXTURES},async()=>{
 const stock=engine==='pokeemerald'?4:5,root=path.join(process.env.PB_WALK_FIXTURES,engine),raw=[C,P].map((n,i)=>{const data=fs.readFileSync(path.join(root,path.basename(n)));assert.equal(createHash('sha1').update('blob '+data.length+'\0').update(data).digest('hex'),pin[i]);return data;});
 for(const eol of ['\n','\r\n']){
  const f=new Map([C,P].map((n,i)=>[n,b(raw[i].toString().replaceAll('\r\n','\n').replaceAll('\n',eol))]));assert.deepEqual(opts(f,engine).map(r=>r.value),[stock,128]);assert.deepEqual(opts(f,'cfru'),[]);
  assert.deepEqual(opts(f,engine,[{name:'NO_POISON_IN_OW'}]).map(r=>r.id),[ids[1]]);
  const g=applySourceGameplayOptions(f,engine,changes(7,64));assert.deepEqual(opts(g,engine).map(r=>r.value),[7,64]);assert.equal(t(g.get(C)),t(f.get(C)).replace('(*ptr) %= '+stock+';','(*ptr) %= 7;').replace('(*ptr) %= 128;','(*ptr) %= 64;'));assert.deepEqual(g.get(P),f.get(P));
  const off=applySourceGameplayOptions(g,engine,{[ids[0]]:0});assert.deepEqual(opts(off,engine).map(r=>r.value),[0,64]);assert.ok(!t(off.get(C)).includes('(*ptr) %= 0;'));assert.deepEqual(applySourceGameplayOptions(off,engine,changes(stock,128)),f);
  for(const [p,needle,repl,id] of [[C,'ScriptContext_SetupScript(EventScript_FieldPoison);','Changed();',ids[1]],[C,'(*ptr) %= '+stock+';','(*ptr) /= '+stock+';',ids[0]],[P,'SetMonData(pokemon, MON_DATA_HP, &hp);','Changed();',ids[0]],[C,'AdjustFriendship(mon, FRIENDSHIP_EVENT_WALKING);','Changed();',ids[1]]]){
   const h=new Map(f);assert.ok(t(h.get(p)).includes(needle));h.set(p,b(t(h.get(p)).replace(needle,repl)));assert.ok(!opts(h,engine).some(r=>r.id===id));assert.throws(()=>applySourceGameplayOptions(h,engine,{[id]:12}),/implementation changed/);
  }
 }
 const f=new Map([['Makefile',b('ROM_NAME = '+engine)],['src/main.c',b('')],['include/global.h',b('')],['data/layouts/layouts.json',b('{}')],[C,raw[0]],[P,raw[1]]]);
 const p=await importSourceEntries(f,'Exact reviewed walking');p.settings.features=changes(0,64);const out=prepareSourceExport(p.files,JSON.parse(JSON.stringify(p.settings)),{}),next=await readSourceZip(new Uint8Array(await makeZip([...out.files]).arrayBuffer()));assert.deepEqual(opts(next,engine).map(r=>r.value),[0,64]);assert.deepEqual([...f].filter(([k,v])=>!Buffer.from(v).equals(Buffer.from(next.get(k)))).map(([k])=>k),[C]);
 const reopened=await importSourceEntries(next,'Reopened');assert.deepEqual(reopened.inventory.features.filter(r=>ids.includes(r.id)).map(r=>r.value),[0,64]);
 const name=engine==='pokeemerald'?'UpdateFriendshipStepCounter':'UpdateHappinessStepCounter';
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pb-counter-'));
 try{
  for(const interval of [0,1,7,255]){const changed=applySourceGameplayOptions(f,engine,changes(interval,64)),s=t(changed.get(C));const source=`#include <stdint.h>
#include <assert.h>
typedef uint16_t u16;
typedef uint8_t bool8;
#define FALSE 0
#define TRUE 1
#define MAP_TYPE_SECRET_BASE 5
#define FLDPSN_NONE 0
#define FLDPSN_PSN 1
#define FLDPSN_FNT 2
#define VAR_POISON_STEP_COUNTER 0
#define VAR_HAPPINESS_STEP_COUNTER 1
#define VAR_FRIENDSHIP_STEP_COUNTER 1
#define PARTY_SIZE 6
#define FRIENDSHIP_EVENT_WALKING 1
struct Pokemon { int n; };
struct Pokemon gPlayerParty[PARTY_SIZE];
struct { int mapType; } gMapHeader;
static u16 counters[2];
static int poisonCalls, friendshipCalls;
static u16 *GetVarPointer(int n){ return &counters[n]; }
static int DoPoisonFieldEffect(void){ ++poisonCalls; return FLDPSN_FNT; }
static void AdjustFriendship(struct Pokemon *mon,int reason){ assert(reason==1); ++mon->n; ++friendshipCalls; }
${body(s,'static bool8 UpdatePoisonStepCounter(void)')}
${body(s,'static void '+name+'(void)')}
int main(void){
 for(int i=0;i<510;i++){int expected=${interval} && ((i+1)%(${interval}?${interval}:1)==0);assert(UpdatePoisonStepCounter()==expected);${name}();}
 assert(poisonCalls==(${interval}?510/(${interval}?${interval}:1):0));assert(friendshipCalls==(510/64)*PARTY_SIZE);
 int before=poisonCalls;u16 old=counters[0];gMapHeader.mapType=MAP_TYPE_SECRET_BASE;
 for(int i=0;i<510;i++)assert(!UpdatePoisonStepCounter());assert(poisonCalls==before);assert(counters[0]==old);return 0;
}`;
   fs.writeFileSync(path.join(dir,'counter.c'),source);execFileSync('cc',['-std=c99','-O2',path.join(dir,'counter.c'),'-o',path.join(dir,'counter')]);execFileSync(path.join(dir,'counter'));
  }
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
