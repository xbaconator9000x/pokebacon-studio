import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {findRomConstants,romConstantWrites} from '../dist/rom-constants.js';
import {NATURE_PROFILES} from '../dist/native-nature-profiles.js';
import {findNatureColours,natureColourWrites,NATURE_ROM_ID as nature} from '../dist/native-nature.js';
import {findNumericIvEv,IV_EV_ROM_ID as iv} from '../dist/native-iv-ev.js';
const apply=(rom,writes)=>{let result=rom.slice();for(const w of writes)result.set(w.bytes,w.address);return result;};
test('reject unknown ROMs and malformed requests',()=>{let r=new Uint8Array(0x1000000);r.set([66,80,69,69],0xac);assert.deepEqual(findNatureColours(r),[]);assert.throws(()=>natureColourWrites(r,{[nature]:1}));});
for(const p of NATURE_PROFILES){
 const env='POKE_BACON_IV_EV_'+p.game.replace(':','_');
 test(p.label+' independent nature/IV-EV options and verified app ROM export',{skip:!process.env[env]},async()=>{
  const input=new Uint8Array(await fs.readFile(process.env[env]));
  assert.equal(findRomConstants(input).find(x=>x.id===nature).value,0);
  const only=apply(input,romConstantWrites(input,{[nature]:1}));
  const both=apply(only,romConstantWrites(only,{[iv]:1}));
  const ivOnly=apply(input,romConstantWrites(input,{[iv]:1}));
  assert.deepEqual(both,apply(ivOnly,romConstantWrites(ivOnly,{[nature]:1})));
  assert.equal(findNatureColours(both)[0].value,1);assert.equal(findNumericIvEv(both)[0].value,1);
  assert.deepEqual(apply(both,romConstantWrites(both,{[nature]:0})),ivOnly);
  assert.deepEqual(apply(both,romConstantWrites(both,{[nature]:0,[iv]:0})),input);
  assert.deepEqual(apply(both,romConstantWrites(both,{[iv]:0})),only);
  assert.deepEqual(apply(only,romConstantWrites(only,{[nature]:0})),input);
  const drift=input.slice();drift[0x200]^=1;assert.deepEqual(findNatureColours(drift),[]);
  const occupied=input.slice();occupied[p.offset]=0;assert.deepEqual(findNatureColours(occupied),[]);
  const partial=only.slice();partial[p.hooks[0].address]^=1;assert.deepEqual(findNatureColours(partial),[]);
  assert.throws(()=>natureColourWrites(input,{[nature]:2}));
  const {GbaMaps}=await import('../dist/rom.js'),{buildRom}=await import('../dist/rom-writer.js'),{digestBytes}=await import('../dist/playtest-core.js');
  const sourceId=await digestBytes(input);assert.equal(sourceId,p.sha256);
  const reader=await new GbaMaps(input).discover();
  for(const [settings,expected] of [[{[nature]:1},only],[{[nature]:1,[iv]:1},both]]){
   const result=await buildRom({maps:[],links:[],assets:[],romEdits:{[sourceId]:{romConstants:settings}}},reader,{sourceId,renderMap(){assert.fail('No map edits.')}});
   assert.deepEqual(result.bytes,expected);assert.deepEqual(reader.bytes,input);assert.ok(result.romIntegrity.unchangedOutsideDeclaredWrites);
  }
  const out=process.env['POKE_BACON_NATURE_OUTPUT_'+p.game.replace(':','_')];if(out)await fs.writeFile(out,only);
 });
}
