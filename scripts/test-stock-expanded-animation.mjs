// Private exact-ROM inputs only. The optional outputs are private playtest files.
import {session,fs,assert} from './qa-harness.mjs';
import {createHash} from 'node:crypto';

const profiles=[
 [process.env.PBS_STOCK_EMERALD_ROM,'Emerald',0x2c8d6c],
 [process.env.PBS_STOCK_FIRERED_ROM,'FireRed',0x1c68f4],
].filter(([file])=>file);
if(!profiles.length)throw Error('Set PBS_STOCK_EMERALD_ROM or PBS_STOCK_FIRERED_ROM to an original US 1.0 ROM.');

for(const [file,game,table] of profiles){
 const clean=fs.readFileSync(file),hash=createHash('sha256').update(clean).digest('hex');
 let s=await session({},true);
 const open=async (move,id)=>{
  await s.qa.state.gameTools.open('moves');
  s.input('#gameSearch',move.toLowerCase());
  s.$(`[data-game-record="${id}"]`).click();
  assert.deepEqual([...s.$('#moveAnimation').options].map(x=>x.textContent),[`Default (${move})`,'Thunderbolt','Ember','Water Gun']);
  assert.equal(!!s.$('#moveShakePanel'),id===10);
 };
 const choose=(id)=>{s.input('#moveAnimation',String(id),'change');s.submit();};
 const expect=async choices=>{
  const edited=await s.qa.compileROM({allowUnboundMaps:true}),expected=Buffer.from(clean);
  for(const [recipient,donor] of choices){
   expected.writeUInt32LE(clean.readUInt32LE(table+donor*4),table+recipient*4);
  }
  assert.ok(expected.equals(edited.bytes),'exact animation pointers only');
  return edited;
 };
 await s.qa.readROM(clean,hash);
 await open('Scratch',10);choose(52);
 await open('Tackle',33);choose(55);
 const first=await expect([[10,52],[33,55]]);
 if(process.env.PBS_ANIMATION_PRIVATE_DIR)fs.writeFileSync(`${process.env.PBS_ANIMATION_PRIVATE_DIR}/${game}-ember-water.private.gba`,first.bytes);
 const persisted=await s.close();
 s=await session(persisted,true);
 await s.qa.readROM(clean,hash);
 await open('Scratch',10);
 assert.equal(s.$('#moveAnimation').value,'52');
 assert.ok(s.$('#moveShakePanel').hidden);
 choose(55);
 await open('Tackle',33);
 assert.equal(s.$('#moveAnimation').value,'55');
 choose(52);
 const swapped=await expect([[10,55],[33,52]]);
 if(process.env.PBS_ANIMATION_PRIVATE_DIR)fs.writeFileSync(`${process.env.PBS_ANIMATION_PRIVATE_DIR}/${game}-water-ember.private.gba`,swapped.bytes);
 await open('Tackle',33);choose('');
 await expect([[10,55]]);
 await open('Scratch',10);choose('');
 await expect([]);
 await s.close();
 console.log(`PASS ${game}: editor menu, two independent assignments, exact export, cold reopen, swapped donors, and independent reset.`);
}
