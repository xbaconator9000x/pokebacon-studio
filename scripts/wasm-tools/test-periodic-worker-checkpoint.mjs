// Native browser interruption regression for private exact checkpoint targets. Synthetic input only.
import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import http from 'node:http';import {createHash} from 'node:crypto';import {createRequire} from 'node:module';
const require=createRequire(process.env.MAP_STUDIO_QA_RUNTIME?path.resolve(process.env.MAP_STUDIO_QA_RUNTIME,'package.json'):'/opt/codex/runtimes/codex-primary-runtime/dependencies/node/package.json'),{chromium}=require('playwright'),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'pb-exact-browser-')),dir=path.resolve('dist/decomp-build');
const names=['worker.js','make.js','generated-shell.js','expansion-generators.js','learnset-generators.js','checkpoint-cache.js'],engine=new Map(names.map(p=>[p,fs.readFileSync(path.join(dir,p))])),engineSHA256=Object.fromEntries([...engine].map(([p,b])=>[p,createHash('sha256').update(b).digest('hex')]));
const noop=Buffer.from([0,97,115,109,1,0,0,0,1,4,1,96,0,0,3,2,1,0,5,3,1,0,1,7,19,2,6,109,101,109,111,114,121,2,0,6,95,115,116,97,114,116,0,0,10,4,1,2,0,11]);let changedTool=false,changedGlue=false;
const glue=()=>`export default async function(o){await new Promise(resolve=>o.instantiateWasm({},i=>{if(!(i instanceof WebAssembly.Instance))throw Error('not actual instance');resolve();}));const files=new Map();let cwd='/proj';const full=p=>p.startsWith('/')?p:cwd+'/'+p;return {FS:{mkdir(){},chdir(p){cwd=p;},writeFile(p,b){files.set(full(p),b);},readFile(p){if(!files.has(full(p)))throw Error('missing output '+p);return files.get(full(p));}},callMain(a){const out=a[a.indexOf('-o')+1];files.set(full(out),new TextEncoder().encode('${changedGlue?'glue-v2':'glue-v1'}'));}}}`;
const requests=new Map(),server=http.createServer((req,res)=>{const p=new URL(req.url,'http://localhost').pathname;requests.set(p,(requests.get(p)||0)+1);res.setHeader('Cache-Control','no-store');if(p==='/'){res.setHeader('Content-Type','text/html');return res.end('<!doctype html><title>Private exact worker fixture</title>');}if(p.startsWith('/engine/')){const b=engine.get(p.slice(8));if(!b)return res.writeHead(404).end();res.setHeader('Content-Type','text/javascript');return res.end(b);}if(p==='/toolchain/files.json'){res.setHeader('Content-Type','application/json');return res.end('{"files":[]}');}if(p==='/toolchain/tools.json'){res.setHeader('Content-Type','application/json');return res.end('{"tools":{"scaninc":{"base":"x"}},"family":{}}');}if(p.startsWith('/toolchain/')&&p.endsWith('.wasm')){res.setHeader('Content-Type','application/wasm');return res.end(changedTool&&p.endsWith('/scaninc.wasm')?Buffer.concat([noop,Buffer.from([0,1,0])]):noop);}if(p.startsWith('/toolchain/')&&p.endsWith('.mjs')){res.setHeader('Content-Type','text/javascript');return res.end(glue());}res.writeHead(404).end();});await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port,launch=()=>chromium.launchPersistentContext(tmp,{headless:true,executablePath:process.env.MAP_STUDIO_CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--single-process','--no-zygote','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});let ctx,page;
async function open(){ctx=await launch();page=ctx.pages()[0];await page.goto(url);}
async function run(makefile,scope='fixture',overrides={}){return page.evaluate(async ({makefile,scope,engineSHA256,overrides})=>{const w=new Worker('/engine/worker.js',{type:'module'}),enc=new TextEncoder();try{return await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('worker fixture timed out')),30000);w.onerror=e=>{clearTimeout(timer);reject(Error(e.message));};w.onmessage=e=>{const m=e.data;if(m.type==='done'){clearTimeout(timer);const rom=m.rom;delete m.rom;resolve({...m,rom:rom?new TextDecoder().decode(rom.bytes):null});}};w.postMessage({files:[['Makefile',enc.encode(makefile)],['input.s',enc.encode('.text')]],noStarter:true,projectKey:scope,toolchain:[location.origin+'/toolchain/'],exactCheckpoint:{scope,engineSHA256},...overrides});});}finally{w.terminate();}},{makefile,scope,engineSHA256,overrides});}
async function stored(scope){return page.evaluate(async scope=>{const db=await new Promise(r=>{const q=indexedDB.open('pb-reviewed-checkpoints-v1',1);q.onsuccess=()=>r(q.result);});try{return await new Promise(r=>{const q=db.transaction('latest','readonly').objectStore('latest').get(scope);q.onsuccess=()=>r(q.result?{entries:q.result.entries.map(([p,b])=>[p,new TextDecoder().decode(b)]),header:q.result.header}:null);});}finally{db.close();}},scope);}

async function interruptAfterReceipt(makefile,scope){
 return page.evaluate(async ({makefile,scope,engineSHA256})=>{
  const w=new Worker('/engine/worker.js',{type:'module'}),enc=new TextEncoder();
  try{return await new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(Error('No periodic receipt')),30000);
   w.onerror=e=>{clearTimeout(timer);reject(Error(e.message));};
   w.onmessage=e=>{
    const m=e.data;
    if(m.type==='checkpoint-progress'){clearTimeout(timer);w.terminate();resolve(m);}
    else if(m.type==='done'){clearTimeout(timer);reject(Error('Finished without periodic checkpoint: '+JSON.stringify(m)));}
   };
   w.postMessage({files:[['Makefile',enc.encode(makefile)],['input.s',enc.encode('.text')]],noStarter:true,projectKey:scope,toolchain:[location.origin+'/toolchain/'],exactCheckpoint:{scope,engineSHA256,checkpointTargets:1}});
  });}finally{w.terminate();}
 },{makefile,scope,engineSHA256});
}
const makefile='all: good later\ngood: input.s\n\tAS -o good input.s\nlater:\n\techo partial > partial.gba\n\tcat absent\n';
try{
 console.log('Opening worker browser');await open();console.log('Worker browser opened');
 const receipt=await interruptAfterReceipt(makefile,'interrupted');
 console.log('Sealed receipt',receipt);assert.equal(receipt.targets,1);assert.equal(receipt.savedFiles,1);assert.match(receipt.seal,/^[a-f0-9]{64}$/);
 assert.deepEqual((await stored('interrupted')).entries,[['good','glue-v1']]);
 await ctx.close();console.log('Closed first browser');await open();console.log('Cold reopened browser');
 const after=await run(makefile,'interrupted');
 assert.equal(after.ok,false);assert.equal(after.rom,null);assert.equal(after.checkpoint.restored,1);
 assert.deepEqual((await stored('interrupted')).entries,[['good','glue-v1']]);
 const ignored=await run('all:\n\t-cat missing\n\techo ok > all\n','tainted',{exactCheckpoint:{scope:'tainted',engineSHA256,checkpointTargets:1}});
 assert.equal(ignored.rom,null);assert.match(ignored.save.refused,/ignored recipe failure/);assert.equal(await stored('tainted'),null);
 const invalid=await run(makefile,'invalid',{exactCheckpoint:{scope:'invalid',engineSHA256,checkpointTargets:-1}});
 assert.equal(invalid.ok,false);assert.match(invalid.error,/Invalid private checkpoint target interval/);assert.equal(await stored('invalid'),null);
 console.log('PASS actual Chromium periodic exact checkpoint: terminated active production Worker on first sealed target receipt, closed browser, cold recovered exact generated file, no partial or returned ROM; taint and invalid interval refused.');
}finally{await ctx?.close();await new Promise(r=>server.close(r));fs.rmSync(tmp,{recursive:true,force:true});}
