// Writes a copy of a ROM where every land slot of one map's wild table is a chosen species,
// so an in-game run can show the edit. Usage: node scripts/make-encounter-test-rom.mjs ROM.gba OUT.gba KEY[,KEY...] SPECIES
import fs from 'node:fs';
import {GbaMaps} from '../dist/rom.js';
import {discoverGameData,readGameData,applyGameDataEdits} from '../dist/game-data.js';
import {RomOutput} from '../dist/rom-writer.js';
const [file,out,key,sp]=process.argv.slice(2);
if(!sp){console.error('Usage: make-encounter-test-rom.mjs ROM.gba OUT.gba KEY SPECIES');process.exit(2);}
const reader=await new GbaMaps(new Uint8Array(fs.readFileSync(file))).discover();
const profile=await discoverGameData(reader,{sourceSha256:'t'});
const rows=readGameData(reader.bytes,profile).encounters,encounters={};
for(const k of key.split(',')){const row=rows.find(r=>r.key===k);
if(!row?.groups.land){console.error('skipping',k,'(no land table)');continue;}
const g=structuredClone(row.groups.land);for(const s of g.slots)s.species=Number(sp);encounters[k]={land:g};}
const o=new RomOutput(reader.bytes);applyGameDataEdits(reader.bytes,profile,{encounters},o);
fs.writeFileSync(out,o.bytes);console.log('wrote',out,Object.keys(encounters).join(','),'land slots ->',sp);
