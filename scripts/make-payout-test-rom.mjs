// Writes a copy of a ROM with trainer class payout multipliers changed.
// Usage: node scripts/make-payout-test-rom.mjs ROM.gba OUT.gba CLASSID=VALUE [CLASSID=VALUE...]
import fs from 'node:fs';
import {GbaMaps} from '../dist/rom.js';
import {discoverGameData,applyGameDataEdits} from '../dist/game-data.js';
import {RomOutput} from '../dist/rom-writer.js';
const [file,out,...pairs]=process.argv.slice(2);
if(!pairs.length){console.error('Usage: make-payout-test-rom.mjs ROM.gba OUT.gba CLASSID=VALUE ...');process.exit(2);}
const reader=await new GbaMaps(new Uint8Array(fs.readFileSync(file))).discover();
const profile=await discoverGameData(reader,{sourceSha256:'t'});
const trainerMoney=Object.fromEntries(pairs.map(p=>p.split('=').map(Number)));
const o=new RomOutput(reader.bytes);const rep=applyGameDataEdits(reader.bytes,profile,{trainerMoney},o);
fs.writeFileSync(out,o.bytes);console.log('wrote',out,JSON.stringify(trainerMoney),rep.join('; '));
