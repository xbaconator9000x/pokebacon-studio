// Source archives can be larger than a browser's maximum single serialized
// IndexedDB value, even when sufficient storage is available. Keep the existing
// library object store and content-addressed archive IDs, but publish bounded
// chunks and their manifest atomically in one readwrite transaction.
const KIND='pokebacon-source-chunks-v1',CHUNK_BYTES=16*1024*1024,CHUNK_FILES=1024,MAX_FILES=40000;
const chunkId=(id,index)=>id+':chunk:'+index;
const sourceId=id=>typeof id==='string'&&id.startsWith('source-');
export function sourceArchiveChunks(record){
 if(!sourceId(record?.id)||!Array.isArray(record.entries)||!record.entries.length||record.entries.length>MAX_FILES)throw Error('Invalid source archive record.');
 const chunks=[];let entries=[],bytes=0;
 for(const entry of record.entries){
  if(!Array.isArray(entry)||typeof entry[0]!=='string'||!(entry[1] instanceof Uint8Array)||entry[1].length>32*1024*1024)throw Error('Invalid source archive entry.');
  const size=entry[1].length+entry[0].length*2+128;
  if(entries.length&&(entries.length>=CHUNK_FILES||bytes+size>CHUNK_BYTES)){chunks.push(entries);entries=[];bytes=0;}
  entries.push(entry);bytes+=size;
 }
 if(entries.length)chunks.push(entries);
 return{manifest:{id:record.id,kind:KIND,chunkCount:chunks.length,entryCount:record.entries.length},
  records:chunks.map((entries,index)=>({id:chunkId(record.id,index),archive:record.id,index,entries}))};
}
function validManifest(value,id){return value?.kind===KIND&&value.id===id&&Number.isInteger(value.chunkCount)&&value.chunkCount>0&&value.chunkCount<=MAX_FILES&&Number.isInteger(value.entryCount)&&value.entryCount>=value.chunkCount&&value.entryCount<=MAX_FILES;}
export function writeSourceArchive(db,record){
 if(!db)return Promise.reject(Error('Device saving is unavailable. Export your project or library to keep these objects.'));
 const {manifest,records}=sourceArchiveChunks(record);
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('library','readwrite'),store=tx.objectStore('library'),old=store.get(record.id);
  let failure;
  tx.oncomplete=()=>resolve();
  tx.onabort=()=>reject(failure||tx.error||Error('Source archive saving was interrupted.'));
  old.onsuccess=()=>{
   try{
    const previous=old.result;
    // The caller has recomputed the content-addressed ID from the original
    // source ZIP. Rewrite its complete manifest and chunks even if the old
    // manifest is damaged; do not trust its count to delete any tail records.
    // Unreferenced damaged chunks are ignored by the new manifest.
    for(const part of records)store.put(part);
    if(validManifest(previous,record.id))for(let i=records.length;i<previous.chunkCount;i++)store.delete(chunkId(record.id,i));
    store.put(manifest);
   }catch(error){failure=error;tx.abort();}
  };
 });
}
export function readSourceArchive(db,id){
 if(!db)return Promise.resolve(null);
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('library','readonly'),store=tx.objectStore('library'),head=store.get(id);let result,failure;
  tx.oncomplete=()=>failure?reject(failure):resolve(result);
  tx.onabort=()=>reject(failure||tx.error||Error('Source archive read was interrupted.'));
  head.onsuccess=()=>{
   const value=head.result;
   if(value?.kind!==KIND){result=value;return;} // existing single-record archives
   if(!validManifest(value,id)){failure=Error('Saved source archive manifest is invalid.');return;}
   const parts=new Array(value.chunkCount);
   for(let i=0;i<value.chunkCount;i++){
    const req=store.get(chunkId(id,i));
    req.onsuccess=()=>{
     const part=req.result;
     if(part?.id!==chunkId(id,i)||part.archive!==id||part.index!==i||!Array.isArray(part.entries)||!part.entries.length){failure=Error('Saved source archive chunk is missing or invalid.');return;}
     parts[i]=part.entries;
     if(parts.filter(Boolean).length===parts.length){
      const entries=parts.flat();
      if(entries.length!==value.entryCount){failure=Error('Saved source archive entry count differs.');return;}
      result={id,entries}; // source-project.js validates paths and exact digest.
     }
    };
   }
  };
 });
}
