// Stock LeafGreen input is private. Replay native WASM, with no output ROM or frames.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {mkdtemp,copyFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {PlaytestCore,GBA_KEYS} from '../dist/playtest-core.js';
import {leafGreenMovePreviewROM} from '../dist/move-animation-reuse.js';
import {prepareFireRedMoveDemo,hasFireRedMoveDemoMenu} from '../dist/move-animation-preview.js';

const rom=process.env.PBS_STOCK_LEAFGREEN_ROM;
if(!rom)throw Error('Set PBS_STOCK_LEAFGREEN_ROM to original US LeafGreen 1.0.');
const clean=new Uint8Array(await readFile(rom));
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
assert.equal(sha(clean),'78d310d557ceebc593bd393acc52d1b19a8f023fec40bc200e6063880d8531fc');
const tmp=await mkdtemp(join(tmpdir(),'pb-leaf-core-'));
let core;
try{
 const loader=join(tmp,'mgba.cjs');
 await copyFile(resolve('dist/vendor/mgba/mgba.js'),loader);
 const factory=createRequire(import.meta.url)(loader);
 core=new PlaytestCore(await factory({locateFile:name=>resolve('dist/vendor/mgba',name)}));
 const state=await prepareFireRedMoveDemo(core,clean);
 const address=0x1c68d0+33*4;
 const results=[];
 for(const [donor,script,shake] of [[null,0x081cd956,null],[85,0x081c7f86,null],[null,0x081cd956,7]]){
  const demo=await leafGreenMovePreviewROM(clean,10,{animationDonor:donor,animationShake:shake});
  const expected=clean.slice();
  new DataView(expected.buffer).setUint32(address,script,true);
  if(shake!=null)expected[0x1cd97a]=shake;
  assert.ok(Buffer.from(expected).equals(Buffer.from(demo)),'only the demo pointer and selected impact strength may differ');
  core.load(demo);core.restore(state);
  if(!hasFireRedMoveDemoMenu(core.video()))core.frame();
  assert.equal(hasFireRedMoveDemoMenu(core.video()),true);
  const samples=new Set();
  for(let i=0;i<1400;i++){
   core.frame(i<3?GBA_KEYS.a:0);
   if(i>=510&&i<815)samples.add(sha(core.video().pixels.subarray(0,240*108*4)));
  }
  results.push({samples,final:sha(core.video().pixels.subarray(0,240*109*4))});
 }
 assert.ok([...results[1].samples].filter(f=>!results[0].samples.has(f)).length>=8,'donor must render different native frames');
 assert.ok([...results[2].samples].some(f=>!results[0].samples.has(f)),'stronger impact must render a different native frame');
 assert.equal(results[0].final,results[1].final,'settled battle area, including both HP bars, must match');
 assert.equal(results[0].final,results[2].final,'stronger impact must not change the battle result');
 await assert.rejects(leafGreenMovePreviewROM(clean,33,{}),/No native preview/);
 await assert.rejects(leafGreenMovePreviewROM(clean,10,{animationDonor:52}),/not been verified/);
 await assert.rejects(leafGreenMovePreviewROM(clean,10,{animationShakeSteps:12}),/timing is only verified/);
 console.log('PASS exact LeafGreen: native Scratch/Thunderbolt sequences differ; settled battle frame and HP bars match.');
}finally{core?.unload();await rm(tmp,{recursive:true,force:true});}
