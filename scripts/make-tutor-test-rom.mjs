// Writes a copy of a ROM where a species' tutor compatibility is set (pokeemerald).
// Usage: node scripts/make-tutor-test-rom.mjs ROM.gba OUT.gba SPECIES all|none|0,1,5 (tutor indices)
import fs from 'node:fs';
import {GbaMaps} from '../dist/rom.js';
import {discoverGameData,readGameData,applyGameDataEdits} from '../dist/game-data.js';
import {RomOutput} from '../dist/rom-writer.js';
import {findTutors} from '../dist/tutor-data.js';
const [file,out,name,list]=process.argv.slice(2);
if(!list){console.error('Usage: make-tutor-test-rom.mjs ROM.gba OUT.gba SPECIES all|none|0,1,5');process.exit(2);}
const reader=await new GbaMaps(new Uint8Array(fs.readFileSync(file))).discover();
const profile=await discoverGameData(reader,{sourceSha256:'t'});
const r=readGameData(reader.bytes,profile).species.find(s=>s.name.toUpperCase()===name.toUpperCase());
if(!r){console.error('species not found:',name);process.exit(1);}
const want=new Set(list.split(','));
const TUTOR_COUNT=findTutors(reader.bytes).count;const flags=Array.from({length:TUTOR_COUNT},(_,i)=>list==='all'||want.has(String(i)));
const o=new RomOutput(reader.bytes);const rep=applyGameDataEdits(reader.bytes,profile,{tutors:{[r.id]:flags}},o);
fs.writeFileSync(out,o.bytes);console.log('wrote',out,name,flags.filter(Boolean).length,'flags',rep.join('; '));
