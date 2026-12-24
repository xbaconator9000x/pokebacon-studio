import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';import {fileURLToPath,pathToFileURL} from 'node:url';
const [src,helpers]=process.argv.slice(2).map(p=>path.resolve(p)),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'pb-ee-trainer-'));
const run=(cmd,args,cwd,input)=>spawnSync(cmd,args,{cwd,input,maxBuffer:32*1024*1024}),must=r=>{assert.equal(r.status,0,r.stderr.toString());return r.stdout;};
try{
 const native=path.join(tmp,'trainerproc');must(run('gcc',['-std=gnu17','-O2',path.join(src,'tools/trainerproc/main.c'),'-o',native],tmp));
 const workerPath=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../dist/decomp-build/worker.js'),dir=path.dirname(workerPath);
 let workerSource=fs.readFileSync(workerPath,'utf8');for(const file of ['make.js','generated-shell.js','expansion-generators.js','learnset-generators.js','checkpoint-cache.js'])workerSource=workerSource.replace("'./"+file+"'",JSON.stringify(pathToFileURL(path.join(dir,file)).href));
 globalThis.onmessage=null;const host=await import('data:text/javascript;base64,'+Buffer.from(workerSource+'\nexport {runWasi,writeFile,readFile};').toString('base64'));
 const wasm=await WebAssembly.compile(fs.readFileSync(path.join(helpers,'trainerproc.wasm')));
 const parties=['src/data/trainers.party','src/data/trainers_frlg.party','src/data/battle_partners.party','test/battle/trainer_control.party','test/battle/partner_control.party','src/data/debug_trainers.party'];
 for(const party of parties){
  const input=fs.readFileSync(path.join(src,party));
  const pre=must(run('gcc',['-E','-traditional-cpp','-iquote','include','-DMODERN=1','-DTESTING=0','-DEMERALD','-std=gnu17','-'],src,input));
  const output='out.h',args=['-o',output,'-i',party,'-'];
  must(run(native,args,tmp,pre));
  const r=host.runWasi(wasm,['trainerproc',...args],'',new Uint8Array(pre));assert.equal(r.code,0,r.stderr);
  assert.deepEqual(Buffer.from(host.readFile(output)),fs.readFileSync(path.join(tmp,output)),party);
 }
 console.log('PASS exact trainerproc native/WASI virtual host: six generated table outputs byte-identical');
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
