// Applies a hex edit through the app's hex workspace (stage, then install) and writes the ROM.
// Usage: node scripts/make-hex-test-rom.mjs ROM.gba OUT.gba 0xOFFSET "HEX BYTES"
import fs from 'node:fs';
import {RomOutput} from '../dist/rom-writer.js';
import {stageROMHex,installROMHexEdits,hexInput} from '../dist/native-hex-workspace.js';
const [file,out,at,hex]=process.argv.slice(2);
if(!hex){console.error('Usage: make-hex-test-rom.mjs ROM.gba OUT.gba 0xOFFSET "HEX BYTES"');process.exit(2);}
const source=new Uint8Array(fs.readFileSync(file)),project={},id='1'.repeat(64);
const bytes=hexInput(hex);
const r=stageROMHex(project,id,source,Number(at),bytes);
const o=new RomOutput(source);const res=installROMHexEdits(project,id,source,o);
fs.writeFileSync(out,o.bytes);console.log('wrote',out,JSON.stringify(r),JSON.stringify(res));
