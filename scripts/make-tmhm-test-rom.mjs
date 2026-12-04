// Writes a copy of a ROM where a species' TM/HM compatibility is set.
// Usage: node scripts/make-tmhm-test-rom.mjs ROM.gba OUT.gba SPECIES all|none|TM01,TM02,HM01...
import fs from 'node:fs';
import {GbaMaps} from '../dist/rom.js';
import {discoverGameData,readGameData,applyGameDataEdits} from '../dist/game-data.js';
import {RomOutput} from '../dist/rom-writer.js';
import {TMHM_COUNT,tmhmLabel} from '../dist/tmhm-data.js';
const [file,out,name,list]=process.argv.slice(2);
if(!list){console.error('Usage: make-tmhm-test-rom.mjs ROM.gba OUT.gba SPECIES all|none|TM01,HM01');process.exit(2);}
const reader=await new GbaMaps(new Uint8Array(fs.readFileSync(file))).discover();
const profile=await discoverGameData(reader,{sourceSha256:'t'});
const r=readGameData(reader.bytes,profile).species.find(s=>s.name.toUpperCase()===name.toUpperCase());
if(!r){console.error('species not found:',name);process.exit(1);}
const want=new Set(list.toUpperCase().split(','));
const flags=Array.from({length:TMHM_COUNT},(_,i)=>want.has('ALL')||want.has(tmhmLabel(i)));
const o=new RomOutput(reader.bytes);const rep=applyGameDataEdits(reader.bytes,profile,{tmhm:{[r.id]:flags}},o);
fs.writeFileSync(out,o.bytes);console.log('wrote',out,name,flags.filter(Boolean).length,'flags',rep.join('; '));
