import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {importSourceEntries,prepareSourceExport} from '../../dist/source-project.js';
import {applySpeciesPack} from '../../dist/species-pack.js';
import {stableQaProjectIds} from './stable-qa-project.mjs';
import {nativeEncounterFixture} from './native-encounter-fixture.mjs';
const root=process.argv[2], output=process.argv[3], file=process.argv[4];
const {chromium}=createRequire(path.resolve(process.env.MAP_STUDIO_QA_RUNTIME||'/opt/codex/runtimes/codex-primary-runtime/dependencies/node','package.json'))('playwright');
const entries=new Map(execFileSync('git',['-C',root,'ls-files','-z'],{maxBuffer:32*1024*1024}).toString().split('\0').filter(Boolean).map(p=>[p,new Uint8Array(execGet(root,p))]));
function execGet(root,p){return fs.readFileSync(path.join(process.env.PB_PRISTINE||root,p))}
const {files,settings}=await importSourceEntries(entries,'Reviewed Emerald Expansion');
const project={assets:[],maps:[],spriteStudio:{version:1,groups:[],palettes:[],drafts:{}},sourceEngine:settings};
const pack=JSON.parse(fs.readFileSync(file,'utf8'));applySpeciesPack(project,pack);stableQaProjectIds(project);
settings.nativeSpecies={keys:pack.species.map(s=>s.key),confirmedNewGame:true};
const source=prepareSourceExport(files,settings,project);
if(process.env.PB_WASM_NATIVE_ENCOUNTER_FIXTURE==='1')console.log('QA-only fixture: '+JSON.stringify(nativeEncounterFixture(source.files,fs.readFileSync(file))));
console.log('Prepared '+source.files.size+' source entries; '+source.report.nativeSpecies.species.length+' species');
const utf=new TextEncoder(),header=utf.encode(JSON.stringify([...source.files].map(([p,b])=>[p,b.length]))),n=Buffer.alloc(4);n.writeUInt32LE(header.length);
const payload=Buffer.concat([n,header,...source.files.values()]);
const dist=path.resolve('dist');
const checkpointProfile=process.env.PB_WASM_EXACT_CHECKPOINT_PROFILE,checkpointPort=Number(process.env.PB_WASM_EXACT_CHECKPOINT_PORT||0);
if(!!checkpointProfile!==!!checkpointPort||checkpointProfile&&(!Number.isInteger(checkpointPort)||checkpointPort<1024||checkpointPort>65535||!path.isAbsolute(checkpointProfile)||path.resolve(checkpointProfile).startsWith(path.resolve('.')+path.sep)||path.resolve(checkpointProfile)===path.resolve('.')))throw Error('Exact checkpoint requires a private absolute profile outside checkout and fixed localhost port');
const engineFiles=['worker.js','make.js','generated-shell.js','expansion-generators.js','learnset-generators.js','checkpoint-cache.js'];
const capturedEngine=new Map(checkpointProfile?engineFiles.map(p=>['/decomp-build/'+p,fs.readFileSync(path.join(dist,'decomp-build',p))]):[]);
const exactCheckpoint=checkpointProfile?{scope:'pb-native-species-qa',checkpointTargets:Number(process.env.PB_WASM_CHECKPOINT_TARGETS||0),engineSHA256:Object.fromEntries([...capturedEngine].map(([p,b])=>[path.basename(p),createHash('sha256').update(b).digest('hex')]))}:null;
const publicBase='https://xbaconator9000x.github.io/pokebacon-studio/decomp-build/';
// QA-only toolchain download cache: immutable captured byte set scoped to the
// exact public manifest pair. Never cache a failed HTTP response or a partial body.
// Compiled game objects are deliberately not loaded from a previous failed run.
const toolCacheDir=process.env.PB_WASM_QA_TOOL_CACHE,sha=b=>createHash('sha256').update(b).digest('hex');
const offlineManifestDir=process.env.PB_WASM_QA_OFFLINE_MANIFEST_DIR;
if(offlineManifestDir&&(!toolCacheDir||!path.isAbsolute(offlineManifestDir)))throw Error('Offline QA requires exact local manifests and tool cache');
const pause=ms=>new Promise(r=>setTimeout(r,ms));
function mimeFor(name){return name.endsWith('.mjs')||name.endsWith('.js')?'text/javascript':name.endsWith('.wasm')?'application/wasm':name.endsWith('.json')?'application/json':'application/octet-stream';}
async function fetchUpstream(rel){
 if(offlineManifestDir)throw Error('Offline QA refuses all public-network fetches: '+rel);
 let error;for(let i=0;i<4;i++){try{const r=await fetch(publicBase+rel,{signal:AbortSignal.timeout(90000)});if(r.ok)return{status:200,bytes:Buffer.from(await r.arrayBuffer()),type:r.headers.get('content-type')||mimeFor(rel)};
 if(![429,500,502,503,504].includes(r.status))return{status:r.status,bytes:Buffer.alloc(0),type:'text/plain'};error=Error('HTTP '+r.status+' '+rel);
 }catch(e){error=e;}if(i<3)await pause(500*(i+1));}throw error;
}
let publicManifestPromise;
async function publicManifests(){return publicManifestPromise??=Promise.all(['toolchain/files.json','toolchain/tools.json'].map(rel=>offlineManifestDir?{status:200,bytes:fs.readFileSync(path.join(offlineManifestDir,path.basename(rel))),type:'application/json'}:fetchUpstream(rel))).then(([files,tools])=>{if(files.status!==200||tools.status!==200)throw Error('Published toolchain manifest missing');const key=sha(Buffer.concat([files.bytes,tools.bytes]));if(offlineManifestDir&&key!=='bc0820a640c6e296c35eca4b97736f379d0c611b7c90a64a4b3bdd05d3fbd466')throw Error('Offline exact manifest digest mismatch');return{files,tools,key};});}
async function publicTool(rel){
 if(!toolCacheDir||!rel.startsWith('toolchain/'))return fetchUpstream(rel);
 const manifests=await publicManifests();if(rel==='toolchain/files.json')return manifests.files;if(rel==='toolchain/tools.json')return manifests.tools;
 const dir=path.resolve(toolCacheDir,manifests.key),p=path.resolve(dir,rel.slice('toolchain/'.length));if(!p.startsWith(dir+path.sep))throw Error('Unsafe toolchain cache path');
 try{const bytes=fs.readFileSync(p),digest=fs.readFileSync(p+'.sha256','utf8').trim();if(sha(bytes)===digest)return{status:200,bytes,type:mimeFor(rel)};}catch{}
 const r=await fetchUpstream(rel);if(r.status===200){fs.mkdirSync(path.dirname(p),{recursive:true});const t=p+'.tmp-'+process.pid;fs.writeFileSync(t,r.bytes);fs.renameSync(t,p);fs.writeFileSync(p+'.sha256',sha(r.bytes)+'\n');}return r;
}

const helperDir=process.env.PB_WASM_HELPERS_DIR;
const helperManifest=helperDir?JSON.parse(fs.readFileSync(path.join(helperDir,'exact-tools.json'),'utf8')):null;
if(helperManifest&&helperManifest.sourceCommit!=='79dd436920845ebc145577649de624f65298c209')throw Error('Wrong local WASM helper profile');
if(helperManifest)for(const tool of Object.keys(helperManifest.tools)){if(!['preproc','scaninc','mapjson','trainerproc','compresSmol','compresSmolTilemap','mid2agb'].includes(tool))throw Error('Unexpected local WASM helper '+tool);const actual=createHash('sha256').update(fs.readFileSync(path.join(helperDir,tool+'.wasm'))).digest('hex');if(actual!==helperManifest.wasmSHA256?.[tool])throw Error('Local WASM helper hash is missing or differs: '+tool+'. Rebuild the reviewed helper overlay.');}
if(exactCheckpoint&&!helperManifest)throw Error('Exact checkpoint QA requires reviewed helper overlay');
const html=`<!doctype html><script type="module">
window.go=async()=>{const a=new Uint8Array(await(await fetch('/payload')).arrayBuffer()),n=new DataView(a.buffer).getUint32(0,true),header=JSON.parse(new TextDecoder().decode(a.subarray(4,4+n)));let offset=4+n;const files=header.map(([p,size])=>{const b=a.slice(offset,offset+size);offset+=size;return [p,b]});
const w=new Worker('/decomp-build/worker.js',{type:'module'}); w.onmessage=async e=>{const m=e.data;if(m.type==='done'){const rom=m.rom;delete m.rom;window.done={...m,returnedROM:!!rom};if(rom){await fetch('/rom',{method:'PUT',body:rom.bytes});window.saved=rom.bytes.length;}}else console.log(JSON.stringify(m));};w.onerror=e=>console.log('WORKER_ERROR '+e.message);w.postMessage({files,projectKey:'pb-native-species-qa',toolchain:['/remote/toolchain/'],starters:['/remote/starters/'],allowFull:true,noStarter:${!!helperManifest},exactCheckpoint:${JSON.stringify(exactCheckpoint)}});};</script>`;
const server=http.createServer(async(req,res)=>{
 try{const p=new URL(req.url,'http://localhost').pathname;
 if(p==='/'){res.setHeader('Content-Type','text/html');return res.end(html);}
 if(p==='/payload')return res.end(payload);
 if(p==='/rom'&&req.method==='PUT'){const stream=fs.createWriteStream(output);req.pipe(stream);await new Promise((r,j)=>stream.on('finish',r).on('error',j));return res.end('saved');}
 if(helperManifest&&p==='/remote/toolchain/tools.json'){const r=await publicTool('toolchain/tools.json');if(r.status!==200)return res.writeHead(r.status).end();const manifest=JSON.parse(r.bytes.toString('utf8'));for(const [tool,sets] of Object.entries(helperManifest.tools))manifest.tools[tool]={...manifest.tools[tool],...sets};res.setHeader('Content-Type','application/json');return res.end(JSON.stringify(manifest));}
 if(helperManifest&&/^\/remote\/toolchain\/tools\/expansion-1\.17\.2\/(preproc|scaninc|mapjson|trainerproc|compresSmol|compresSmolTilemap|mid2agb)\.wasm$/.test(p)){res.setHeader('Content-Type','application/wasm');return fs.createReadStream(path.join(helperDir,path.basename(p))).pipe(res);}
 if(p.startsWith('/remote/')){const upstream=await publicTool(p.slice(8));if(upstream.status!==200)console.log('upstream '+p+' '+upstream.status);res.writeHead(upstream.status,{'Content-Type':upstream.type});return res.end(upstream.bytes);}
 if(capturedEngine.has(p)){res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type','text/javascript');return res.end(capturedEngine.get(p));}
 const q=path.resolve(dist,p.slice(1));if(!q.startsWith(dist+path.sep)||!fs.existsSync(q))return res.writeHead(404).end();
 res.setHeader('Content-Type',q.endsWith('.js')?'text/javascript':'application/octet-stream');fs.createReadStream(q).pipe(res);
 }catch(e){console.log('HTTP error '+e.message);res.writeHead(502).end();}
});
await new Promise(r=>server.listen(checkpointPort||0,'127.0.0.1',r));
const launchOptions={executablePath:process.env.MAP_STUDIO_CHROMIUM||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-background-networking','--disable-sync','--disable-component-update','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--single-process','--no-zygote']};
const browser=checkpointProfile?await chromium.launchPersistentContext(checkpointProfile,{...launchOptions,viewport:{width:412,height:915}}):await chromium.launch(launchOptions);
try{const page=checkpointProfile?await browser.newPage():await browser.newPage({viewport:{width:412,height:915}});if(offlineManifestDir){await page.context().route('**/*',r=>{const u=new URL(r.request().url());return u.origin==='http://127.0.0.1:'+server.address().port?r.continue():r.abort('blockedbyclient')});console.log('OFFLINE_QA only loopback browser requests, no public tool fetches');}page.on('console',m=>console.log(m.text()));page.on('pageerror',m=>console.log('PAGE_ERROR '+m.message));await page.goto('http://127.0.0.1:'+server.address().port);await page.evaluate(()=>go());
const started=Date.now();let finished=false;while(Date.now()-started<40*60*1000){let status=await page.evaluate(()=>({done:window.done,saved:window.saved}));if(status.done){if(!status.done.ok||status.saved){console.log(JSON.stringify(status));if(process.env.PB_EXPECT_PREPROC_FAILURE){if(status.done.ok||status.done.returnedROM||!/preproc .* -g build\/assets|preproc SRC_FILE CHARMAP_FILE/.test(status.done.error||''))throw Error('Expected the reviewed preprocessor incompatibility without a stale ROM');console.log('PASS expected preprocessor blocker, no stale ROM returned');}else if(!status.done.ok&&helperManifest&&process.env.PB_EXPECT_OVERLAY_ERROR){if(status.done.returnedROM||!String(status.done.error||'').includes(process.env.PB_EXPECT_OVERLAY_ERROR)||status.done.tools?.preproc!=='expansion-1.17.2'||status.done.tools?.scaninc!=='expansion-1.17.2'||(helperManifest.tools.mapjson&&status.done.tools?.mapjson!=='expansion-1.17.2')||(helperManifest.tools.trainerproc&&status.done.tools?.trainerproc!=='expansion-1.17.2')||(helperManifest.tools.compresSmol&&status.done.tools?.compresSmol!=='expansion-1.17.2')||(helperManifest.tools.compresSmolTilemap&&status.done.tools?.compresSmolTilemap!=='expansion-1.17.2'))throw Error('Unexpected helper overlay result');console.log('PASS exact helper overlay reached expected next compiler failure without returning a ROM; keep native build guard');}else if(!status.done.ok)throw Error(status.done.error||'Build failed');finished=true;break;}}await new Promise(r=>setTimeout(r,3000));}if(!finished)throw Error('Browser build QA timed out');
}finally{await browser.close();await new Promise(r=>server.close(r));}
