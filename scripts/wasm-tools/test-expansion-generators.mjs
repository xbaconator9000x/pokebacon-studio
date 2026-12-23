import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';import {reviewedExpansionGenerator,wildEncountersHeader,scriptCommandsHeader} from '../../dist/decomp-build/expansion-generators.js';
const src=path.resolve(process.argv[2]),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'pb-ee-generators-'));
const wild='tools/wild_encounters/wild_encounters_to_header.py',commands='tools/misc/make_scr_cmd_constants.py',wildOut='src/data/wild_encounters.h',commandsOut='include/constants/script_commands.h';
const inputs=[wild,commands,'src/data/wild_encounters.json','include/config/overworld.h','include/constants/rtc.h','data/script_cmd_table.inc'];
const files=new Map(),write=(p,b)=>files.set(p,Uint8Array.from(b)),read=p=>files.get(p),dec=new TextDecoder(),enc=new TextEncoder();
const put=(f,b)=>{const dst=path.join(tmp,f);fs.mkdirSync(path.dirname(dst),{recursive:true});fs.writeFileSync(dst,b);};
const native=(script,out)=>{const r=spawnSync('python3',[script],{cwd:tmp,maxBuffer:16*1024*1024});assert.equal(r.status,0,r.stderr.toString());return fs.readFileSync(path.join(tmp,out));};
try{
 for(const f of inputs){const b=fs.readFileSync(path.join(src,f));write(f,b);put(f,b);}
 assert.equal(await reviewedExpansionGenerator(commands,read,write),true);assert.deepEqual(Buffer.from(read(commandsOut)),native(commands,commandsOut));
 assert.equal(await reviewedExpansionGenerator(wild,read,write),true);assert.deepEqual(Buffer.from(read(wildOut)),native(wild,wildOut));
 const config='include/config/overworld.h',changed=dec.decode(read(config)).replace(/(#define OW_TIME_OF_DAY_ENCOUNTERS\s+)FALSE/,'$1TRUE');write(config,enc.encode(changed));put(config,enc.encode(changed));
 assert.equal(await reviewedExpansionGenerator(wild,read,write),true);assert.deepEqual(Buffer.from(read(wildOut)),native(wild,wildOut));
 const old=read(commands).slice();old[0]^=1;write(commands,old);await assert.rejects(reviewedExpansionGenerator(commands,read,write),/Unreviewed Python generator/);
 assert.equal(await reviewedExpansionGenerator('tools/not-reviewed.py',read,write),false);
 console.log('PASS script constants and wild encounters byte-identical to exact native Python (stock and enabled day/night); source drift refused and arbitrary scripts not run');
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
