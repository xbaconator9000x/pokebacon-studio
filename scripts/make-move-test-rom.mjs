// Writes a copy of a ROM with one move's fields changed, so an in-game fight menu shows the edit.
// Usage: node scripts/make-move-test-rom.mjs ROM.gba OUT.gba MOVE power=90,pp=40,type=11,accuracy=100
import fs from 'node:fs';
import {GbaMaps} from '../dist/rom.js';
import {discoverGameData,readGameData,applyGameDataEdits} from '../dist/game-data.js';
import {RomOutput} from '../dist/rom-writer.js';
const [file,out,name,fields]=process.argv.slice(2);
if(!fields){console.error('Usage: make-move-test-rom.mjs ROM.gba OUT.gba MOVE field=value,field=value');process.exit(2);}
const reader=await new GbaMaps(new Uint8Array(fs.readFileSync(file))).discover();
const profile=await discoverGameData(reader,{sourceSha256:'t'});
const m=readGameData(reader.bytes,profile).moves.find(x=>x.name.toUpperCase()===name.toUpperCase());
if(!m){console.error('move not found:',name);process.exit(1);}
const patch=Object.fromEntries(fields.split(',').map(f=>{const [k,v]=f.split('=');return[k,Number(v)];}));
const o=new RomOutput(reader.bytes);applyGameDataEdits(reader.bytes,profile,{moves:{[m.id]:patch}},o);
fs.writeFileSync(out,o.bytes);console.log('wrote',out,name,JSON.stringify(patch));
