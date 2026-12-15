import {WASI} from 'node:wasi';import fs from 'fs';
const wasi=new WASI({version:'preview1',args:['preproc',...process.argv.slice(2)],preopens:{'.':'.'},stdin:0,stdout:1,stderr:2,returnOnExit:true});
const m=await WebAssembly.compile(fs.readFileSync(new URL('./preproc.wasm',import.meta.url)));
const code=wasi.start(await WebAssembly.instantiate(m,wasi.getImportObject()));process.exit(code);
