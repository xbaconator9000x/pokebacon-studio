import createCc1 from './cc1-arm.mjs';
onmessage=async()=>{
 const t0=performance.now();postMessage({stage:'start'});
 const [wasmBinary,src]=await Promise.all([fetch('cc1-arm.wasm').then(r=>r.arrayBuffer()),fetch('input.i').then(r=>r.text())]);
 const t1=performance.now();
 let log='';const mod=await createCc1({wasmBinary,noInitialRun:true,print:m=>log+=m+'\n',printErr:m=>log+=m+'\n',quit:(s,e)=>{throw e}});
 const t2=performance.now();postMessage({stage:'instantiated'});
 mod.FS.mkdir('/work');mod.FS.writeFile('/work/main.i',src);
 let code=0;try{mod.callMain(['-quiet','-fpreprocessed','-O2','-mthumb','-mthumb-interwork','-mabi=apcs-gnu','-mtune=arm7tdmi','-march=armv4t','-fno-toplevel-reorder','-Wno-pointer-to-int-cast','/work/main.i','-o','/work/main.s'])}catch(e){code=e?.status??1}
 const t3=performance.now();
 let asm=0;try{asm=mod.FS.readFile('/work/main.s').length}catch{}
 postMessage({fetch:t1-t0,instantiate:t2-t1,compile:t3-t2,code,asm,heapMB:(mod.HEAPU8?.length??mod.wasmMemory?.buffer?.byteLength??0)/1048576,keys:Object.keys(mod).filter(k=>/HEAP|emory/.test(k)).join(','),log:log.slice(0,300)});
};
