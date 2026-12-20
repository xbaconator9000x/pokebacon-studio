import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {GbaMaps} from '../dist/rom.js';
import {gameContext} from '../dist/game-runtime.js';
import {readGameData,verifiedStockMovePresets,STOCK_EMERALD_MOVE_SHA,STOCK_LEAF_GREEN_MOVE_SHA,STOCK_RUBY_MOVE_SHA,STOCK_SAPPHIRE_MOVE_SHA,stockMovePresetBase} from '../dist/game-data.js';
import {STOCK_FIRE_RED_SHA} from '../dist/verified-frlg.js';
import {buildRom} from '../dist/rom-writer.js';
import {newProject} from '../dist/model.js';
import {editsFor} from '../dist/game-edits.js';

test('stock presets require exact supported source profile and the matching original move records',()=>{
 const profile={sourceSha256:STOCK_FIRE_RED_SHA,capabilities:{moves:true}};
 const moves=[];
 moves[36]={effect:48,power:90,type:0,accuracy:85,pp:20,secondaryChance:0,target:0,priority:0,flags:51};
 moves[63]={effect:80,power:150,type:0,accuracy:90,pp:5,secondaryChance:0,target:0,priority:0,flags:50};
 for(const [hash,name] of [[STOCK_FIRE_RED_SHA,'English FireRed 1.0'],[STOCK_EMERALD_MOVE_SHA,'English Emerald'],[STOCK_LEAF_GREEN_MOVE_SHA,'English LeafGreen 1.0'],[STOCK_RUBY_MOVE_SHA,'English Ruby 1.0'],[STOCK_SAPPHIRE_MOVE_SHA,'English Sapphire 1.0']]){
  assert.equal(stockMovePresetBase(hash),name);
  assert.deepEqual(verifiedStockMovePresets(hash,{...profile,sourceSha256:hash},moves).map(x=>[x.id,x.effect]),[['recharge',80],['recoil',48]]);
 }
 assert.equal(stockMovePresetBase('b'.repeat(64)),null);
 assert.deepEqual(verifiedStockMovePresets(STOCK_FIRE_RED_SHA,profile,moves).map(x=>[x.id,x.effect]),[['recharge',80],['recoil',48]]);
 assert.deepEqual(verifiedStockMovePresets('A'.repeat(64),profile,moves),[]);
 assert.deepEqual(verifiedStockMovePresets(STOCK_FIRE_RED_SHA,{...profile,rse:true},moves),[]);
 assert.deepEqual(verifiedStockMovePresets(STOCK_FIRE_RED_SHA,{...profile,moveLayout:{stride:68}},moves),[]);
 moves[63].effect=1;
 assert.deepEqual(verifiedStockMovePresets(STOCK_FIRE_RED_SHA,profile,moves).map(x=>x.id),['recoil']);
 moves[175]={effect:99,power:1,type:0,accuracy:100,pp:15,secondaryChance:0,target:0,priority:0,flags:51};
 for(const hash of [STOCK_FIRE_RED_SHA,STOCK_EMERALD_MOVE_SHA]){
  assert.deepEqual(verifiedStockMovePresets(hash,{...profile,sourceSha256:hash},moves).find(x=>x.id==='low-hp-power'),{id:'low-hp-power',label:'More power when the user has lower HP (Flail)',effect:99,target:0,secondaryChance:0,power:1});
 }
 for(const hash of [STOCK_LEAF_GREEN_MOVE_SHA,STOCK_RUBY_MOVE_SHA,STOCK_SAPPHIRE_MOVE_SHA])assert.equal(verifiedStockMovePresets(hash,{...profile,sourceSha256:hash},moves).some(x=>x.id==='low-hp-power'),false);
 moves[175].power=20;
 assert.equal(verifiedStockMovePresets(STOCK_EMERALD_MOVE_SHA,{...profile,sourceSha256:STOCK_EMERALD_MOVE_SHA},moves).some(x=>x.id==='low-hp-power'),false);
});

for(const [name,hash,rom,prefix] of [
 ['English FireRed 1.0',STOCK_FIRE_RED_SHA,process.env.PB_STOCK_FIRERED_ROM,''],
 ['English Emerald',STOCK_EMERALD_MOVE_SHA,process.env.PB_STOCK_EMERALD_ROM,'emerald-'],
 ['English LeafGreen 1.0',STOCK_LEAF_GREEN_MOVE_SHA,process.env.PB_STOCK_LEAFGREEN_ROM,'leafgreen-'],
 ['English Ruby 1.0',STOCK_RUBY_MOVE_SHA,process.env.PB_STOCK_RUBY_ROM,'ruby-'],
 ['English Sapphire 1.0',STOCK_SAPPHIRE_MOVE_SHA,process.env.PB_STOCK_SAPPHIRE_ROM,'sapphire-'],
]){
test(name+' private export applies only the selected effect and any required native power marker to Tackle',{skip:!rom},async()=>{
 const bytes=new Uint8Array(readFileSync(rom));
 assert.equal(createHash('sha256').update(bytes).digest('hex'),hash);
 const reader=await new GbaMaps(bytes,'Private stock '+name).discover();
 const c=await gameContext(reader),stock=c.data.moves[33];
 const presets=verifiedStockMovePresets(c.hash,c.profile,c.data.moves);
 assert.equal(stock.name.toLowerCase(),'tackle');assert.equal(presets.length,[STOCK_FIRE_RED_SHA,STOCK_EMERALD_MOVE_SHA].includes(hash)?3:2);
 const target=c.profile.moves+33*(c.profile.moveStride||12);
 for(const {id,effect,secondaryChance,target:moveTarget,power} of presets){
  const project=newProject(name+' move preset test');project.maps=[];
  editsFor(project,c.hash,true).moves[33]={effect,secondaryChance,target:moveTarget,...(power===undefined?{}:{power})};
  const output=await buildRom(project,reader,{sourceId:c.hash,renderMap(){throw Error('No linked maps changed.');}});
  assert.deepEqual(output.dataReports,['Move 33']);
  assert.equal(output.romIntegrity.unchangedOutsideDeclaredWrites,true);
  assert.equal(output.bytes.length,bytes.length);
  assert.equal(Buffer.compare(output.bytes.subarray(0,target),bytes.subarray(0,target)),0);
  const preserved=target+(power===undefined?1:2);
  assert.equal(Buffer.compare(output.bytes.subarray(preserved),bytes.subarray(preserved)),0);
  const edited=readGameData(output.bytes,c.profile).moves[33];
  assert.deepEqual(edited,{...stock,effect,power:power??stock.power});
  const invalid=structuredClone(project);
  editsFor(invalid,c.hash,true).moves[33].power=0;
  await assert.rejects(buildRom(invalid,reader,{sourceId:c.hash,renderMap(){throw Error('No linked maps changed.');}}),power===undefined?/positive power/:/native power marker/);
  if(process.env.PB_PRIVATE_PRESET_TEST_DIR)writeFileSync(join(process.env.PB_PRIVATE_PRESET_TEST_DIR,prefix+id+'.gba'),output.bytes);
 }
});

}
