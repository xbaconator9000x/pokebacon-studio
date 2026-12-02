// Writes a copy of a ROM where every land slot of one map's wild table is a chosen species,
// so an in-game run can show the edit. Usage: node scripts/make-encounter-test-rom.mjs ROM.gba OUT.gba KEY SPECIES
import fs from 'node:fs';
import {GbaMaps} from '../dist/rom.js';
import {discoverGameData,readGameData,applyGameDataEdits} from '../dist/game-data.js';
import {RomOutput} from '../dist/rom-writer.js';
const [file,out,key,sp]=process.argv.slice(2);
if(!sp){console.error('Usage: make-encounter-test-rom.mjs ROM.gba OUT.gba KEY SPECIES');process.exit(2);}
const reader=await new GbaMaps(new Uint8Array(fs.readFileSync(file))).discover();
const profile=await discoverGameData(reader,{sourceSha256:'t'});
const row=readGameData(reader.bytes,profile).encounters.find(r=>r.key===key);
if(!row?.groups.land){console.error('no land table for',key);process.exit(1);}
const g=structuredClone(row.groups.land);for(const s of g.slots)s.species=Number(sp);
const o=new RomOutput(reader.bytes);applyGameDataEdits(reader.bytes,profile,{encounters:{[key]:{land:g}}},o);
fs.writeFileSync(out,o.bytes);console.log('wrote',out,key,'all',g.slots.length,'land slots ->',sp);
