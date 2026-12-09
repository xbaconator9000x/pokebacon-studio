// Builds ready-to-load emulator states from the FireRed test fixture ROM (docs/fixtures/).
// Usage: node scripts/make-fixture-states.mjs ROM.gba OUTDIR
// Writes OUTDIR/fr_battle_menu.state (Weedle battle at FIGHT/BAG/POKEMON/RUN)
//        OUTDIR/fr_bag.state (the Bag screen, opened from that menu).
// Load one with: LOAD=OUTDIR/fr_bag.state node scripts/emu-drive.mjs ROM.gba '[...]' OUT
// States only fit the exact ROM they were made from, so rebuild them after rebuilding the ROM.
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import{createRequire}from'node:module';
const root=path.resolve(import.meta.dirname,'..'),vendor=path.join(root,'dist/vendor/mgba');
const [rom,outDir]=process.argv.slice(2);
if(!outDir){console.error('Usage: make-fixture-states.mjs ROM.gba OUTDIR');process.exit(2);}
fs.mkdirSync(outDir,{recursive:true});
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'mgba-'));
fs.copyFileSync(path.join(vendor,'mgba.js'),path.join(tmp,'mgba.cjs'));fs.copyFileSync(path.join(vendor,'mgba.wasm'),path.join(tmp,'mgba.wasm'));
const make=createRequire(import.meta.url)(path.join(tmp,'mgba.cjs'));
const {PlaytestCore,GBA_KEYS:K}=await import(path.join(root,'dist/playtest-core.js'));
const c=new PlaytestCore(await make({}));c.load(new Uint8Array(fs.readFileSync(rom)));
const run=(steps)=>{for(const [key,hold,wait,rep] of steps)for(let r=0;r<(rep||1);r++){for(let i=0;i<hold;i++)c.frame(K[key]||0);for(let i=0;i<wait;i++)c.frame(0);}};
const save=(name)=>{fs.writeFileSync(path.join(outDir,name),Buffer.from(c.snapshot()));console.log('wrote',name);};
// Title and Oak speech, both naming screens, then the fixture's battle starts by itself.
run([['a',3,14,260],['start',3,30,1],['a',3,30,1],['a',3,14,60],['start',3,30,1],['a',3,30,1],['a',3,14,200]]);
// Past the opening lines to the command menu.
run([['a',3,200,4]]);
save('fr_battle_menu.state');
run([['right',3,30,1],['a',3,150,1]]);
save('fr_bag.state');
fs.rmSync(tmp,{recursive:true,force:true});
