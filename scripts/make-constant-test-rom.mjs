// Writes a copy of a ROM with an engine constant changed (currently shiny-odds on pokeemerald).
// Usage: node scripts/make-constant-test-rom.mjs ROM.gba OUT.gba shiny-odds=256
import fs from 'node:fs';
import {GbaMaps} from '../dist/rom.js';
import {discoverGameData,applyGameDataEdits} from '../dist/game-data.js';
import {RomOutput} from '../dist/rom-writer.js';
const [file,out,...pairs]=process.argv.slice(2);
if(!pairs.length){console.error('Usage: make-constant-test-rom.mjs ROM.gba OUT.gba shiny-odds=256');process.exit(2);}
const reader=await new GbaMaps(new Uint8Array(fs.readFileSync(file))).discover();
const profile=await discoverGameData(reader,{sourceSha256:'t'});
const romConstants=Object.fromEntries(pairs.map(p=>{const [k,v]=p.split('=');return [k,Number(v)];}));
const o=new RomOutput(reader.bytes);const rep=applyGameDataEdits(reader.bytes,profile,{romConstants},o);
fs.writeFileSync(out,o.bytes);console.log('wrote',out,JSON.stringify(romConstants),rep.join('; '));
