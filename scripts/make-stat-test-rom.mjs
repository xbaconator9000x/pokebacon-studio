// Writes a copy of a ROM where one species has its base stats replaced, so an in-game summary screen shows the edit.
// Usage: node scripts/make-stat-test-rom.mjs ROM.gba OUT.gba SPECIES HP,ATK,DEF,SPE,SPA,SPD [TYPE1,TYPE2]
import fs from 'node:fs';
import {GbaMaps} from '../dist/rom.js';
import {discoverGameData,readGameData,applyGameDataEdits} from '../dist/game-data.js';
import {RomOutput} from '../dist/rom-writer.js';
const [file,out,name,stats,types]=process.argv.slice(2);
if(!stats){console.error('Usage: make-stat-test-rom.mjs ROM.gba OUT.gba SPECIES HP,ATK,DEF,SPE,SPA,SPD');process.exit(2);}
const reader=await new GbaMaps(new Uint8Array(fs.readFileSync(file))).discover();
const profile=await discoverGameData(reader,{sourceSha256:'t'});
const r=readGameData(reader.bytes,profile).species.find(s=>s.name.toUpperCase()===name.toUpperCase());
if(!r){console.error('species not found:',name);process.exit(1);}
const o=new RomOutput(reader.bytes);applyGameDataEdits(reader.bytes,profile,{species:{[r.id]:{stats:stats.split(',').map(Number),...(types?{types:types.split(',').map(Number)}:{})}}},o);
fs.writeFileSync(out,o.bytes);console.log('wrote',out,name,r.stats.join('/'),'->',stats);
