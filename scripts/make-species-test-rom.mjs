// Writes a copy of a ROM with a species patch applied (any field the Pokémon editor can write),
// so an in-game run can show it. Usage:
//   node scripts/make-species-test-rom.mjs ROM.gba OUT.gba TORCHIC '{"abilities":[26,26],"learnset":[{"level":1,"move":52}]}'
import fs from 'node:fs';
import {GbaMaps} from '../dist/rom.js';
import {discoverGameData,readGameData,applyGameDataEdits} from '../dist/game-data.js';
import {RomOutput} from '../dist/rom-writer.js';
const [file,out,name,json]=process.argv.slice(2);
if(!json){console.error('Usage: make-species-test-rom.mjs ROM.gba OUT.gba SPECIES \'{"field":value}\'');process.exit(2);}
const reader=await new GbaMaps(new Uint8Array(fs.readFileSync(file))).discover();
const profile=await discoverGameData(reader,{sourceSha256:'t'});
const r=readGameData(reader.bytes,profile).species.find(s=>s.name.toUpperCase()===name.toUpperCase());
if(!r){console.error('species not found:',name);process.exit(1);}
const o=new RomOutput(reader.bytes);applyGameDataEdits(reader.bytes,profile,{species:{[r.id]:JSON.parse(json)}},o);
fs.writeFileSync(out,o.bytes);console.log('wrote',out,name,'before:',JSON.stringify({abilities:r.abilities,learnset:r.learnset?.slice(0,4),evolutions:r.evolutions}));
