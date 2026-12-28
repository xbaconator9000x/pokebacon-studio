import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {captureEdit,finishEdit,applyEdit} from '../dist/edit-history.js';
import {newProject,validateProject,snapshot,restore} from '../dist/model.js';
import {sourceWorkshop} from '../dist/source-ui.js';
import {sourceBytes as b,readSourceZip,sourceText as t} from '../dist/source-archive.js';
import {attachSourceSession,verifyStoredSource,backupOriginalSource,sourceAttachmentScope,importSourceEntries,prepareSourceExport} from '../dist/source-project.js';
import {sourceMapView,snapshotSourceMapEdit} from '../dist/decomp-project.js';
import {makeZip} from '../dist/zip.js';
const fake=()=>new Map([['Makefile',b('ROM_NAME = pokefirered')],['src/main.c',b('')],['include/global.h',b('')],['data/layouts/layouts.json',b('{}')],['README.md',b('original')]]),other=f=>new Map([...f,['README.md',b('different')]]);
function harness(project=newProject()){
 let current=project,changes=0,writes=0;const shelf=new Map(),api={project:()=>current,change:fn=>{changes++;fn();},writeSource:async r=>{writes++;shelf.set(r.id,structuredClone(r));},readSource:async id=>structuredClone(shelf.get(id))};
 return{api,shelf,setProject:p=>current=p,get changes(){return changes;},get writes(){return writes;}};
}
const defer=()=>{let release;const promise=new Promise(r=>release=r);return{promise,release};};
test('source recovery: different archive cannot silently discard queued project changes',async()=>{
 const h=harness(),f=fake(),first=await attachSourceSession(h.api,f,'Original'),s=h.api.project().sourceEngine;
 s.features['src/config.h::TEST']=true;s.mapEdits=[{queued:true}];s.sourceWildEdits=[{queued:true}];const save=structuredClone(s),before=h.writes;
 assert.equal(await attachSourceSession(h.api,other(f),'Other'),null);assert.equal(h.writes,before);assert.deepEqual(h.api.project().sourceEngine,save);
 let asked=0;const same=await attachSourceSession(h.api,f,'Renamed ZIP',{confirmReplace:()=>{asked++;return true;}});
 assert.equal(asked,0);assert.equal(same.settings,s);assert.equal(h.changes,1);
 const replaced=await attachSourceSession(h.api,other(f),'Other',{confirmReplace:(old,next)=>{assert.equal(old.archiveId,first.settings.archiveId);assert.notEqual(next.archiveId,old.archiveId);return true;}});
 assert.deepEqual(replaced.settings.features,{});assert.equal(replaced.settings.mapEdits,undefined);assert.equal(replaced.settings.sourceWildEdits,undefined);assert.equal(h.changes,2);assert.ok(h.shelf.has(s.archiveId));
});
test('cold source workshop rejects missing, corrupt, duplicate, wrong-id and wrong-engine records without altering settings',async()=>{
 const h=harness(),f=fake(),first=await attachSourceSession(h.api,f,'Original'),id=first.settings.archiveId,record=h.shelf.get(id),s=h.api.project().sourceEngine;
 const cold=sourceWorkshop(h.api);assert.equal(await cold.attached(),true);assert.equal(cold.state.files.size,f.size);
 for(const broken of [undefined,{...record,id:'other'},{...record,entries:[...record.entries,record.entries[0]]},{...record,entries:[...other(f)]},{...record,entries:[...record.entries,['../invalid',b('x')]]}]){
  if(broken)h.shelf.set(id,broken);else h.shelf.delete(id);
  const next=sourceWorkshop(h.api);assert.equal(await next.attached(),false);assert.equal(next.state.files,null);assert.equal(next.state.archiveId,null);assert.equal(h.api.project().sourceEngine,s);
 }
 h.shelf.set(id,record);
 await assert.rejects(verifyStoredSource(record,{...s,engine:'pokeemerald'}),/match this project/);
 await assert.rejects(backupOriginalSource(other(f),s),/match this project/);
 assert.equal(await sourceWorkshop(h.api).attached(),true);
});
test('async import ownership refuses project switch, concurrent queued edit, stale file selection and failed write',async()=>{
 const h=harness(),f=fake();await attachSourceSession(h.api,f,'First');
 const old=h.api.project(),scope=sourceAttachmentScope(old),newer=newProject('Other');h.setProject(newer);
 await assert.rejects(attachSourceSession(h.api,other(f),'Stale picker',{scope,confirmReplace:()=>true}),/Project changed/);assert.equal(newer.sourceEngine,undefined);
 h.setProject(old);
 const pending=defer(),started=defer(),choice=attachSourceSession(h.api,other(f),'Different',{confirmReplace:async()=>{started.release();await pending.promise;return true;}});await started.promise;
 old.sourceEngine.features['src/config.h::NEW']=true;pending.release();await assert.rejects(choice,/Project changed/);assert.equal(old.sourceEngine.features['src/config.h::NEW'],true);
 const saving=defer(),writeBegun=defer(),write=h.api.writeSource;h.api.writeSource=async record=>{writeBegun.release();await saving.promise;await write(record);};
 const importPromise=attachSourceSession(h.api,other(f),'Different',{confirmReplace:()=>true});await writeBegun.promise;h.setProject(newer);saving.release();await assert.rejects(importPromise,/Project changed/);assert.equal(newer.sourceEngine,undefined);assert.equal(old.sourceEngine.features['src/config.h::NEW'],true);
 h.setProject(old);h.api.writeSource=async()=>{throw Error('Storage unavailable');};
 await assert.rejects(attachSourceSession(h.api,other(f),'Different',{confirmReplace:()=>true}),/Storage unavailable/);assert.equal(old.sourceEngine.features['src/config.h::NEW'],true);
});
test('original ZIP exact backup restores old-format project with queued edits, edited ZIP does not',async()=>{
 const h=harness(),f=fake();const first=await attachSourceSession(h.api,f,'Original');const p=h.api.project(),s=p.sourceEngine;
 const original=await backupOriginalSource(first.files,s),restoredFiles=await readSourceZip(new Uint8Array(await original.arrayBuffer()));
 const raw=await importSourceEntries(restoredFiles,'Original backup');assert.equal(raw.settings.archiveId,s.archiveId);assert.deepEqual(restoredFiles,first.files);
 const project=JSON.parse(JSON.stringify(p)),oldFormat=String.fromCharCode(115,104,97,116,116,101,114,101,100)+'-map-studio';project.format=oldFormat;
 const reopened=project;validateProject(reopened);assert.equal(reopened.format,'pokebacon-map-studio');assert.equal(reopened.sourceEngine.archiveId,s.archiveId);
 const dev=harness(reopened);await attachSourceSession(dev.api,restoredFiles,'Original backup');assert.equal(dev.changes,0);assert.equal(await sourceWorkshop(dev.api).attached(),true);
 const changed=prepareSourceExport(first.files,s,p),edited=await readSourceZip(new Uint8Array(await makeZip([...changed.files]).arrayBuffer()));assert.notEqual((await importSourceEntries(edited,'Edited output')).settings.archiveId,s.archiveId);assert.equal(await attachSourceSession(dev.api,edited,'Edited output'),null);assert.equal(reopened.sourceEngine.archiveId,s.archiveId);
});
const configs={pokefirered:{map:'PalletTown',feature:'src/new_game.c::POKEBACON_STARTING_MONEY',value:123456},pokeemerald:{map:'LittlerootTown',feature:'src/new_game.c::POKEBACON_STARTING_MONEY',value:123456},expansion:{map:'Route101',feature:'include/config/battle.h::B_PHYSICAL_SPECIAL_SPLIT',value:false}};
const COMPONENT_PINS={"expansion":{"Makefile":"37249891fad5563553c17316adf4ce2bf6bd89e9","data/layouts/Route101/border.bin":"03bcafef11c023f00c3224c266e39a2dfd4aaa44","data/layouts/Route101/map.bin":"fab3a1d69c6049afb14bb83f21c5a972ebbd3161","data/layouts/layouts.json":"2b25587ac142c0fcd0b90755a3347ee16e785857","data/maps/Route101/map.json":"4fcd98d9ac3322878aae7a31ab89a1daf25fe254","include/config/battle.h":"b29ee42a43553d86bf1bab98a0d6a0ddb4f2bf44","include/fieldmap.h":"a8ab957ac779c73187150932d276dc3015390992","include/global.fieldmap.h":"4fe25b2a24d6c35643165720661738bc20d43d16","include/global.h":"6e29f721a374ce9c518d213266f95203e9adaa8a","src/main.c":"7ec4e57ba705636fac1cdf26f9d320648a94c4aa"},"pokeemerald":{"include/global.fieldmap.h":"a3b992db9a438bb77366467439ee8c725476c34a","Makefile":"30b1620df602347b8eb3f18c05418b39e894dcbf","data/layouts/LittlerootTown/border.bin":"03bcafef11c023f00c3224c266e39a2dfd4aaa44","data/layouts/LittlerootTown/map.bin":"9af76f90e1601b7d166857bafb6b4bb86037469b","data/layouts/layouts.json":"b8d841f72bcc198d1721aad12e46c20b184bd16f","data/maps/LittlerootTown/map.json":"f5c8c7846d0f4961165edb806f67a138682cbd81","include/fieldmap.h":"f6d9aeacc56616b677c15e349cb74b1d92d7ea5d","include/global.h":"f6248506501a8018512dd572accf13df19342f9d","src/main.c":"2a47ec51aca73cf1143c22d9f385f246b2ee72df","src/new_game.c":"80746561b03bc467f4554bfb988cdd3b889457d3"},"pokefirered":{"include/global.fieldmap.h":"e2828ec0cb1439718e830fbef4366770b3b77b1c","Makefile":"8b454dbd18eb0069fa5851d788697190890a5b37","data/layouts/PalletTown/border.bin":"a701312cfff9ef56ae960aed042d8b9e68eefb84","data/layouts/PalletTown/map.bin":"f2113394f22d6f0180f364071301b5ed06588773","data/layouts/layouts.json":"41d0eb1b5e51fa75d535b5a098bae2bd650f710d","data/maps/PalletTown/map.json":"802d32dc6de7688fe2de8c833d4e040d9137f6c1","include/fieldmap.h":"639e329a9a0f721abd7e40001228859cb9466005","include/global.h":"77155b09014aa854fcf87260e6ad2969e222da53","src/main.c":"542b0f5d16dd93107523d11163bfcb70a42b707a","src/new_game.c":"3768b3ccb98cdad514b858cbc59244f21bedb7b0"}};
for(const [profile,c] of Object.entries(configs))test(profile+' combined source features, map/event, history, original backup and edited ZIP',{skip:!process.env.PB_RECOVERY_FIXTURES},async()=>{
 const root=path.join(process.env.PB_RECOVERY_FIXTURES,profile),paths=fs.readdirSync(root,{recursive:true}).filter(n=>fs.statSync(path.join(root,n)).isFile());
 const f=new Map(paths.map(n=>[n,new Uint8Array(fs.readFileSync(path.join(root,n)))]));
 const pins=COMPONENT_PINS[profile];assert.deepEqual([...f.keys()].sort(),Object.keys(pins).sort());
 for(const [n,hash] of Object.entries(pins)){const data=f.get(n);assert.equal(createHash('sha1').update('blob '+data.length+'\0').update(data).digest('hex'),hash);}
 // The map group envelope is scoped to the actual reviewed map, not a full
 // source checkout. Exact map JSON, layout table, block data and C components.
 f.set('data/maps/map_groups.json',b(JSON.stringify({group_order:['gFixtureMapGroup'],gFixtureMapGroup:[c.map]})));
 const h=harness(),first=await attachSourceSession(h.api,f,profile),p=h.api.project(),s=p.sourceEngine;
 assert.ok(first.inventory.features.some(r=>r.id===c.feature&&!r.locked));
 const v=sourceMapView(first.files,c.map),e=v.events.find(r=>r.list==='object_events');assert.ok(e);const blocks=v.blocks.slice();blocks[0]^=0x400;
 const dest=e.x+1<v.width?e.x+1:e.x-1,historyBefore=captureEdit(p);s.features[c.feature]=c.value;
 s.mapEdits=[snapshotSourceMapEdit(v,{blocks,header:{...v.header,allow_running:!v.header.allow_running},events:v.events.map(r=>r===e?{...r,x:dest}:r)})];validateProject(p);const history=finishEdit(p,historyBefore);applyEdit(p,history);assert.deepEqual(p.sourceEngine.features,{});assert.equal(p.sourceEngine.mapEdits,undefined);applyEdit(p,history,true);assert.deepEqual(p.sourceEngine.features,s.features);assert.deepEqual(p.sourceEngine.mapEdits,s.mapEdits);
 const output=prepareSourceExport(first.files,s,p);const mapPath='data/maps/'+c.map+'/map.json',changedPath=c.feature.split('::')[0];
 assert.deepEqual(output.report.changes.map(r=>r.path).sort(),[changedPath,mapPath,v.blockdata].sort());
 for(const [n,bytes] of first.files)if(![changedPath,mapPath,v.blockdata].includes(n))assert.deepEqual(output.files.get(n),bytes,n);
 const original=await backupOriginalSource(first.files,s),originalFiles=await readSourceZip(new Uint8Array(await original.arrayBuffer()));assert.deepEqual(originalFiles,first.files);
 const saved=snapshot(p),cold=newProject();restore(cold,saved);const restored=harness(cold);await attachSourceSession(restored.api,originalFiles,'Restoring original');assert.equal(restored.changes,0);assert.deepEqual(cold.sourceEngine,s);
 const repeated=prepareSourceExport((await verifyStoredSource(restored.shelf.get(s.archiveId),s)).files,cold.sourceEngine,cold);
 for(const n of [changedPath,mapPath,v.blockdata])assert.deepEqual(repeated.files.get(n),output.files.get(n),n);
 const exported=await readSourceZip(new Uint8Array(await makeZip([...output.files]).arrayBuffer())),before=structuredClone(cold.sourceEngine);
 assert.equal(await attachSourceSession(restored.api,exported,'Edited ZIP'),null);assert.deepEqual(cold.sourceEngine,before);
 const accepted=await attachSourceSession(restored.api,exported,'Edited ZIP',{confirmReplace:()=>true});
 assert.equal(accepted.inventory.features.find(r=>r.id===c.feature).value,c.value);
 const after=sourceMapView(accepted.files,c.map);assert.equal(after.blocks[0],blocks[0]);assert.equal(after.header.allow_running,!v.header.allow_running);assert.equal(after.events.find(r=>r.list===e.list&&r.index===e.index).x,dest);assert.deepEqual(cold.sourceEngine.features,{});
});
