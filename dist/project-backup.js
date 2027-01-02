// Only record a backup when the export belongs to the captured project and its outcome is confirmed.
export function createBackupTracker({storage=globalThis.localStorage,now=()=>new Date(),token=()=>crypto.randomUUID()}={}){
 const pending=new Map(),key=id=>'pokebacon-backup:'+id;
 function record(id){if(!id)return false;try{storage?.setItem(key(id),now().toISOString());return true;}catch{return false;}}
 function read(id){try{return storage?.getItem(key(id))||null;}catch{return null;}}
 function request(id,onResult=()=>{}){const t=token();if(!id||pending.has(t))throw Error('Cannot start backup confirmation.');while(pending.size>=32)pending.delete(pending.keys().next().value);pending.set(t,{id,onResult});return t;}
 function resolve(detail){if(!detail?.requestId||!pending.has(detail.requestId))return false;const p=pending.get(detail.requestId);pending.delete(detail.requestId);const ok=detail.ok===true;if(ok)record(p.id);p.onResult(ok,detail.message||'');return ok;}
 function abort(t){pending.delete(t);}
 return{record,read,request,resolve,abort};
}
export async function browserShareBackup(blob,filename,title,nav=globalThis.navigator){
 const file=new File([blob],filename,{type:blob.type});
 if(!nav?.canShare?.({files:[file]})||typeof nav.share!=='function')return 'unavailable';
 try{await nav.share({files:[file],title});return 'confirmed';}catch(e){if(e.name==='AbortError')return 'cancelled';throw e;}
}
