// Runs a WASI build of a decomp helper tool with the host file system visible.
import {WASI} from 'node:wasi';import fs from 'fs';
const [name,...args]=process.argv.slice(2);
const wasi=new WASI({version:'preview1',args:[name,...args],env:{},preopens:{'/':'/','.':process.cwd()},stdin:0,stdout:1,stderr:2,returnOnExit:true});
const m=await WebAssembly.compile(fs.readFileSync(new URL(`./${name}.wasm`,import.meta.url)));
process.exitCode=wasi.start(await WebAssembly.instantiate(m,wasi.getImportObject()));
