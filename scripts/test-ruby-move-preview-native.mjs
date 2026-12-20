// Optional exact private source build. No ROM, save or frames are written.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {mkdtemp,copyFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {PlaytestCore,GBA_KEYS} from '../dist/playtest-core.js';
import {rubyMovePreviewROM,sapphireMovePreviewROM} from '../dist/move-animation-reuse.js';
import {prepareRubyMoveDemo,prepareSapphireMoveDemo,hasRubyMoveDemoMenu} from '../dist/move-animation-preview.js';

const sapphire=process.argv.includes('--sapphire'),game=sapphire?'Sapphire':'Ruby';
const varName=sapphire?'PBS_STOCK_SAPPHIRE_ROM':'PBS_STOCK_RUBY_ROM',rom=process.env[varName];
if(!rom)throw Error(`Set ${varName} to original US ${game} 1.0.`);
const clean=new Uint8Array(await readFile(rom));
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const profile=sapphire?{
 digest:'c36c1b899503e8823ee7eb607eea583adcef7ea92ff804838b193c227f2c6657',
 prepare:prepareSapphireMoveDemo,preview:sapphireMovePreviewROM,
 table:0x1c70f8,scratch:0x081ce168,thunder:0x081c879a,shake:0x1ce18c
}:{
 digest:'53d591215de2cab847d14fbcf8c516f0128cfa8556f1236065e0535aa5936d4e',
 prepare:prepareRubyMoveDemo,preview:rubyMovePreviewROM,
 table:0x1c7168,scratch:0x081ce1d8,thunder:0x081c880a,shake:0x1ce1fc
};
assert.equal(sha(clean),profile.digest);
const tmp=await mkdtemp(join(tmpdir(),'pb-rs-core-'));
let core;
try{
 const loader=join(tmp,'mgba.cjs');
 await copyFile(resolve('dist/vendor/mgba/mgba.js'),loader);
 const factory=createRequire(import.meta.url)(loader);
 core=new PlaytestCore(await factory({locateFile:name=>resolve('dist/vendor/mgba',name)}));
 const state=await profile.prepare(core,clean);
 const battle=()=>{
  // Pinned mGBA serialized WRAM (0x21000) and exact pokeruby ELF symbols.
  const b=core.snapshot(),v=new DataView(b.buffer,b.byteOffset,b.byteLength);
  const offset=address=>0x21000+address-0x02000000;
  return {
   move:v.getUint16(offset(0x02024be6),true),
   damage:v.getInt32(offset(0x02024bec),true),
   hp:[v.getUint16(offset(0x02024aa8),true),v.getUint16(offset(0x02024b00),true)],
   pp:v.getUint8(offset(0x02024aa4))
  };
 };
 const results=[];
 for(const [donor,script,shake] of [[null,profile.scratch,null],[85,profile.thunder,null],[null,profile.scratch,7]]){
  const demo=await profile.preview(clean,10,{animationDonor:donor,animationShake:shake});
  const expected=clean.slice();
  new DataView(expected.buffer).setUint32(profile.table+10*4,script,true);
  if(shake!=null)expected[profile.shake]=shake;
  assert.deepEqual(demo,expected,'only Scratch’s visual pointer or original shake may change');
  core.load(demo);core.restore(state);
  if(!hasRubyMoveDemoMenu(core.video()))core.frame();
  assert.equal(hasRubyMoveDemoMenu(core.video()),true);
  const samples=new Set();
  let attack;
  for(let i=0;i<900;i++){
   core.frame(i<3?GBA_KEYS.a:0);
   if(i>=80&&i<165)samples.add(sha(core.video().pixels.subarray(0,240*108*4)));
   if(i===128)attack=battle();
  }
  results.push({samples,attack,final:battle()});
 }
 assert.ok([...results[1].samples].filter(f=>!results[0].samples.has(f)).length>=8,'Thunderbolt must render different frames before the opponent acts');
 assert.ok([...results[2].samples].some(f=>!results[0].samples.has(f)),'stronger impact must render a different native frame');
 const [stock,...variants]=results;
 assert.equal(stock.attack.move,10,'the displayed move must still be Scratch');
 assert.equal(stock.attack.pp,34);
 assert.ok(stock.attack.damage>0);
 assert.equal(stock.final.hp[1],stock.attack.hp[1]-stock.attack.damage,'the target loses exactly Scratch’s damage');
 for(const r of variants){
  assert.deepEqual(r.attack,stock.attack,'Scratch uses the same move, damage and PP');
  assert.deepEqual(r.final,stock.final,'the complete native turn ends with the same HP');
 }
 await assert.rejects(profile.preview(clean,33,{}),/No native preview/);
 await assert.rejects(profile.preview(clean,10,{animationDonor:52}),/not been verified/);
 await assert.rejects(profile.preview(clean,10,{animationShakeSteps:12}),/timing is only verified/);
 console.log(`PASS exact ${game}: three native Scratch visuals, matching move/damage/PP and settled HP.`);
}finally{core?.unload();await rm(tmp,{recursive:true,force:true});}
