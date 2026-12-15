import fs from 'fs';
import {runCc1arm} from '../../node_modules/romdev-platform-gba/build/arm-none-eabi-gcc/gcc.js';
const a=process.argv.slice(2);let out='-';const opts=['-fpreprocessed'];
for(let i=0;i<a.length;i++){if(a[i]==='-o'){out=a[++i];continue}if(a[i]==='-'||a[i]==='-quiet'||a[i]==='-g')continue;opts.push(a[i]);}
const src=fs.readFileSync(0,'utf8');
const r=await runCc1arm({source:src,headers:{},options:opts});
if(r.exitCode){process.stderr.write(r.log||'cc1 failed');process.exit(1)}
if(out==='-')process.stdout.write(r.asmSource);else fs.writeFileSync(out,r.asmSource);
