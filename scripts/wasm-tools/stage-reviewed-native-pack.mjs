// Stage only pinned public compiler files and the seven reviewed WASI helper binaries.
// Usage: node scripts/wasm-tools/stage-reviewed-native-pack.mjs BASE_TOOLS HELPER_DIR OUTPUT
import fs from 'node:fs/promises';
import path from 'node:path';
import {REVIEWED_HELPERS,REVIEWED_TOOL_SHA256,verifyReviewedTool} from '../../dist/decomp-build/reviewed-native-tools.js';
const [base,helpers,out]=process.argv.slice(2);
if(!base||!helpers||!out)throw Error('Supply standalone public toolchain, reviewed helper directory, and output directory.');
const dst=path.resolve(out),temp=dst+'.stage-'+process.pid;
try{
 await fs.mkdir(temp,{recursive:false});
 const list=JSON.parse(await fs.readFile(path.join(base,'files.json'),'utf8')),manifest=JSON.parse(await fs.readFile(path.join(base,'tools.json'),'utf8')),overlay=JSON.parse(await fs.readFile(path.join(helpers,'exact-tools.json'),'utf8'));
 for(const name of REVIEWED_HELPERS){
  manifest.tools[name]={...manifest.tools[name],...overlay.tools[name]};
  list.files.push('tools/expansion-1.17.2/'+name+'.wasm');
 }
 for(const name of Object.keys(REVIEWED_TOOL_SHA256)){
  const match=/^tools\/expansion-1\.17\.2\/([A-Za-z0-9]+)\.wasm$/.exec(name);
  const bytes=name==='files.json'?Buffer.from(JSON.stringify(list)+'\n'):name==='tools.json'?Buffer.from(JSON.stringify(manifest)+'\n'):await fs.readFile(match?path.join(helpers,match[1]+'.wasm'):path.join(base,name));
  await verifyReviewedTool(name,bytes);const target=path.join(temp,name);await fs.mkdir(path.dirname(target),{recursive:true});await fs.writeFile(target,bytes);
 }
 await fs.rename(temp,dst);
 console.log('Staged '+Object.keys(REVIEWED_TOOL_SHA256).length+' verified public compiler assets.');
}catch(e){await fs.rm(temp,{recursive:true,force:true});throw e;}
