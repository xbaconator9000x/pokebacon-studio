import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync,spawnSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';

const [root,wasm]=process.argv.slice(2).map(p=>path.resolve(p));
assert.equal(execFileSync('git',['-C',root,'rev-parse','HEAD'],{encoding:'utf8'}).trim(),'79dd436920845ebc145577649de624f65298c209');
const digest=b=>createHash('sha256').update(b).digest('hex');
const bytes=fs.readFileSync(wasm);
assert.equal(digest(bytes),'8e7e494d0dca0b5479fda2346e7b15cd51fd2a13be89f08ecbe4003470ffe25b','published WASI gbagfx used by failed build');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'pb-species-pal-'));
try {
 const repo=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
 execFileSync(process.execPath,[path.join(repo,'tools/species-native/fixture.mjs'),root,'--self-test'],{env:{...process.env,PB_OUTPUT_DIR:tmp},stdio:'inherit'});
 const workerPath=path.join(repo,'dist/decomp-build/worker.js'),dir=path.dirname(workerPath);
 let source=fs.readFileSync(workerPath,'utf8');
 for(const f of ['make.js','generated-shell.js','expansion-generators.js','learnset-generators.js','checkpoint-cache.js'])source=source.replace("'./"+f+"'",JSON.stringify(pathToFileURL(path.join(dir,f)).href));
 globalThis.onmessage=null;
 const host=await import('data:text/javascript;base64,'+Buffer.from(source+'\nexport {runLine,writeFile,readFile,chosen,toolMods};').toString('base64'));
 host.chosen.gbagfx='hns';
 host.toolMods.set('hns/gbagfx',await WebAssembly.compile(bytes));
 let count=0;
 for(const species of ['pb_fixture_pbseed','pb_fixture_pbloom'])for(const role of ['normal','shiny','overworld_normal','overworld_shiny']){
   const input='graphics/pokemon/'+species+'/'+role+'.pal',output=input+'.gbapal';
   const file=fs.readFileSync(path.join(tmp,input)),text=file.toString('ascii');
   assert.equal(text.split('\r\n').length,20);
   assert.equal(text.replaceAll('\r\n','').includes('\n'),false);
   const expected=Buffer.alloc(32);
   text.trim().split('\r\n').slice(3).forEach((line,i)=>{const [r,g,b]=line.split(' ').map(Number);expected.writeUInt16LE((r>>3)|((g>>3)<<5)|((b>>3)<<10),i*2);});
   const native=spawnSync(path.join(root,'tools/gbagfx/gbagfx'),[input,output],{cwd:tmp});
   assert.equal(native.status,0,native.stderr.toString());
   assert.deepEqual(fs.readFileSync(path.join(tmp,output)),expected);
   host.writeFile(input,new Uint8Array(file));
   const result=await host.runLine('tools/gbagfx/gbagfx '+input+' '+output,'');
   assert.equal(result.code,0,result.log);
   assert.deepEqual(Buffer.from(host.readFile(output)),expected);
   count++;
 }
 const bad='lf-only.pal',good='graphics/pokemon/pb_fixture_pbseed/normal.pal';
 host.writeFile(bad,new TextEncoder().encode(fs.readFileSync(path.join(tmp,good),'utf8').replaceAll('\r\n','\n')));
 const failure=await host.runLine('tools/gbagfx/gbagfx '+bad+' fresh.gbapal','');
 assert.notEqual(failure.code,0);
 assert.match(failure.log,/LF line endings aren't supported/);
 assert.equal(host.readFile('fresh.gbapal'),null);
 console.log('PASS '+count+' generated battle/shiny/follower palettes, exact BGR555 native and published WASI gbagfx parity; LF-only negative reproduces full build failure.');
} finally {fs.rmSync(tmp,{recursive:true,force:true});}
