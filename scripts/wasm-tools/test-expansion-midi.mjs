import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import assert from 'node:assert/strict';import {spawnSync,execFileSync} from 'node:child_process';import {fileURLToPath,pathToFileURL} from 'node:url';import {createHash} from 'node:crypto';
const [root,helpers,oldWorker,published]=process.argv.slice(2).map(p=>path.resolve(p));
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'pb-ee-midi-')),repo=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),dir=path.join(repo,'dist/decomp-build');
const digest=b=>createHash('sha256').update(b).digest('hex');assert.equal(execFileSync('git',['-C',root,'rev-parse','HEAD'],{encoding:'utf8'}).trim(),'79dd436920845ebc145577649de624f65298c209');
const load=async file=>{let text=fs.readFileSync(file,'utf8');for(const f of ['make.js','generated-shell.js','expansion-generators.js','learnset-generators.js','checkpoint-cache.js'])text=text.replace("'./"+f+"'",JSON.stringify(pathToFileURL(path.join(dir,f)).href));globalThis.onmessage=null;return import('data:text/javascript;base64,'+Buffer.from(text+'\nexport {runLine,writeFile,readFile,chosen,chosenFingerprints,toolMods,sources};').toString('base64'));};
const prefix='sound/songs/midi/',first='mus_abandoned_ship';
try{
 const data=fs.readFileSync(path.join(root,prefix+first+'.mid'));
 const bad=await load(oldWorker);bad.chosen.mid2agb='hns';const old=fs.readFileSync(published);assert.equal(digest(old),'eb034849874024c5536f64a5345bd039a467fe447ef1cf443658857fccaaabcb');
 bad.toolMods.set('hns/mid2agb',await WebAssembly.compile(old));bad.writeFile(prefix+first+'.mid',new Uint8Array(data));
 const failure=await bad.runLine('tools/mid2agb/mid2agb '+prefix+first+'.mid '+prefix+first+'.s -E -R50 -G_abandoned_ship -V080','');assert.notEqual(failure.code,0);assert.match(failure.log,/fatal: out of memory or internal error/);
 const host=await load(path.join(dir,'worker.js'));host.chosen.mid2agb='expansion-1.17.2';host.chosenFingerprints.mid2agb='7ad556074eeabc95';const bytes=fs.readFileSync(path.join(helpers,'mid2agb.wasm')),manifest=JSON.parse(fs.readFileSync(path.join(helpers,'exact-tools.json'),'utf8'));assert.equal(digest(bytes),manifest.wasmSHA256.mid2agb);host.toolMods.set('expansion-1.17.2/mid2agb',await WebAssembly.compile(bytes));
 for(const p of ['include/config/battle.h','include/config/general.h'])host.writeFile(p,new Uint8Array(fs.readFileSync(path.join(root,p))));
 const configs=fs.readFileSync(path.join(root,prefix+'midi.cfg'),'utf8').trim().split(/\r?\n/).map(l=>{const [name,opts]=l.split(':');return [name.replace(/\.mid$/,''),opts.trim().split(/\s+/)];});
 assert.equal(configs.length,530);assert.equal(new Set(configs.map(x=>x[0])).size,530);
 fs.mkdirSync(path.join(tmp,prefix),{recursive:true});
 const native=path.join(root,'tools/mid2agb/mid2agb');
 for(const [name,opts] of configs){
  const input=prefix+name+'.mid',output=prefix+name+'.s',b=fs.readFileSync(path.join(root,input));fs.writeFileSync(path.join(tmp,input),b);host.writeFile(input,new Uint8Array(b));
  const r=spawnSync(native,[input,output,...opts],{cwd:tmp});assert.equal(r.status,0,name+' '+r.stderr.toString());
  const wasm=await host.runLine('tools/mid2agb/mid2agb '+[input,output,...opts].join(' '),'');assert.equal(wasm.code,0,name+' '+wasm.log);
  const expected=fs.readFileSync(path.join(tmp,output));assert.deepEqual(Buffer.from(host.readFile(output)),expected,name);
 }
 const output=prefix+first+'.s',input=prefix+first+'.mid',before=Buffer.from(host.readFile(output));
 host.sources.add(output);assert.notEqual((await host.runLine('tools/mid2agb/mid2agb '+input+' '+output+' -E -R50 -G_abandoned_ship -V080','')).code,0);assert.deepEqual(Buffer.from(host.readFile(output)),before);host.sources.delete(output);
 const cfg=fs.readFileSync(path.join(root,'include/config/battle.h'));host.writeFile('include/config/battle.h',new Uint8Array(Buffer.concat([cfg,Buffer.from('\n// drift')])));const drift=await host.runLine('tools/mid2agb/mid2agb '+input+' '+output+' -E -R50 -G_abandoned_ship -V080','');assert.notEqual(drift.code,0);assert.match(drift.log,/configuration differs/);assert.deepEqual(Buffer.from(host.readFile(output)),before);host.writeFile('include/config/battle.h',new Uint8Array(cfg));
 const missing=await host.runLine('tools/mid2agb/mid2agb missing.mid '+output+' -E -R50 -G_abandoned_ship -V080','');assert.notEqual(missing.code,0);assert.equal(host.readFile(output),null);
 console.log('PASS old published MIDI tool reproduced symbolic voicegroup failure; all 530 exact upstream MIDI recipes native/WASI production virtual worker byte parity, including se_low_health; protected source/config drift/missing input refused.');
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
