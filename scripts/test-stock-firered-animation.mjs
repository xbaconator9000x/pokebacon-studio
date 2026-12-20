// Optional private-ROM integration check; never bundle the input or output.
import {session,fs,assert} from './qa-harness.mjs';
import {createHash} from 'node:crypto';
const profiles=[
 [process.env.PBS_STOCK_FIRERED_ROM,'FireRed',0x1cd99e,0x1c68f4,0x081c7faa],
 [process.env.PBS_STOCK_LEAFGREEN_ROM,'LeafGreen',0x1cd97a,0x1c68d0,0x081c7f86],
 [process.env.PBS_STOCK_RUBY_ROM,'Ruby',0x1ce1fc,0x1c7168,0x081c880a],
 [process.env.PBS_STOCK_SAPPHIRE_ROM,'Sapphire',0x1ce18c,0x1c70f8,0x081c879a],
].filter(([path])=>path);
if(!profiles.length)throw Error('Set PBS_STOCK_<FIRERED, LEAFGREEN, RUBY or SAPPHIRE>_ROM to its original US 1.0 ROM.');
for(const [path,game,impact,table,donor] of profiles){
const bytes=fs.readFileSync(path),hash=createHash('sha256').update(bytes).digest('hex');
let s=await session({},true);
const openScratch=async()=>{
 await s.qa.state.gameTools.open('moves');
 s.input('#gameSearch','scratch');
 s.$('[data-game-record="10"]').click();
 assert.deepEqual([...s.$('#moveAnimation').options].map(x=>x.textContent),game==='FireRed'?['Default (Scratch)','Thunderbolt','Ember','Water Gun']:['Default (Scratch)','Thunderbolt']);
};
await s.qa.readROM(bytes,hash);
await openScratch();
assert.equal(s.$('#moveAnimation').value,'');
assert.match(s.$('#moveAnimationHint').textContent,new RegExp(game+' 1\.0'));
s.input('#moveAnimationShake','7','change');
s.submit();
const shaken=await s.qa.compileROM({allowUnboundMaps:true});
assert.equal(shaken.bytes[impact],7);
assert.ok(bytes.subarray(0,impact).equals(shaken.bytes.subarray(0,impact)));
assert.ok(bytes.subarray(impact+1).equals(shaken.bytes.subarray(impact+1)));
await openScratch();
assert.equal(s.$('#moveAnimationShake').value,'7');
s.input('#moveAnimation','85','change');
assert.equal(s.$('#moveAnimationShake').disabled,true);
s.submit();
assert.equal(s.qa.state.project.romEdits[hash].moves[10].animationDonor,85);
const modified=await s.qa.compileROM({allowUnboundMaps:true}),slot=table+10*4;
assert.equal(new DataView(modified.bytes.buffer).getUint32(slot,true),donor);
assert.ok(bytes.subarray(0,slot).equals(modified.bytes.subarray(0,slot)));
assert.ok(bytes.subarray(slot+4).equals(modified.bytes.subarray(slot+4)));
const persisted=await s.close();
s=await session(persisted,true);
await s.qa.readROM(bytes,hash);
await openScratch();
assert.equal(s.$('#moveAnimation').value,'85');
s.input('#moveAnimation','','change');
s.submit();
const restored=await s.qa.compileROM({allowUnboundMaps:true});
assert.ok(bytes.equals(restored.bytes));
await s.close();
console.log('PASS '+game+' actual editor: shake/alias, save, exact exports, cold project reopen and exact Default restore.');
}
