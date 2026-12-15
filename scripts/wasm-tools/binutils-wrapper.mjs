// Runs a WebAssembly binutils tool (as, ld, objcopy) as a drop-in for the native one.
// Files it needs are copied into the tool's in-memory file system at the same absolute
// paths, the working directory is matched, and outputs are copied back.
import fs from 'fs';import path from 'path';
const W=new URL('../../node_modules/romdev-platform-gba/wasm/',import.meta.url).pathname;
const [tool,...argv]=process.argv.slice(2);
const glue={as:'arm-none-eabi-as',ld:'arm-none-eabi-ld',objcopy:'arm-none-eabi-objcopy',cpp:'cc1-arm'}[tool];
const SYS=['/usr/lib/gcc/arm-none-eabi/13.2.1/include','/usr/lib/gcc/arm-none-eabi/13.2.1/include-fixed',fs.realpathSync('/usr/lib/arm-none-eabi/include')];
const cwd=process.cwd();const abs=p=>path.resolve(cwd,p);
const mount=new Map();const add=p=>{p=abs(p);if(!mount.has(p)&&fs.existsSync(p)&&fs.statSync(p).isFile())mount.set(p,fs.readFileSync(p));return mount.has(p)};
const addTree=d=>{for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,e.name);if(e.isDirectory())addTree(p);else add(p)}};
const outs=[];let stdin=null;
const incDirs=[cwd];for(let i=0;i<argv.length;i++)if(argv[i]==='-I')incDirs.push(abs(argv[i+1]));else if(argv[i].startsWith('-I')&&argv[i].length>2)incDirs.push(abs(argv[i].slice(2)));
function scan(text,from){for(const m of text.matchAll(/^\s*\.(include|incbin)\s+"([^"]+)"/gm)){for(const d of [from,...incDirs]){const p=path.resolve(d,m[2]);if(mount.has(p))break;if(add(p)){if(m[1]==='include')scan(mount.get(p).toString('latin1'),path.dirname(p));break}}}}
for(let i=0;i<argv.length;i++){const a=argv[i];
 if(a==='-o'){outs.push(abs(argv[++i]));continue}
 if(a.startsWith('-Map=')){outs.push(abs(a.slice(5)));continue}
 if(a==='-Map'){outs.push(abs(argv[++i]));continue}
 if(a==='-T'||a==='-I'||a==='-L'){if(a==='-T')add(argv[i+1]);i++;continue}
 if(a==='-'){stdin=fs.readFileSync(0);continue}
 if(!a.startsWith('-'))add(a);
}
if(tool==='as'&&!stdin&&!argv.some((a,i)=>!a.startsWith('-')&&!['-o','-I','--defsym','-mcpu'].includes(argv[i-1])&&!a.includes('=')))stdin=fs.readFileSync(0);
if(tool==='as'){for(const [p,b] of [...mount])scan(b.toString('latin1'),path.dirname(p));if(stdin)scan(stdin.toString('latin1'),cwd);}
if(tool==='ld'){addTree(cwd);const L=[];for(let i=0;i<argv.length;i++){if(argv[i]==='-L')L.push(abs(argv[i+1].replace(/"/g,'')));else if(argv[i].startsWith('-L')&&argv[i].length>2)L.push(abs(argv[i].slice(2).replace(/"/g,'')))}
 for(const a of argv)if(a.startsWith('-l'))for(const d of L)if(add(path.join(d,'lib'+a.slice(2)+'.a')))break;}
if(tool==='objcopy'){const pos=argv.filter((a,i)=>!a.startsWith('-')&&!['-O','-I','-B','-j','-R'].includes(argv[i-1]));if(pos.length>1)outs.push(abs(pos[pos.length-1]));}
let runArgv=argv;let cppOut=null;
if(tool==='cpp'){const dirs=new Set();const user=[];let input=null;
 for(let i=0;i<argv.length;i++){const a=argv[i];
  if(a==='-I'||a==='-iquote'||a==='-isystem'){dirs.add(abs(argv[i+1]));user.push(a,argv[++i]);continue}
  if(/^-(I|iquote)./.test(a)){dirs.add(abs(a.replace(/^-(I|iquote)/,'')));user.push(a);continue}
  if(a==='-o'){cppOut=abs(argv[++i]);continue}
  if(a==='-'){stdin=stdin||fs.readFileSync(0);input='-';continue}
  if(!a.startsWith('-')){input=a;dirs.add(path.dirname(abs(a)));user.push(a);continue}
  user.push(a)}
 if(!input&&!stdin)stdin=fs.readFileSync(0);
 for(const d of [...dirs,...SYS])if(fs.existsSync(d))addTree(d);
 if(stdin){mount.set(cwd+'/<stdin>',stdin);user.push('<stdin>')}
 outs.length=0;outs.push(cwd+'/<cpp-out>');
 runArgv=['-E','-quiet','-D__USES_INITFINI__','-nostdinc',...SYS.flatMap(d=>['-isystem',d]),...user,'-mcpu=arm7tdmi','-mfloat-abi=soft','-marm','-mlibarch=armv4t','-march=armv4t','-o',cwd+'/<cpp-out>'];
 stdin=null}
const wasmBinary=fs.readFileSync(W+glue+'.wasm');const factory=(await import(W+glue+'.mjs')).default;
let log='',code=null;const print=m=>{log+=m+'\n'};
const args={wasmBinary,noInitialRun:true,print,printErr:print,quit:(s,e)=>{code=s;throw e??new Error('exit')},onExit:s=>{code=s}};
if(stdin){let k=0;args.stdin=()=>k<stdin.length?stdin[k++]:null}
const mod=await factory(args);
const mk=d=>{let c='';for(const part of d.split('/').filter(Boolean)){c+='/'+part;try{mod.FS.mkdir(c)}catch{}}};
for(const [p,b] of mount){mk(path.dirname(p));mod.FS.writeFile(p,new Uint8Array(b))}
mk(cwd);for(const o of outs)mk(path.dirname(o));mod.FS.chdir(cwd);
try{mod.callMain(runArgv)}catch(e){if(code==null)code=e?.status??1}
if(code==null)code=0;
process.stderr.write(log);
if(code===0&&tool==='cpp'){const b=mod.FS.readFile(outs[0]);if(cppOut)fs.writeFileSync(cppOut,b);else{let o=0;const B=Buffer.from(b);while(o<B.length){try{o+=fs.writeSync(1,B,o)}catch(e){if(e.code!=='EAGAIN')throw e}}}process.exit(0)}
if(code===0)for(const o of outs){try{fs.writeFileSync(o,mod.FS.readFile(o))}catch{process.stderr.write('missing output '+o+'\n');code=1}}
process.exit(code);
