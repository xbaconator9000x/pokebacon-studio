import test from 'node:test';import assert from 'node:assert/strict';
import {findNumericIvEv,numericIvEvWrites,IV_EV_ROM_ID as id} from '../dist/native-iv-ev.js';
import {findRomConstants,romConstantWrites} from '../dist/rom-constants.js';
import {IV_EV_PROFILES} from '../dist/native-iv-ev-profiles.js';
import fs from 'node:fs/promises';
test('unrecognized and header-only ROMs are refused',()=>{
 const b=new Uint8Array(0x1000000);b.set([66,80,69,69],0xac);
 assert.deepEqual(findNumericIvEv(b),[]);assert.throws(()=>numericIvEvWrites(b,{[id]:1}));
});
for(const p of IV_EV_PROFILES){
 const env='POKE_BACON_IV_EV_'+p.game.replace(':','_');
 test('exact stock '+p.label+' native viewer reversible, app writer, strict failures',{skip:!process.env[env]&&'Provide your own exact stock ROM under '+env+'; not included.'},async()=>{
  const input=new Uint8Array(await fs.readFile(process.env[env]));
  assert.equal(findNumericIvEv(input)[0].value,0);
  assert.equal(findRomConstants(input).find(x=>x.id===id).value,0);
  const writes=romConstantWrites(input,{[id]:1}),expected=input.slice();
  for(const w of writes)expected.set(w.bytes,w.address);
  assert.equal(findNumericIvEv(expected)[0].value,1);
  const restore=expected.slice();for(const w of numericIvEvWrites(expected,{[id]:0}))restore.set(w.bytes,w.address);assert.deepEqual(restore,input);
  assert.throws(()=>numericIvEvWrites(input,{[id]:2}));
  const drift=input.slice();drift[0x200]^=1;assert.deepEqual(findNumericIvEv(drift),[]);
  const partial=expected.slice();partial[p.hooks[0].address]^=1;assert.deepEqual(findNumericIvEv(partial),[]);
  const busy=input.slice();busy[p.offset]=0;assert.deepEqual(findNumericIvEv(busy),[]);
  const {GbaMaps}=await import('../dist/rom.js'),{buildRom}=await import('../dist/rom-writer.js'),{digestBytes}=await import('../dist/playtest-core.js');
  const sourceId=await digestBytes(input);assert.equal(sourceId,p.sha256);
  const reader=await new GbaMaps(input).discover();
  const project={maps:[],links:[],assets:[],romEdits:{[sourceId]:{romConstants:{[id]:1}}}};
  const result=await buildRom(project,reader,{sourceId,renderMap(){assert.fail('No map edits.')}});
  assert.deepEqual(result.bytes,expected);assert.deepEqual(reader.bytes,input);
  assert.ok(result.romIntegrity.unchangedOutsideDeclaredWrites);
  assert.ok(result.dataReports.includes('ROM constants: '+id));
  const output=process.env['POKE_BACON_IV_EV_OUTPUT_'+p.game.replace(':','_')];
  if(output)await fs.writeFile(output,result.bytes);
 });
}
test('FireRed 1.0 draws the Pokemon header itself when it replaces the title, and keeps earlier payloads recognised',()=>{
 const p=IV_EV_PROFILES.find(v=>v.game==='BPRE:0');assert.equal(p.legacyPayloads.length,3);
 for(const l of p.legacyPayloads)assert.notEqual(l,p.payload);
 const cur=Buffer.from(p.payload,'hex');
 // the replacement draw path must call the game's header printer (0x8136e51) so the name, level and gender stay on screen
 assert.ok(cur.includes(Buffer.from('518e1308','hex')));
});
