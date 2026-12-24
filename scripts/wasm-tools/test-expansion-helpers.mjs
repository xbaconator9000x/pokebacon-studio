import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';import {WASI} from 'node:wasi';import {fileURLToPath,pathToFileURL} from 'node:url';
const script=fileURLToPath(import.meta.url);
if(process.argv[2]==='--wasi'){
 const wasm=process.argv[3],cwd=process.cwd(),args=[path.basename(wasm,'.wasm'),...process.argv.slice(4)];
 const wasi=new WASI({version:'preview1',args,preopens:{'/':cwd,'.':cwd},returnOnExit:true});
 const instance=await WebAssembly.instantiate(await WebAssembly.compile(fs.readFileSync(wasm)),wasi.getImportObject());
 process.exitCode=wasi.start(instance);
}else{
 const [src,helpers]=process.argv.slice(2).map(p=>path.resolve(p)),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'pb-ee-helper-test-'));
 const run=(command,args,input)=>spawnSync(command,args,{cwd:tmp,input,maxBuffer:16*1024*1024});
 const must=r=>{assert.equal(r.status,0,r.stderr.toString());return r.stdout;};
 try{
  for(const tool of ['preproc','scaninc']){
   const dir=path.join(src,'tools',tool),inputs=fs.readdirSync(dir).filter(n=>n.endsWith('.cpp')).map(n=>path.join(dir,n));
   must(run('g++',['-std=c++17','-O2',...inputs,'-o',path.join(tmp,tool)]));
  }
  const put=(name,contents)=>{const dst=path.join(tmp,name);fs.mkdirSync(path.dirname(dst),{recursive:true});fs.writeFileSync(dst,contents);};
  put('charmap.txt',fs.readFileSync(path.join(src,'charmap.txt')));
  const c='#include "demo.h"\nconst unsigned char picture[] = INCGFX_U8("graphics/pixel.png", ".4bpp");\nconst unsigned char text[] = _("Hello!");\n';
  put('fixture.c',c);put('include/demo.h','#define DEMO 1\n');
  put('graphics/pixel.png',Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aL90AAAAASUVORK5CYII=','base64'));
  put('build/assets/graphics/pixel.png.4bpp',Buffer.from([0x12,0xab,0x00,0xff]));
  const wasm=(tool,args,input)=>run(process.execPath,[script,'--wasi',path.join(helpers,tool+'.wasm'),...args],input);
  const native=(tool,args,input)=>run(path.join(tmp,tool),args,input);
  const pp=['-i','-g','build/assets','fixture.c','charmap.txt'];
  const nativeP=must(native('preproc',pp,c)),wasmP=must(wasm('preproc',pp,c));
  assert.deepEqual(wasmP,nativeP);assert.match(wasmP.toString(),/18u,171u,0u,255u,/);
  assert.doesNotMatch(wasmP.toString(),/INCGFX_U8/);
  const args=['-M','dependencies.d','-g','build/assets','-I','include','fixture.c'];
  must(native('scaninc',args));const d=fs.readFileSync(path.join(tmp,'dependencies.d'));fs.unlinkSync(path.join(tmp,'dependencies.d'));
  must(wasm('scaninc',args));const d2=fs.readFileSync(path.join(tmp,'dependencies.d'));
  assert.deepEqual(d2,d);assert.match(d.toString(),/build\/assets\/graphics\/pixel\.png\.4bpp/);assert.match(d.toString(),/include\/demo\.h/);
  // Exercise the real browser worker's virtual WASI host (no native filesystem).
  const workerPath=path.resolve(path.dirname(script),'../../dist/decomp-build/worker.js');
  const makeURL=pathToFileURL(path.join(path.dirname(workerPath),'make.js')).href;
  const source=fs.readFileSync(workerPath,'utf8').replace("'./make.js'",JSON.stringify(makeURL)).replace("'./generated-shell.js'",JSON.stringify(pathToFileURL(path.join(path.dirname(workerPath),'generated-shell.js')).href)).replace("'./expansion-generators.js'",JSON.stringify(pathToFileURL(path.join(path.dirname(workerPath),'expansion-generators.js')).href)).replace("'./learnset-generators.js'",JSON.stringify(pathToFileURL(path.join(path.dirname(workerPath),'learnset-generators.js')).href)).replace("'./checkpoint-cache.js'",JSON.stringify(pathToFileURL(path.join(path.dirname(workerPath),'checkpoint-cache.js')).href))+'\nexport {runWasi,writeFile,readFile};';
  globalThis.onmessage=null;
  const host=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
  for(const file of ['charmap.txt','fixture.c','include/demo.h','graphics/pixel.png','build/assets/graphics/pixel.png.4bpp'])host.writeFile(file,new Uint8Array(fs.readFileSync(path.join(tmp,file))));
  const hostPre=host.runWasi(await WebAssembly.compile(fs.readFileSync(path.join(helpers,'preproc.wasm'))),['preproc',...pp],'',new TextEncoder().encode(c));
  assert.equal(hostPre.code,0,hostPre.stderr);assert.deepEqual(Buffer.from(hostPre.stdout),nativeP);
  const hostScan=host.runWasi(await WebAssembly.compile(fs.readFileSync(path.join(helpers,'scaninc.wasm'))),['scaninc',...args],'',null);
  assert.equal(hostScan.code,0,hostScan.stderr);assert.deepEqual(Buffer.from(host.readFile('dependencies.d')),d);
  console.log('PASS real browser worker virtual WASI host preproc and scaninc parity');
  fs.unlinkSync(path.join(tmp,'build/assets/graphics/pixel.png.4bpp'));
  const nerr=native('preproc',pp,c),werr=wasm('preproc',pp,c);assert.notEqual(nerr.status,0);assert.notEqual(werr.status,0);
  assert.match(werr.stderr.toString(),/Failed to open .*build\/assets\/graphics\/pixel\.png\.4bpp/);
  console.log('PASS exact preproc native/WASI generated asset and charmap bytes; scaninc dependency rules byte-identical; missing generated asset rejected');
 }finally{fs.rmSync(tmp,{recursive:true,force:true});}
}
