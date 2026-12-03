// Headless driver for the bundled mGBA core, for in-game checks of exported ROMs.
// Usage: [LOAD=in.state] node scripts/emu-drive.mjs ROM.gba '[["a",3,40,10],["up",16,6,5]]' OUTPREFIX
// Each step is [key, holdFrames, waitFrames, repeat]. Writes OUTPREFIX_end.ppm and OUTPREFIX.state.
// Hold d-pad keys 16+ frames (shorter taps are lost during map scrolling). Needs Node 20+.
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import{createRequire}from'node:module';
const root=path.resolve(import.meta.dirname,'..'),vendor=path.join(root,'dist/vendor/mgba');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'mgba-'));
fs.copyFileSync(path.join(vendor,'mgba.js'),path.join(tmp,'mgba.cjs'));fs.copyFileSync(path.join(vendor,'mgba.wasm'),path.join(tmp,'mgba.wasm'));
const make=createRequire(import.meta.url)(path.join(tmp,'mgba.cjs'));
const {PlaytestCore,GBA_KEYS:K}=await import(path.join(root,'dist/playtest-core.js'));
const [rom,json,out]=process.argv.slice(2);
if(!out){console.error('Usage: emu-drive.mjs ROM.gba STEPS_JSON OUTPREFIX');process.exit(2);}
const c=new PlaytestCore(await make({}));c.load(new Uint8Array(fs.readFileSync(rom)));
if(process.env.LOAD)c.restore(new Uint8Array(fs.readFileSync(process.env.LOAD)));
for(const [key,hold,wait,rep] of JSON.parse(json))for(let r=0;r<(rep||1);r++){for(let i=0;i<hold;i++)c.frame(K[key]||0);for(let i=0;i<wait;i++)c.frame(0);}
const v=c.video(),b=Buffer.alloc(v.width*v.height*3);for(let i=0,j=0;i<v.pixels.length;i+=4){b[j++]=v.pixels[i];b[j++]=v.pixels[i+1];b[j++]=v.pixels[i+2];}
fs.writeFileSync(out+'_end.ppm',Buffer.concat([Buffer.from(`P6 ${v.width} ${v.height} 255\n`),b]));fs.writeFileSync(out+'.state',Buffer.from(c.snapshot()));
fs.rmSync(tmp,{recursive:true,force:true});console.log('ok',out);
