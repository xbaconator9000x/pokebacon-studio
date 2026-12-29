import test from 'node:test';
import assert from 'node:assert/strict';
import {readSourceArchive,writeSourceArchive,sourceArchiveChunks} from '../dist/source-storage.js';
const id='source-example';
// A transaction fixture with deferred operations, atomic commit and
// configurable abort. Actual browser IndexedDB is tested separately.
function database(initial=[],{failPut}={}){
 const records=new Map(initial.map(v=>[v.id,v]));
 return {records,transaction(name,mode){
  assert.equal(name,'library');
  let pending=0,aborted=false;const working=new Map(records);
  const tx={error:null,abort(){
   aborted=true;queueMicrotask(()=>tx.onabort?.());
  },objectStore(){return {get(k){return op(()=>working.get(k));},put(v){return op(()=>{if(failPut?.(v))throw Error('simulated storage failure');working.set(v.id,v);});},delete(k){return op(()=>working.delete(k));}}}};
  function op(fn){const req={};pending++;queueMicrotask(()=>{
   if(aborted)return;
   try{req.result=fn();req.onsuccess?.();}
   catch(e){tx.error=e;tx.abort();return;}
   if(!aborted&&--pending===0){if(mode==='readwrite'){records.clear();for(const [k,v] of working)records.set(k,v);}tx.oncomplete?.();}
  });return req;}
  return tx;
 }};
}
const entry=(key,size=1)=>[key,new Uint8Array(size)];
test('large archive partitions entries without copying or changing data',()=>{
 const sample=new Uint8Array(8*1024*1024);
 const entries=Array.from({length:20},(_,i)=>['file'+i,sample]);
 const {manifest,records}=sourceArchiveChunks({id,entries});
 assert.equal(manifest.entryCount,20);
 assert.ok(records.length>1);
 for(const record of records)assert.ok(record.entries.reduce((sum,e)=>sum+e[1].length,0)<=32*1024*1024);
 assert.deepEqual(records.flatMap(r=>r.entries),entries);
 assert.equal(records[0].entries[0][1],sample);
});
test('same content-addressed archive reads both legacy and chunk storage; no project change on missing chunks',async()=>{
 const legacy={id,entries:[entry('a')]};
 const db=database([legacy]);
 assert.deepEqual(await readSourceArchive(db,id),legacy);
 const value={id,entries:Array.from({length:2050},(_,i)=>entry('f'+i))};
 await writeSourceArchive(db,value);
 assert.deepEqual(await readSourceArchive(db,id),value);
 const count=db.records.get(id).chunkCount;
 assert.equal(count,3);
 db.records.delete(id+':chunk:1');
 await assert.rejects(readSourceArchive(db,id),/missing or invalid/);
});
test('transaction abort preserves previous manifest and chunks, replacement removes stale tail',async()=>{
 const old={id,entries:Array.from({length:2050},(_,i)=>entry('old'+i))};
 const db=database();
 await writeSourceArchive(db,old);
 const failing=database([...db.records.values()],{failPut:v=>v.index===1});
 const fresh={id,entries:Array.from({length:1500},(_,i)=>entry('new'+i))};
 await assert.rejects(writeSourceArchive(failing,fresh),/simulated storage failure/);
 assert.deepEqual(await readSourceArchive(failing,id),old);
 await writeSourceArchive(db,fresh);
 assert.deepEqual(await readSourceArchive(db,id),fresh);
 assert.equal(db.records.has(id+':chunk:2'),false);
});
test('reattaching an original source repairs a malformed manifest without touching another archive',async()=>{
 const original={id,entries:Array.from({length:2050},(_,i)=>entry('original'+i))};
 const other={id:'source-other',entries:[entry('other')]};
 const db=database();await writeSourceArchive(db,original);await writeSourceArchive(db,other);
 db.records.set(id,{...db.records.get(id),chunkCount:-1});
 const damaged=[...db.records.values()];
 await assert.rejects(readSourceArchive(db,id),/manifest is invalid/);
 const interrupted=database(damaged,{failPut:v=>v.archive===id&&v.index===1});
 await assert.rejects(writeSourceArchive(interrupted,original),/simulated storage failure/);
 assert.deepEqual([...interrupted.records.values()],damaged);
 await writeSourceArchive(db,original);
 assert.deepEqual(await readSourceArchive(db,id),original);
 assert.deepEqual(await readSourceArchive(db,other.id),other);
});
