import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import {createHash} from 'node:crypto';
import {sourceBytes as b,sourceText as t} from '../dist/source-archive.js';
import {sourceGameplayOptions,applySourceGameplayOptions} from '../dist/source-gameplay-options.js';
const B='src/battle_util.c',N='src/new_game.c',ids=[0,2,4,6].map(i=>B+'::POKEBACON_OBEDIENCE_BADGE_'+i).concat(N+'::POKEBACON_STARTING_MONEY');
const pins={pokefirered:['bb66a0144b6144a72e1d9b22321c541e22302f7e','3768b3ccb98cdad514b858cbc59244f21bedb7b0'],pokeemerald:['8949cdbe5b8936cd595d9048faeb67c587807f18','80746561b03bc467f4554bfb988cdd3b889457d3']};
const opts=(f,e)=>sourceGameplayOptions(f,e).filter(r=>ids.includes(r.id)),changes=values=>Object.fromEntries(ids.map((id,i)=>[id,values[i]]));
test('progression rejects unreviewed implementation and invalid numeric changes',()=>{
 const f=new Map([[B,b('u8 IsMonDisobedient(void)\n{\n    return 0;\n}')],[N,b('void NewGameInitData(void)\n{\n    SetMoney(&gSaveBlock1Ptr->money, 3000);\n}')]]);for(const e of ['pokefirered','pokeemerald','cfru']){assert.deepEqual(opts(f,e),[]);assert.throws(()=>applySourceGameplayOptions(f,e,changes([10,30,50,70,3000])),/implementation changed/);}
 for(const v of [0,101,2.5,'50',true])assert.throws(()=>applySourceGameplayOptions(f,'pokeemerald',{[ids[0]]:v}),/Invalid setting/);
 for(const v of [-1,1000000,2.5])assert.throws(()=>applySourceGameplayOptions(f,'pokeemerald',{[ids[4]]:v}),/Invalid setting/);
});
for(const e of Object.keys(pins))test(e+' exact progression source, independent settings, guards and reversal',{skip:!process.env.PB_PROGRESSION_FIXTURES},()=>{
 const root=path.join(process.env.PB_PROGRESSION_FIXTURES,e==='pokefirered'?'fr':'em'),paths=[B,N],raw=paths.map((p,i)=>{const data=fs.readFileSync(path.join(root,path.basename(p)));assert.equal(createHash('sha1').update('blob '+data.length+'\0').update(data).digest('hex'),pins[e][i]);return data;});
 for(const eol of ['\n','\r\n']){
  const f=new Map(paths.map((p,i)=>[p,b(raw[i].toString().replaceAll('\r\n','\n').replaceAll('\n',eol))]));assert.deepEqual(opts(f,e).map(r=>r.value),[10,30,50,70,3000]);assert.deepEqual(opts(f,'cfru'),[]);
  const v=[20,45,60,100,999999],g=applySourceGameplayOptions(f,e,changes(v));assert.deepEqual(opts(g,e).map(r=>r.value),v);
  let j=0;assert.equal(t(g.get(B)),t(f.get(B)).replace(/^([ ]{8,12}obedienceLevel = )([1-9][0-9]?);$/gm,(_,prefix)=>prefix+v[j++]+';'));
  assert.equal(t(g.get(N)),t(f.get(N)).replace('SetMoney(&gSaveBlock1Ptr->money, 3000);','SetMoney(&gSaveBlock1Ptr->money, 999999);'));
  assert.deepEqual(applySourceGameplayOptions(g,e,changes([10,30,50,70,3000])),f);
  assert.deepEqual(opts(applySourceGameplayOptions(g,e,{[ids[4]]:0}),e).map(r=>r.value),[20,45,60,100,0]);
  assert.deepEqual(applySourceGameplayOptions(f,e,{[ids[4]]:0}).get(B),f.get(B));assert.deepEqual(applySourceGameplayOptions(f,e,{[ids[0]]:100}).get(N),f.get(N));
  for(const [p,needle,replace,id] of [[B,'if (FlagGet(FLAG_BADGE08_GET))','if (FlagGet(FLAG_BADGE07_GET))',ids[0]],[B,'if (FlagGet(FLAG_BADGE02_GET))','if (FlagGet(FLAG_BADGE03_GET))',ids[1]],[B,'MON_DATA_MODERN_FATEFUL_ENCOUNTER, NULL);','MON_DATA_SPECIES, NULL);',ids[2]],[N,'    InitPlayerTrainerId();','    CustomTrainerId();',ids[4]]]){
   const h=new Map(f);assert.ok(t(h.get(p)).includes(needle));h.set(p,b(t(h.get(p)).replace(needle,replace)));assert.ok(!opts(h,e).some(r=>r.id===id));assert.throws(()=>applySourceGameplayOptions(h,e,{[id]:45}),/implementation changed/);
  }
 }
});

import {importSourceEntries,prepareSourceExport} from '../dist/source-project.js';
import {scanFeatures,applyFeatures} from '../dist/source-features.js';
import {makeZip} from '../dist/zip.js';import {readSourceZip} from '../dist/source-archive.js';
for(const e of Object.keys(pins))test(e+' real source project export ZIP and reimport',{skip:!process.env.PB_PROGRESSION_FIXTURES},async()=>{
 const root=path.join(process.env.PB_PROGRESSION_FIXTURES,e==='pokefirered'?'fr':'em'),f=new Map([['Makefile',b('ROM_NAME = '+e)],['src/main.c',b('')],['include/global.h',b('')],['data/layouts/layouts.json',b('{}')],[B,fs.readFileSync(path.join(root,'battle_util.c'))],[N,fs.readFileSync(path.join(root,'new_game.c'))]]);
 const national='src/new_game.c::POKEBACON_START_NATIONAL_DEX';
 if(e==='pokefirered'){
 f.set('src/event_data.c',b('void EnableNationalPokedex(void)\n{\n    u16 *nationalDexVar = GetVarPointer(VAR_NATIONAL_DEX);\n    gSaveBlock2Ptr->pokedex.nationalMagic = 0xB9;\n    *nationalDexVar = 0x6258;\n    FlagSet(FLAG_SYS_NATIONAL_DEX);\n}'));f.set('include/event_data.h',b('void EnableNationalPokedex(void);\n'));
 }else{
 f.set('src/event_data.c',b('void EnableNationalPokedex(void)\n{\n    u16 *nationalDexVar = GetVarPointer(VAR_NATIONAL_DEX);\n    gSaveBlock2Ptr->pokedex.nationalMagic = 0xDA;\n    *nationalDexVar = 0x302;\n    FlagSet(FLAG_SYS_NATIONAL_DEX);\n    gSaveBlock2Ptr->pokedex.mode = DEX_MODE_NATIONAL;\n    gSaveBlock2Ptr->pokedex.order = 0;\n    ResetPokedexScrollPositions();\n}'));f.set('include/event_data.h',b('void EnableNationalPokedex(void);\n'));
 }
 const p=await importSourceEntries(f,'Stock source components'),v=[20,45,60,100,123456];assert.ok(p.inventory.features.some(r=>r.id===national));p.settings.features={...changes(v),[national]:true};
 const out=prepareSourceExport(p.files,JSON.parse(JSON.stringify(p.settings)),{}),next=await readSourceZip(new Uint8Array(await makeZip([...out.files]).arrayBuffer()));assert.deepEqual(opts(next,e).map(r=>r.value),v);assert.equal(scanFeatures(next).find(r=>r.id===national)?.value,true);
 assert.deepEqual([...f].filter(([k,bytes])=>!Buffer.from(next.get(k)).equals(Buffer.from(bytes))).map(([k])=>k),[B,N]);
 const q=await importSourceEntries(next,'Reopened');assert.deepEqual(q.inventory.features.filter(r=>ids.includes(r.id)).map(r=>r.value),v);const back=applyFeatures(q.files,q.inventory.features,{...changes([10,30,50,70,3000]),[national]:false});for(const [k,bytes] of f)assert.ok(Buffer.from(back.get(k)).equals(Buffer.from(bytes)),k);
});
