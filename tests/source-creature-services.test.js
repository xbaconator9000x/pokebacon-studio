import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import {pathToFileURL} from 'node:url';import {creatureServiceFixture,rewriteCreatureServiceFixture} from '../scripts/synthetic-creature-services-source.mjs';
const f=creatureServiceFixture(),dir=fs.mkdtempSync(path.join(process.cwd(),'.qa-creature-'));
try{
 for(const n of fs.readdirSync('dist'))if(n.endsWith('.js'))fs.writeFileSync(path.join(dir,n),rewriteCreatureServiceFixture(n,fs.readFileSync('dist/'+n,'utf8'),f));
 fs.writeFileSync(path.join(dir,'package.json'),'{"type":"module"}');
 const m=await import(pathToFileURL(path.join(dir,'source-creature-services.js'))),read=(files,p)=>new TextDecoder().decode(files.get(p));
 await test('actual native compiler plan supports gifts, normal trades and same-record trade-back; rejects tampered native sources',async()=>{
  const v=m.inspectSourceCreatureServices(f.files,'pokeemerald');assert.ok(v);assert.deepEqual([...v.catalog.slots.get('SPECIES_PRACTICEFOX')],[[0,'ABILITY_PRACTICE'],[2,'ABILITY_HIDDEN']]);
  const base={map:f.map,gfx:'OBJ_EVENT_GFX_GENTLEMAN',facing:'down',name:'Practice',y:4};
  const plans=[{...base,slot:0,kind:'gift',x:2,once:true,fee:0,maxFriendship:true,lockedDialogue:'Come back when your Pokémon trust you.',dialogue:m.serviceDefaults('gift'),member:{species:'SPECIES_PRACTICEFOX',level:7,ivs:[1,2,3,4,5,6],evs:[252,0,0,4,0,252],ability:2,moves:['MOVE_TEST_SPLASH']}},{...base,slot:1,kind:'trade',x:4,once:true,fee:0,dialogue:m.serviceDefaults('trade'),requested:'SPECIES_PRACTICEFOX',member:{species:'SPECIES_PRACTICEFOX',nature:'NATURE_HARDY',ability:0},nickname:'FOX',otName:'TRADER',otGender:'MALE'},{...base,slot:2,kind:'tradeback',x:6,once:false,fee:500,dialogue:m.serviceDefaults('tradeback')}];
  const learn=await import(pathToFileURL(path.join(dir,'source-trainer-learn-methods.js')));
  assert(learn.trainerNativeMoves(f.files).has('MOVE_TEST_SPLASH'));assert(learn.sourceTrainerLearnMethods(f.files,'SPECIES_PRACTICEFOX')?.labels.has('MOVE_TEST_SPLASH'));
  assert.throws(()=>m.queueSourceCreatureServices(f.files,'pokeemerald',[{...plans[0],member:{...plans[0].member,moves:['MOVE_STRANGE_DEMO']}}]),/learnable moves/);
  assert.doesNotThrow(()=>m.queueSourceCreatureServices(f.files,'pokeemerald',[{...plans[0],member:{...plans[0].member,moves:['MOVE_STRANGE_DEMO'],allowNonstandard:true}}]));
  assert.throws(()=>m.queueSourceCreatureServices(f.files,'pokeemerald',[{...plans[0],member:{...plans[0].member,moves:['MOVE_PEBBLE_STEP'],allowNonstandard:true}}]),/learnable moves/);
  const q=m.queueSourceCreatureServices(f.files,'pokeemerald',plans),o=m.applySourceCreatureServices(f.files,f.files,'pokeemerald',{sourceCreatureServices:q});assert.equal(m.inspectSourceCreatureServices(o,'pokeemerald').entries.length,3);
  for(const p of ['data/maps/'+f.map+'/scripts.inc','data/pikayellow/maps/'+f.map+'/scripts.inc']){
   const t=read(o,p);assert.equal((t.match(/callnative PBCreatureGiftMaxFriendship, 1/g)||[]).length,2);assert.match(t,/goto_if_eq VAR_RESULT, FALSE, PB_CreatureService_00_Locked/);assert.match(t,/givemon SPECIES_PRACTICEFOX, 7, , , , 2, , 252, 0, 0, 252, 4, 0, 1, 2, 3, 6, 4, 5, MOVE_TEST_SPLASH/);assert.match(t,/setvar VAR_0x8005, INGAME_TRADE_PB_CREATURESERVICE_01/);assert.match(t,/callnative PBCreatureTradeBackPreview, 1\n\s*\.4byte 500/);assert.match(t,/callnative PBCreatureTradeBackCommit, 1\n\s*\.4byte 500/);assert.match(t,/goto_if_eq VAR_RESULT, MON_GIVEN_TO_PC/);
  }
  const c=read(o,'src/pb_creature_tradeback.c');assert.match(c,/MON_DATA_FRIENDSHIP\) == 255/);assert.match(c,/GetEvolutionTargetSpecies\(mon, EVO_MODE_TRADE/);assert.match(c,/RemoveMoney[\s\S]*BeginEvolutionScene\(mon, target, FALSE, slot\)/);assert.doesNotMatch(c,/CreateMon\(/);
  assert.throws(()=>m.queueSourceCreatureServices(f.files,'pokeemerald',[{...plans[0],member:{...plans[0].member,ability:1}}]),/ability slot/);
  assert.throws(()=>m.queueSourceCreatureServices(f.files,'pokeemerald',[{...plans[0],member:{...plans[0].member,evs:[252,252,252,0,0,0]}}]),/EVs/);
  const tampered=new Map(f.files);tampered.set('src/trade.c',new Uint8Array([42]));assert.equal(m.sourceCreatureServicesAvailable(tampered,'pokeemerald'),false);
  assert.equal(m.sourceCreatureServicesAvailable(f.files,'pokefirered'),false);
 });
}finally{fs.rmSync(dir,{recursive:true,force:true});}
