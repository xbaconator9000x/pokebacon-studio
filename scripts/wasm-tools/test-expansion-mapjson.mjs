import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';import {fileURLToPath,pathToFileURL} from 'node:url';
import {reviewedGeneratedMake,reviewedMapVersionRecipe,reviewedIncFind,literalSed} from '../../dist/decomp-build/generated-shell.js';
const [src,helpers]=process.argv.slice(2).map(p=>path.resolve(p)),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'pb-ee-mapjson-'));
const run=(cmd,args)=>spawnSync(cmd,args,{cwd:tmp,maxBuffer:16*1024*1024});const must=r=>{assert.equal(r.status,0,r.stderr.toString());return r.stdout;};
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),workerPath=path.join(root,'dist/decomp-build/worker.js');
try{
 assert.equal(reviewedGeneratedMake('make MAP_VERSION=emerald generated | sed "s/ /__SPACE__/g"'),'emerald');assert.equal(reviewedGeneratedMake('make MAP_VERSION=evil generated | sed "s/ /__SPACE__/g"'),null);
 assert.equal(reviewedMapVersionRecipe('(echo "emerald" | cmp .map_version -) || echo "emerald" > .map_version'),'emerald');assert.equal(reviewedMapVersionRecipe('(echo "emerald" | cmp .map_version -) || echo "firered" > .map_version'),null);
 assert.equal(reviewedIncFind("find data/ -type f -name '*.inc'",['data/a.inc','data/z/b.inc','data/a.json','src/a.inc']),'data/a.inc data/z/b.inc');assert.equal(literalSed('s/ /__SPACE__/g','a b'),'a__SPACE__b');assert.equal(literalSed('s#foo/bar#baz#g','foo/bar'),'baz');
 const files=new Map();const add=name=>{const data=fs.readFileSync(path.join(src,name));files.set(name,new Uint8Array(data));const dst=path.join(tmp,name);fs.mkdirSync(path.dirname(dst),{recursive:true});fs.writeFileSync(dst,data);};
 const maps=fs.readdirSync(path.join(src,'data/maps')).filter(n=>fs.existsSync(path.join(src,'data/maps',n,'map.json'))).sort().map(n=>'data/maps/'+n+'/map.json');
 for(const f of ['data/maps/map_groups.json','tools/mapjson/required_map_defines.json','src/data/heal_locations.json',...maps])add(f);
 fs.mkdirSync(path.join(tmp,'include/constants'),{recursive:true});
 must(run('g++',['-std=c++17','-O2',path.join(src,'tools/mapjson/json11.cpp'),path.join(src,'tools/mapjson/mapjson.cpp'),'-o',path.join(tmp,'mapjson')]));
 const args=['groups','emerald','data/maps/map_groups.json',...maps,'data/maps','include/constants'];
 must(run(path.join(tmp,'mapjson'),args));
 const outputs=['include/constants/map_groups.h','src/data/map_group_count.h','data/maps/groups.inc','data/maps/connections.inc','data/maps/headers.inc','data/maps/events.inc','src/data/heal_locations.json'];
 const workerSource=fs.readFileSync(workerPath,'utf8').replace("'./make.js'",JSON.stringify(pathToFileURL(path.join(path.dirname(workerPath),'make.js')).href)).replace("'./generated-shell.js'",JSON.stringify(pathToFileURL(path.join(path.dirname(workerPath),'generated-shell.js')).href)).replace("'./expansion-generators.js'",JSON.stringify(pathToFileURL(path.join(path.dirname(workerPath),'expansion-generators.js')).href)).replace("'./learnset-generators.js'",JSON.stringify(pathToFileURL(path.join(path.dirname(workerPath),'learnset-generators.js')).href)).replace("'./checkpoint-cache.js'",JSON.stringify(pathToFileURL(path.join(path.dirname(workerPath),'checkpoint-cache.js')).href))+'\nexport {runWasi,writeFile,readFile,runLine,host,chosen};';
 globalThis.onmessage=null;const host=await import('data:text/javascript;base64,'+Buffer.from(workerSource).toString('base64'));
 for(const [f,b] of files)host.writeFile(f,b);
 const wasm=await WebAssembly.compile(fs.readFileSync(path.join(helpers,'mapjson.wasm')));
 const r=host.runWasi(wasm,['mapjson',...args],'',null);assert.equal(r.code,0,r.stderr);
 for(const f of outputs)assert.deepEqual(Buffer.from(host.readFile(f)),fs.readFileSync(path.join(tmp,f)),f);
 assert.match(Buffer.from(host.readFile('include/constants/map_groups.h')).toString(),/MAP_LITTLEROOT_TOWN/);
 const layouts='data/layouts/layouts.json';add(layouts);host.writeFile(layouts,files.get(layouts));
 for(const v of JSON.parse(fs.readFileSync(path.join(src,layouts),'utf8')).layouts){const border=v.border_filepath;if(border&&!files.has(border)&&fs.existsSync(path.join(src,border))){add(border);host.writeFile(border,files.get(border));}}
 const checkMode=(argv,outputs)=>{must(run(path.join(tmp,'mapjson'),argv));const r=host.runWasi(wasm,['mapjson',...argv],'',null);assert.equal(r.code,0,r.stderr);for(const f of outputs)assert.deepEqual(Buffer.from(host.readFile(f)),fs.readFileSync(path.join(tmp,f)),f);};
 checkMode(['layouts','emerald',layouts,'data/layouts','include/constants'],['data/layouts/layouts.inc','data/layouts/layouts_table.inc','include/constants/layouts.h']);
 checkMode(['event_constants','emerald',...maps,'include/constants/map_event_ids.h'],['include/constants/map_event_ids.h']);
 const little='data/maps/LittlerootTown';checkMode(['map','emerald',little+'/map.json',layouts,little],[little+'/header.inc',little+'/events.inc',little+'/connections.inc']);

 // Actual virtual host rule: only write the marker when it changes.
 const cmd='(echo "emerald" | cmp .map_version -) || echo "emerald" > .map_version';assert.equal((await host.runLine(cmd,'')).code,0);const t=host.host.mtime('.map_version');assert.equal((await host.runLine(cmd,'')).code,0);assert.equal(host.host.mtime('.map_version'),t);assert.equal(Buffer.from(host.readFile('.map_version')).toString(),'emerald\n');host.writeFile('input.txt',new TextEncoder().encode('stdin data\n'));assert.equal((await host.runLine('cat - < input.txt > output.txt','')).code,0);assert.deepEqual(host.readFile('output.txt'),host.readFile('input.txt'));assert.equal((await host.runLine('cat - < missing.txt > output.txt','')).code,1);
 // Matching tool paths are prerequisites, never phantom source files.
 host.chosen.mapjson='expansion-1.17.2';assert.equal(host.host.exists('tools/mapjson/mapjson'),true);assert.equal(host.readFile('tools/mapjson/mapjson'),null);
 console.log('PASS exact native/WASI virtual worker mapjson: '+maps.length+' maps, '+(outputs.length+7)+' byte-identical outputs across groups, layouts, event IDs and a real map; generated shell forms, stable .map_version and virtual tool prerequisite');
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
