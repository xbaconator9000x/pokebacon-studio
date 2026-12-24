import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';import {fileURLToPath,pathToFileURL} from 'node:url';
const [src,helpers]=process.argv.slice(2).map(p=>path.resolve(p)),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'pb-ee-smol-'));
const run=(cmd,args,input)=>spawnSync(cmd,args,{cwd:tmp,input,maxBuffer:32*1024*1024});const must=r=>{assert.equal(r.status,0,r.stderr.toString());return r.stdout;};
try{
 const code=path.join(src,'tools/compresSmol');
 for(const [name,inputs] of [['compresSmol',['compresSmol.cpp','compressAlgo.cpp','tANS.cpp']],['compresSmolTilemap',['mainTiles.cpp','compressSmolTiles.cpp','tANS.cpp','compressAlgo.cpp']]])must(run('g++',['-std=c++17','-O2',...inputs.map(f=>path.join(code,f)),'-o',path.join(tmp,name)]));
 const workerPath=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../dist/decomp-build/worker.js'),dir=path.dirname(workerPath);let text=fs.readFileSync(workerPath,'utf8');
 for(const f of ['make.js','generated-shell.js','expansion-generators.js','learnset-generators.js','checkpoint-cache.js'])text=text.replace("'./"+f+"'",JSON.stringify(pathToFileURL(path.join(dir,f)).href));
 globalThis.onmessage=null;const host=await import('data:text/javascript;base64,'+Buffer.from(text+'\nexport {runLine,writeFile,readFile,chosen,toolMods,host,helperForPath,sourceToolDirectory,sources};').toString('base64'));
 for(const name of ['compresSmol','compresSmolTilemap']){host.chosen[name]='expansion-1.17.2';host.toolMods.set('expansion-1.17.2/'+name,await WebAssembly.compile(fs.readFileSync(path.join(helpers,name+'.wasm'))));}
 assert.equal(host.sourceToolDirectory('compresSmolTilemap'),'compresSmol');assert.equal(host.helperForPath('tools/compresSmol/compresSmolTilemap'),'compresSmolTilemap');assert.equal(host.helperForPath('tools/compresSmol/unknown'),null);
 assert.equal(host.host.exists('tools/compresSmol/compresSmolTilemap'),true);assert.equal(host.readFile('tools/compresSmol/compresSmolTilemap'),null);
 const put=(f,b)=>{fs.writeFileSync(path.join(tmp,f),b);host.writeFile(f,new Uint8Array(b));};
 const check=async(tool,args,out)=>{must(run(path.join(tmp,tool),args));const r=await host.runLine('tools/compresSmol/'+tool+' '+args.join(' '),'');assert.equal(r.code,0,r.log);const expected=fs.readFileSync(path.join(tmp,out));assert.ok(expected.length>0);assert.deepEqual(Buffer.from(host.readFile(out)),expected,out);return expected;};
 let comparisons=0;
 // Synthetic 4bpp sprite fixtures: repeated, striped, and mixed nibble patterns.
 for(const [i,data] of [Buffer.alloc(2048,0x22),Buffer.from(Array.from({length:2048},(_,n)=>(n%64<32?0x12:0x43))),Buffer.from(Array.from({length:2048},(_,n)=>((n*37+(n>>4)*11)^0x5a)&255))].entries()){
  const raw='sprite'+i+'.4bpp';put(raw,data);
  for(const mode of ['normal','fast']){const out=raw+'.'+mode+'.smol',opts=mode==='fast'?['false','false','false']:[];await check('compresSmol',['-w',raw,out,...opts],out);comparisons++;
   const decoded=out+'.decoded';const result=await check('compresSmol',['-d',out,decoded],decoded);assert.deepEqual(result,data);comparisons++;}
 }
 // 32x32 tilemap, varied indices, palette values and horizontal/vertical flip flags.
 const tilemap=Buffer.alloc(2048);for(let i=0;i<1024;i++)tilemap.writeUInt16LE(((i%32)*3)|((i%4)<<10)|((i%8)<<12),i*2);
 put('tilemap.bin',tilemap);await check('compresSmolTilemap',['tilemap.bin','tilemap.smolTM'],'tilemap.smolTM');comparisons++;
 // A missing input must never be accepted just because an old output exists.
 const preserved=Buffer.from([9,8,7,6]);put('source.smol',preserved);host.sources.add('source.smol');const protectedSource=await host.runLine('tools/compresSmol/compresSmol -w sprite0.4bpp source.smol','');assert.notEqual(protectedSource.code,0);assert.deepEqual(Buffer.from(host.readFile('source.smol')),preserved);
 const stale=Buffer.from([1,2,3,4]);put('stale.smol',stale);const failed=await host.runLine('tools/compresSmol/compresSmol -w missing.4bpp stale.smol','');assert.notEqual(failed.code,0);assert.match(failed.log,/missing or invalid input/);assert.equal(host.readFile('stale.smol'),null);put('stale.smol',stale);
 const failedTile=await host.runLine('tools/compresSmol/compresSmolTilemap missing.bin stale.smol','');assert.notEqual(failedTile.code,0);assert.equal(host.readFile('stale.smol'),null);put('stale.smol',stale);
 // Inject an exit-0/no-write module at the production wrapper boundary to test
 // the native compressor's actual failure convention without introducing bad art.
 const noOutput=new Uint8Array([0,97,115,109,1,0,0,0,1,4,1,96,0,0,3,2,1,0,5,3,1,0,1,7,19,2,6,109,101,109,111,114,121,2,0,6,95,115,116,97,114,116,0,0,10,4,1,2,0,11]);
 const noop=await WebAssembly.compile(noOutput);host.toolMods.set('expansion-1.17.2/compresSmol',noop);
 const noWrite=await host.runLine('tools/compresSmol/compresSmol -w sprite0.4bpp stale.smol','');assert.notEqual(noWrite.code,0);assert.match(noWrite.log,/no fresh output/);assert.equal(host.readFile('stale.smol'),null);
 console.log('PASS '+comparisons+' native/WASI virtual worker Smol/fastSmol compression and decoding plus tilemap output comparisons; exact alias, missing-input and stale-output refusal');
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
