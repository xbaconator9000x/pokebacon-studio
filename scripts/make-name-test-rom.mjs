// Writes a copy of a ROM with a species and a move renamed, so an in-game run can show the edit.
// Usage: node scripts/make-name-test-rom.mjs ROM.gba OUT.gba "OLD SPECIES=NEW" "OLD MOVE=NEW"
import fs from 'node:fs';
import {GbaMaps} from '../dist/rom.js';
import {discoverGameData,readGameData,applyGameDataEdits} from '../dist/game-data.js';
import {RomOutput} from '../dist/rom-writer.js';
const [file,out,sp,mv]=process.argv.slice(2);
if(!sp){console.error('Usage: make-name-test-rom.mjs ROM.gba OUT.gba "OLD SPECIES=NEW" "OLD MOVE=NEW"  (use - to skip one)');process.exit(2);}
const reader=await new GbaMaps(new Uint8Array(fs.readFileSync(file))).discover();
const profile=await discoverGameData(reader,{sourceSha256:'t'});
const data=readGameData(reader.bytes,profile),up=s=>s.toUpperCase();
const edits={species:{},moves:{}};
for(const [list,key,pair] of [[data.species,'species',sp],[data.moves,'moves',mv]]){
 if(!pair||pair==='-')continue;const [old,neu]=pair.split('=');const r=list.find(x=>up(x.name)===up(old));
 if(!r){console.error('not found:',old);process.exit(1);}edits[key][r.id]={name:neu};console.log(key,r.id,old,'->',neu);}
const o=new RomOutput(reader.bytes);applyGameDataEdits(reader.bytes,profile,edits,o);
fs.writeFileSync(out,o.bytes);console.log('wrote',out);
