// Writes a copy of a pokeemerald ROM whose regional (Hoenn) dex starts with the given species.
// Usage: node scripts/make-dex-order-test-rom.mjs ROM.gba OUT.gba "TORCHIC,TREECKO,MUDKIP"
import fs from 'node:fs';
import {GbaMaps} from '../dist/rom.js';
import {discoverGameData,readGameData,applyGameDataEdits} from '../dist/game-data.js';
import {RomOutput} from '../dist/rom-writer.js';
const [file,out,list]=process.argv.slice(2);
if(!list){console.error('Usage: make-dex-order-test-rom.mjs ROM.gba OUT.gba "TORCHIC,TREECKO"');process.exit(2);}
const reader=await new GbaMaps(new Uint8Array(fs.readFileSync(file))).discover();
const profile=await discoverGameData(reader,{sourceSha256:'t'}),data=readGameData(reader.bytes,profile);
const dexOrder=list.split(',').map(n=>{const s=data.species.find(x=>x.name.toUpperCase()===n.trim().toUpperCase());if(!s){console.error('species not found:',n);process.exit(1);}return s.id;});
const o=new RomOutput(reader.bytes);const rep=applyGameDataEdits(reader.bytes,profile,{dexOrder},o);
fs.writeFileSync(out,o.bytes);console.log('wrote',out,JSON.stringify(dexOrder),rep.join('; '));
