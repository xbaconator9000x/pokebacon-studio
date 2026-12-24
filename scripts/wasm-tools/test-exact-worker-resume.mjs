// Real production worker message entry with a deterministic Node IDB shim and
// synthetic source/tool files. This verifies logic, not browser persistence or a ROM.
import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import {pathToFileURL} from 'node:url';import {createHash} from 'node:crypto';
const dir=path.resolve('dist/decomp-build'),enc=new TextEncoder(),engineNames=['worker.js','make.js','generated-shell.js','expansion-generators.js','learnset-generators.js','checkpoint-cache.js'],engineSHA256=Object.fromEntries(engineNames.map(p=>[p,createHash('sha256').update(fs.readFileSync(path.join(dir,p))).digest('hex')]));
// IDB transaction/event shim: private test copy, asynchronous completion and
// structured cloning; never claimed to be a Chromium storage implementation.
const records=new Map();globalThis.indexedDB={open(){const req={};queueMicrotask(()=>{req.result={objectStoreNames:{contains:()=>true},close(){},transaction(){const tx={objectStore(){return{put(row,k){const clone=structuredClone(row);queueMicrotask(()=>{records.set(k,clone);tx.oncomplete?.();});},get(k){const q={};queueMicrotask(()=>{q.result=structuredClone(records.get(k));q.onsuccess?.();queueMicrotask(()=>tx.oncomplete?.());});return q;}};}};return tx;}};req.onsuccess?.();});return req;}};
const noop=new Uint8Array([0,97,115,109,1,0,0,0,1,4,1,96,0,0,3,2,1,0,5,3,1,0,1,7,19,2,6,109,101,109,111,114,121,2,0,6,95,115,116,97,114,116,0,0,10,4,1,2,0,11]),toolFiles={'files.json':enc.encode('{"files":[]}'),'tools.json':enc.encode('{"tools":{"scaninc":{"base":"x"}},"family":{}}')};let changedTool=false;
globalThis.self={location:{href:'https://fixture.invalid/worker.js'}};globalThis.fetch=async value=>{const u=new URL(value),p=u.pathname.slice(1);let b;if(p.startsWith('toolchain/')){const key=p.slice(10);b=toolFiles[key]||(/\.wasm$/.test(key)?(changedTool&&key==='tools/base/scaninc.wasm'?new Uint8Array([...noop,0,1,0]):noop):enc.encode('export default function(){}'));}else if(engineNames.includes(p))b=fs.readFileSync(path.join(dir,p));else return new Response('',{status:404});return new Response(b);};
const source=fs.readFileSync(path.join(dir,'worker.js'),'utf8').replace(/from '\.\/([^']+)'/g,(_,f)=>'from '+JSON.stringify(pathToFileURL(path.join(dir,f)).href));let serial=0;
async function run(makefile,scope='fixture',options={}){globalThis.onmessage=null;let done;globalThis.postMessage=m=>{if(m.type==='done')done=m;};const w=await import('data:text/javascript;base64,'+Buffer.from(source+'\n// fresh '+serial+++'\nexport {checkpointTaint,writeFile,host};').toString('base64'));await globalThis.onmessage({data:{projectKey:scope,files:[['Makefile',enc.encode(makefile)]],noStarter:true,toolchain:['https://fixture.invalid/toolchain/'],exactCheckpoint:{scope,engineSHA256},...options}});assert.ok(done);return done;}
const fail='all: good bad\ngood:\n\techo good > good\nbad:\n\techo partial > partial.gba\n\tcat absent\n';const first=await run(fail);assert.equal(first.ok,false,first.error);assert.equal(first.rom,null);assert.equal(first.checkpoint.restored,0);assert.equal(first.save.savedFiles,1);assert.ok(records.has('fixture'));assert.deepEqual(records.get('fixture').entries.map(x=>x[0]),['good']);
const second=await run(fail);assert.equal(second.ok,false);assert.equal(second.rom,null);assert.equal(second.checkpoint.key,first.checkpoint.key);assert.equal(second.checkpoint.restored,1);assert.equal(second.recipes,first.recipes-1);
const changed=await run(fail.replace('echo good','echo other'));assert.equal(changed.checkpoint.restored,0);assert.notEqual(changed.checkpoint.key,first.checkpoint.key);
const drift=await run(fail,'fixture',{exactCheckpoint:{scope:'fixture',engineSHA256:{...engineSHA256,'worker.js':'0'.repeat(64)}}});assert.equal(drift.ok,false);assert.match(drift.error,/Engine module drift/);assert.equal(drift.rom,undefined);
changedTool=true;const toolChange=await run(fail);assert.equal(toolChange.checkpoint.restored,0);assert.notEqual(toolChange.checkpoint.key,first.checkpoint.key);changedTool=false;
const ignored=await run('all:\n\t-cat absent\n\techo ok > all\n','ignored');assert.equal(ignored.ok,false);assert.match(ignored.error,/without a fresh ROM/);assert.match(ignored.save.refused,/ignored recipe failure/);assert.equal(records.has('ignored'),false);
const optional=await run('-include optional.d\nall:\n\techo ok > all\noptional.d:\n\techo partial > optional.d\n\tcat absent\n','optional');assert.equal(optional.ok,false);assert.match(optional.error,/without a fresh ROM/);assert.match(optional.save.refused,/optional include failure/);assert.equal(records.has('optional'),false);
const unhandled=await run('X := $(shell unknown_fixture_command)\nall:\n\techo yes > all\n','unhandled');assert.equal(unhandled.ok,false);assert.match(unhandled.save.refused,/unhandled shell expression/);assert.equal(records.has('unhandled'),false);
const success=await run('all: good\n\techo synthetic > game.gba\ngood:\n\techo good > good\n','success');assert.equal(success.ok,true);assert.ok(success.rom);assert.equal(new TextDecoder().decode(success.rom.bytes),'synthetic\n');assert.ok(!records.get('success').entries.some(([p])=>p.endsWith('.gba')));
const corruptRec=records.get('success');corruptRec.entries[0][1][0]^=1;const corrupt=await run('all: good\n\techo synthetic > game.gba\ngood:\n\techo good > good\n','success');assert.equal(corrupt.checkpoint.restored,0);assert.equal(corrupt.ok,true);
console.log('PASS actual production worker message flow with synthetic fixture and IDB shim: failed target resume skips valid recipe, source/tool drift refuses, engine drift refuses, ignored/optional failures refuse checkpoint, no ROM on failure or in stored cache, corrupted object refuses reuse.');

if(process.env.PB_PINNED_SOURCE){
 const mf='all:\n\techo fresh > game.gba\n', base=[['Makefile',enc.encode(mf)]];
 const assets=['data/mb_berry_fix.gba','data/mb_colosseum.gba','data/mb_ereader.gba'].map(p=>[p,new Uint8Array(fs.readFileSync(path.join(process.env.PB_PINNED_SOURCE,p)))]);
 const allowed=await run(mf,'reviewed-multiboot',{files:[...base,...assets]});
 assert.equal(allowed.ok,true,allowed.error);assert.ok(allowed.rom);assert.ok(records.get('reviewed-multiboot').entries.every(([p])=>!p.endsWith('.gba')));
 const drift=assets[0][1].slice();drift[0]^=1;
 for(const file of [['data/mb_berry_fix.gba',drift],['game.gba',assets[0][1]],['data/other.gba',assets[0][1]]]){
  const result=await run(mf,'unreviewed-multiboot',{files:[...base,file]});
  assert.equal(result.ok,false);assert.match(result.error,/refuses unreviewed ROM input/);assert.ok(!result.rom);assert.equal(records.has('unreviewed-multiboot'),false);
 }
 console.log('PASS exact pinned three native multiboot input dependencies; changed bytes, arbitrary root and nested ROM refused. No input or ROM cached.');
}
