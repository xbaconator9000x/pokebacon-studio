// Writes a copy of a ROM where one trainer's party is replaced.
// Usage: node scripts/make-trainer-test-rom.mjs ROM.gba OUT.gba TRAINER_ID SPECIES:LEVEL[,SPECIES:LEVEL...]
import fs from 'node:fs';
import {GbaMaps} from '../dist/rom.js';
import {discoverGameData,readGameData,applyGameDataEdits} from '../dist/game-data.js';
import {RomOutput} from '../dist/rom-writer.js';
const [file,out,id,list]=process.argv.slice(2);
if(!list){console.error('Usage: make-trainer-test-rom.mjs ROM.gba OUT.gba TRAINER_ID SPECIES:LEVEL,...');process.exit(2);}
const reader=await new GbaMaps(new Uint8Array(fs.readFileSync(file))).discover();
const profile=await discoverGameData(reader,{sourceSha256:'t'});
const data=readGameData(reader.bytes,profile);
const t=data.trainers.find(x=>String(x.id)===id);
if(!t){console.error('trainer not found:',id);process.exit(1);}
const party=list.split(',').map(p=>{const [s,l]=p.split(':');const sp=data.species.find(x=>x.name.toUpperCase()===s.toUpperCase());if(!sp){console.error('species not found:',s);process.exit(1);}return {...t.party[0],species:sp.id,level:Number(l),heldItem:0,moves:[]};});
const o=new RomOutput(reader.bytes);
const rep=applyGameDataEdits(reader.bytes,profile,{trainers:{[t.id]:{party,customMoves:false,heldItems:false}}},o);
fs.writeFileSync(out,o.bytes);console.log('wrote',out,t.name,'->',list,rep.join('; '));
