import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import assert from 'node:assert/strict';import {execFileSync,spawnSync} from 'node:child_process';import {pathToFileURL} from 'node:url';
const src=path.resolve(process.argv[2]),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'pb-learnsets-'));
const D='tools/learnset_helpers/',B=D+'build/',P='src/data/pokemon/';
try{
 const dir=path.resolve('dist/decomp-build'),worker=fs.readFileSync(path.join(dir,'worker.js'),'utf8').replace(/from '\.\/([^']+)'/g,(_,f)=>'from '+JSON.stringify(pathToFileURL(path.join(dir,f)).href));
 globalThis.onmessage=null;const host=await import('data:text/javascript;base64,'+Buffer.from(worker+'\nexport {runLine,readFile,writeFile};').toString('base64'));
 const put=(f,b)=>{fs.mkdirSync(path.dirname(path.join(tmp,f)),{recursive:true});fs.writeFileSync(path.join(tmp,f),b);host.writeFile(f,new Uint8Array(b));};
 const inputs=execFileSync('git',['-C',src,'ls-files','-z'],{maxBuffer:4e6}).toString().split('\0').filter(p=>/^data\/(scripts\/[^/]+\.inc|maps\/[^/]+\/scripts\.inc)$/.test(p)||p.startsWith(D)||/^src\/data\/pokemon\/species_info\/[^/]+_families\.h$/.test(p)||[P+'species_info.h',P+'special_movesets.json',P+'all_learnables.json','include/config/pokemon.h','include/config/pokedex_plus_hgss.h','include/constants/tms_hms.h'].includes(p));
 for(const f of inputs)put(f,fs.readFileSync(path.join(src,f)));fs.mkdirSync(path.join(tmp,B),{recursive:true});
 let n=0;const run=async(name,args,outputs,canonical=false)=>{const script=D+name+'.py',r=spawnSync('python3',[script,...args],{cwd:tmp,maxBuffer:8e6});assert.equal(r.status,0,r.stderr.toString());const w=await host.runLine('python3 '+script+' '+args.join(' '),'');assert.equal(w.code,0,w.log);for(const f of outputs){const a=Buffer.from(host.readFile(f)),b=fs.readFileSync(path.join(tmp,f));if(canonical)assert.deepEqual(JSON.parse(a),JSON.parse(b));else assert.deepEqual(a,b,f);n++;}};
 await run('make_tutors',[B+'all_tutors.json'],[B+'all_tutors.json']);await run('make_teaching_types',[B+'all_teaching_types.json'],[B+'all_teaching_types.json']);await run('make_teachables',['--tutors',B.slice(0,-1)],['src/data/tutor_moves.h']);await run('make_teachables',[B.slice(0,-1)],[P+'teachable_learnsets.h','src/data/tutor_moves.h']);
 put('data/scripts/pb_fixture.inc',Buffer.from('move_tutor MOVE_POUND\nspecial ChooseMonForMoveTutor\nsetvar VAR_0x8005, MOVE_POUND\n'));
 const config='include/config/pokemon.h',sort='include/config/pokedex_plus_hgss.h';put(config,Buffer.from(fs.readFileSync(path.join(tmp,config),'utf8').replace('GEN_LATEST  // Since Gen 6','GEN_5  // Since Gen 6')));put(sort,Buffer.from(fs.readFileSync(path.join(tmp,sort),'utf8').replace(/(HGSS_SORT_TMS_BY_NUM\s+)FALSE/,'$1TRUE')));
 await run('make_tutors',[B+'all_tutors.json'],[B+'all_tutors.json']);await run('make_teachables',[B.slice(0,-1)],[P+'teachable_learnsets.h','src/data/tutor_moves.h']);
 await run('make_learnables',[D+'porymoves_files',P+'all_learnables.json'],[P+'all_learnables.json'],true);
 const old=host.readFile(B+'all_tutors.json').slice(),script=D+'make_tutors.py';host.writeFile(script,new Uint8Array([1,2,3]));const bad=await host.runLine('python3 '+script+' '+B+'all_tutors.json','');assert.notEqual(bad.code,0);assert.match(bad.log,/Unreviewed Python generator/);assert.deepEqual(host.readFile(B+'all_tutors.json'),old);
 const enc=new TextEncoder();
 host.writeFile(script,fs.readFileSync(path.join(src,script)));
 const wrong=await host.runLine('python3 '+script+' src/data/pokemon/special_movesets.json','');assert.notEqual(wrong.code,0);assert.match(wrong.log,/Unsupported reviewed learnset generator invocation/);assert.deepEqual(host.readFile(B+'all_tutors.json'),old);
 const configOff=fs.readFileSync(path.join(src,config),'utf8').replace(/(P_LEARNSET_HELPER_TEACHABLE\s+)TRUE/,'$1FALSE');host.writeFile(config,enc.encode(configOff));
 const disabled=await host.runLine('python3 '+script+' '+B+'all_tutors.json','');assert.equal(disabled.code,0);assert.deepEqual(host.readFile(B+'all_tutors.json'),old);
 host.writeFile(config,fs.readFileSync(path.join(src,config)));const priorHeader=host.readFile(P+'teachable_learnsets.h').slice(),priorTutor=host.readFile('src/data/tutor_moves.h').slice();host.writeFile(B+'all_teaching_types.json',enc.encode('[{"name":"NonexistentFixture","teaching_type":"DEFAULT_LEARNING"}]'));
 const noMatch=await host.runLine('python3 '+D+'make_teachables.py '+B.slice(0,-1),'');assert.notEqual(noMatch.code,0);assert.match(noMatch.log,/Missing learnable moves/);assert.deepEqual(host.readFile(P+'teachable_learnsets.h'),priorHeader);assert.deepEqual(host.readFile('src/data/tutor_moves.h'),priorTutor);
 console.log('PASS '+n+' native vs production virtual worker learnset outputs, including byte parity for generated headers/tutor/teaching types, semantic parity for nondeterministic species-key ordering, and source drift refusal');
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
