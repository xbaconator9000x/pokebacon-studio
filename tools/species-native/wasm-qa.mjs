import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {importSourceEntries,prepareSourceExport} from '../../dist/source-project.js';
import {applySpeciesPack} from '../../dist/species-pack.js';
const root=process.argv[2], output=process.argv[3], file=process.argv[4];
const {chromium}=createRequire(path.resolve(process.env.MAP_STUDIO_QA_RUNTIME||'/opt/codex/runtimes/codex-primary-runtime/dependencies/node','package.json'))('playwright');
const entries=new Map(execFileSync('git',['-C',root,'ls-files','-z'],{maxBuffer:32*1024*1024}).toString().split('\0').filter(Boolean).map(p=>[p,new Uint8Array(execGet(root,p))]));
function execGet(root,p){return fs.readFileSync(path.join(process.env.PB_PRISTINE||root,p))}
const {files,settings}=await importSourceEntries(entries,'Reviewed Emerald Expansion');
const project={assets:[],maps:[],spriteStudio:{version:1,groups:[],palettes:[],drafts:{}},sourceEngine:settings};
const pack=JSON.parse(fs.readFileSync(file,'utf8'));applySpeciesPack(project,pack);
settings.nativeSpecies={keys:pack.species.map(s=>s.key),confirmedNewGame:true};
const source=prepareSourceExport(files,settings,project);
console.log('Prepared '+source.files.size+' source entries; '+source.report.nativeSpecies.species.length+' species');
const utf=new TextEncoder(),header=utf.encode(JSON.stringify([...source.files].map(([p,b])=>[p,b.length]))),n=Buffer.alloc(4);n.writeUInt32LE(header.length);
const payload=Buffer.concat([n,header,...source.files.values()]);
const dist=path.resolve('dist');
const publicBase='https://xbaconator9000x.github.io/pokebacon-studio/decomp-build/';
const helperDir=process.env.PB_WASM_HELPERS_DIR;
const helperManifest=helperDir?JSON.parse(fs.readFileSync(path.join(helperDir,'exact-tools.json'),'utf8')):null;
if(helperManifest&&helperManifest.sourceCommit!=='79dd436920845ebc145577649de624f65298c209')throw Error('Wrong local WASM helper profile');
const html=`<!doctype html><script type="module">
window.go=async()=>{const a=new Uint8Array(await(await fetch('/payload')).arrayBuffer()),n=new DataView(a.buffer).getUint32(0,true),header=JSON.parse(new TextDecoder().decode(a.subarray(4,4+n)));let offset=4+n;const files=header.map(([p,size])=>{const b=a.slice(offset,offset+size);offset+=size;return [p,b]});
const w=new Worker('/decomp-build/worker.js',{type:'module'}); w.onmessage=async e=>{const m=e.data;if(m.type==='done'){const rom=m.rom;delete m.rom;window.done={...m,returnedROM:!!rom};if(rom){await fetch('/rom',{method:'PUT',body:rom.bytes});window.saved=rom.bytes.length;}}else console.log(JSON.stringify(m));};w.onerror=e=>console.log('WORKER_ERROR '+e.message);w.postMessage({files,projectKey:'pb-native-species-qa',toolchain:['/remote/toolchain/'],starters:['/remote/starters/'],allowFull:true,noStarter:${!!helperManifest}});};</script>`;
const server=http.createServer(async(req,res)=>{
 try{const p=new URL(req.url,'http://localhost').pathname;
 if(p==='/'){res.setHeader('Content-Type','text/html');return res.end(html);}
 if(p==='/payload')return res.end(payload);
 if(p==='/rom'&&req.method==='PUT'){const stream=fs.createWriteStream(output);req.pipe(stream);await new Promise((r,j)=>stream.on('finish',r).on('error',j));return res.end('saved');}
 if(helperManifest&&p==='/remote/toolchain/tools.json'){const r=await fetch(publicBase+'toolchain/tools.json');if(!r.ok)return res.writeHead(r.status).end();const manifest=await r.json();for(const [tool,sets] of Object.entries(helperManifest.tools))manifest.tools[tool]={...manifest.tools[tool],...sets};res.setHeader('Content-Type','application/json');return res.end(JSON.stringify(manifest));}
 if(helperManifest&&/^\/remote\/toolchain\/tools\/expansion-1\.17\.2\/(preproc|scaninc|mapjson|trainerproc)\.wasm$/.test(p)){res.setHeader('Content-Type','application/wasm');return fs.createReadStream(path.join(helperDir,path.basename(p))).pipe(res);}
 if(p.startsWith('/remote/')){let upstream=await fetch(publicBase+p.slice(8));if(!upstream.ok)console.log('upstream '+p+' '+upstream.status);res.writeHead(upstream.status,{'Content-Type':upstream.headers.get('content-type')||'application/octet-stream'});if(upstream.body)for await(const ch of upstream.body)res.write(ch);return res.end();}
 const q=path.resolve(dist,p.slice(1));if(!q.startsWith(dist+path.sep)||!fs.existsSync(q))return res.writeHead(404).end();
 res.setHeader('Content-Type',q.endsWith('.js')?'text/javascript':'application/octet-stream');fs.createReadStream(q).pipe(res);
 }catch(e){console.log('HTTP error '+e.message);res.writeHead(502).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({executablePath:process.env.MAP_STUDIO_CHROMIUM||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--single-process','--no-zygote']});
try{const page=await browser.newPage({viewport:{width:412,height:915}});page.on('console',m=>console.log(m.text()));page.on('pageerror',m=>console.log('PAGE_ERROR '+m.message));await page.goto('http://127.0.0.1:'+server.address().port);await page.evaluate(()=>go());
const started=Date.now();let finished=false;while(Date.now()-started<20*60*1000){let status=await page.evaluate(()=>({done:window.done,saved:window.saved}));if(status.done){if(!status.done.ok||status.saved){console.log(JSON.stringify(status));if(process.env.PB_EXPECT_PREPROC_FAILURE){if(status.done.ok||status.done.returnedROM||!/preproc .* -g build\/assets|preproc SRC_FILE CHARMAP_FILE/.test(status.done.error||''))throw Error('Expected the reviewed preprocessor incompatibility without a stale ROM');console.log('PASS expected preprocessor blocker, no stale ROM returned');}else if(!status.done.ok&&helperManifest&&process.env.PB_EXPECT_OVERLAY_ERROR){if(status.done.returnedROM||!String(status.done.error||'').includes(process.env.PB_EXPECT_OVERLAY_ERROR)||status.done.tools?.preproc!=='expansion-1.17.2'||status.done.tools?.scaninc!=='expansion-1.17.2'||(helperManifest.tools.mapjson&&status.done.tools?.mapjson!=='expansion-1.17.2')||(helperManifest.tools.trainerproc&&status.done.tools?.trainerproc!=='expansion-1.17.2'))throw Error('Unexpected helper overlay result');console.log('PASS exact helper overlay reached expected next compiler failure without returning a ROM; keep native build guard');}else if(!status.done.ok)throw Error(status.done.error||'Build failed');finished=true;break;}}await new Promise(r=>setTimeout(r,3000));}if(!finished)throw Error('Browser build QA timed out');
}finally{await browser.close();await new Promise(r=>server.close(r));}
