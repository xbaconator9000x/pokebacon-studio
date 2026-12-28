import {customCampaignBuildProblem} from '../source-intro-pokemon.js';
import { Make } from './make.js';
import {exactCheckpointKey,saveExactCheckpoint,loadExactCheckpoint} from './checkpoint-cache.js';
import {reviewedGeneratedMake,reviewedMapVersionRecipe,reviewedIncFind,literalSed,reviewedExactShellForm} from './generated-shell.js';
import {reviewedLearnsetGenerator} from './learnset-generators.js';
import {reviewedExpansionGenerator} from './expansion-generators.js';
// Decomp build worker: builds a pret-style decomp project in the browser with every tool
// in WebAssembly. make.js reads the project's Makefile; recipes run through a small shell.
// Project files come from the page; the toolchain (compiler, binutils, helper tools,
// C library headers and archives) is fetched from TOOLCHAIN and cached by the browser.
const enc = new TextEncoder(), dec = new TextDecoder();
let TOOLCHAIN = './toolchain/', projectKey = 'default';
let reviewedNativeTools=null;
const sysFiles = new Map(); // '/toolchain/...' -> bytes
const files = new Map();       // project-relative path -> Uint8Array (written or fetched)
const version = new Map();     // path -> change counter (bumped only when bytes differ)
let curReads = null;           // Set of paths read by the step being run
const same = (a, b) => { if (!a || !b || a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; };
const missing = new Set();
const projSet = new Set();
const stats = { fetched: 0, fetchedBytes: 0, byTool: {} };

function norm(p) {
  const out = [];
  for (const part of p.split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') out.pop(); else out.push(part);
  }
  return out.join('/');
}
function readFile(rel) {
  rel = norm(rel);
  if (curReads && !curReads.has(rel)) curReads.set(rel, version.get(rel) || 0);
  if (files.has(rel)) return files.get(rel);
  return null;
}
const unsaved = new Set();
const mtimes = new Map(); let clock = 1;
// Target-scoped first-mutation journal. The worker stores immutable byte buffers;
// WASI writes copy buffers before mutation, so snapshots can retain references.
const targetFrames=[];
let checkpointRecording=false,checkpointTainted=null,exactToolBytes=null,exactToolsSealed=false,exactToolSize=0;
function checkpointTaint(reason){if(checkpointRecording&&!checkpointTainted)checkpointTainted=reason;}
function beginTarget(){const frame=new Map();targetFrames.push(frame);return frame;}
function rememberPath(p){if(!targetFrames.length)checkpointTaint('out-of-target write: '+p);for(const frame of targetFrames)if(!frame.has(p))frame.set(p,{bytes:files.get(p),mtime:mtimes.get(p),version:version.get(p),unsaved:unsaved.has(p),missing:missing.has(p)});}
function finishTarget(frame,commit){if(targetFrames.at(-1)!==frame)throw Error('Unbalanced build target journal');targetFrames.pop();if(commit)return;const restore=(m,k,v)=>v===undefined?m.delete(k):m.set(k,v);const flag=(set,k,v)=>v?set.add(k):set.delete(k);for(const [p,v] of frame){restore(files,p,v.bytes);restore(mtimes,p,v.mtime);restore(version,p,v.version);flag(unsaved,p,v.unsaved);flag(missing,p,v.missing);}}
function writeFile(rel, bytes) { rel = norm(rel); rememberPath(rel); const old = files.get(rel); mtimes.set(rel, ++clock); unsaved.add(rel); missing.delete(rel); if (!same(old, bytes)) { version.set(rel, (version.get(rel) || 0) + 1); } files.set(rel, bytes); if (curWrites) curWrites.add(rel); }
function deleteFile(rel){rel=norm(rel);rememberPath(rel);files.delete(rel);mtimes.delete(rel);missing.add(rel);unsaved.add(rel);version.set(rel,(version.get(rel)||0)+1);if(curWrites)curWrites.add(rel);}

let curWrites = null;
function exists(rel) { return files.has(norm(rel)); }
function isDir(rel) {
  rel = norm(rel); if (!rel) return true;
  const pre = rel + '/';
  for (const k of files.keys()) if (k.startsWith(pre)) return true;
  return false;
}
function listUnder(prefixes) {
  const out = new Set();
  for (const k of files.keys()) if (prefixes.some(p => k.startsWith(p))) out.add(k);
  return out;
}

// ---------- WASI (preview1) for the helper tools ----------
const wasmCache = new Map();
async function loadWasm(name) {
  if (!wasmCache.has(name)) wasmCache.set(name, await WebAssembly.compile(await fetchTool(name + '.wasm')));
  return wasmCache.get(name);
}
class Exit { constructor(c) { this.code = c; } }
function runWasi(mod, argv, cwd, stdin) {
  let mem; const fds = new Map();
  let stdout = [], stderr = '';
  let stdinPos = 0;
  fds.set(3, { dir: true, path: '' });
  let nextFd = 4;
  const v = () => new DataView(mem.buffer), u8 = () => new Uint8Array(mem.buffer);
  const str = (p, l) => dec.decode(u8().slice(p, p + l));
  const resolve = p => norm((cwd ? cwd + '/' : '') + p);
  const args = argv.map(a => enc.encode(a + '\0'));
  const W = {
    args_sizes_get(c, s) { v().setUint32(c, args.length, true); v().setUint32(s, args.reduce((a, b) => a + b.length, 0), true); return 0; },
    args_get(pp, bp) { let o = bp; args.forEach((a, i) => { v().setUint32(pp + i * 4, o, true); u8().set(a, o); o += a.length; }); return 0; },
    environ_sizes_get(c, s) { v().setUint32(c, 0, true); v().setUint32(s, 0, true); return 0; },
    environ_get() { return 0; },
    clock_time_get(id, prec, out) { v().setBigUint64(out, BigInt(Math.round(performance.now() * 1e6)), true); return 0; },
    clock_res_get(id, out) { v().setBigUint64(out, 1000n, true); return 0; },
    random_get(p, l) { crypto.getRandomValues(u8().subarray(p, p + l)); return 0; },
    fd_prestat_get(fd, p) { if (fd !== 3) return 8; v().setUint8(p, 0); v().setUint32(p + 4, 1, true); return 0; },
    fd_prestat_dir_name(fd, p, l) { if (fd !== 3) return 8; u8()[p] = 47; return 0; },
    fd_fdstat_get(fd, p) {
      const f = fd <= 2 ? { tty: true } : fds.get(fd); if (!f) return 8;
      v().setUint8(p, f.dir ? 3 : fd <= 2 ? 2 : 4); v().setUint16(p + 2, 0, true);
      v().setBigUint64(p + 8, 0xffffffffn, true); v().setBigUint64(p + 16, 0xffffffffn, true); return 0;
    },
    fd_fdstat_set_flags() { return 0; },
    fd_filestat_get(fd, p) {
      const f = fds.get(fd); if (!f && fd > 2) return 8;
      const d = v(); for (let i = 0; i < 64; i += 8) d.setBigUint64(p + i, 0n, true);
      d.setUint8(p + 16, f?.dir ? 3 : fd <= 2 ? 2 : 4);
      d.setBigUint64(p + 32, BigInt(f && !f.dir ? f.data.length : 0), true); return 0;
    },
    path_filestat_get(fd, flags, pp, pl, out) {
      const rel = resolve(str(pp, pl)); const d = v();
      for (let i = 0; i < 64; i += 8) d.setBigUint64(out + i, 0n, true);
      if (exists(rel)) { d.setUint8(out + 16, 4); d.setBigUint64(out + 32, BigInt(readFile(rel)?.length || 0), true); return 0; }
      if (isDir(rel)) { d.setUint8(out + 16, 3); return 0; }
      return 44;
    },
    path_open(dirfd, df, pp, pl, oflags, rb, ri, fdflags, outfd) {
      const rel = resolve(str(pp, pl));
      const creat = oflags & 1, dir = oflags & 2, trunc = oflags & 8;
      const write = (rb & 64n) !== 0n;
      if (dir) { if (!isDir(rel)) return 54; fds.set(nextFd, { dir: true, path: rel }); v().setUint32(outfd, nextFd++, true); return 0; }
      let data = trunc ? null : readFile(rel);
      if (!data) { if (!creat && !trunc) return isDir(rel) ? 31 : 44; data = new Uint8Array(0); }
      const f = { path: rel, data: data, len: data.length, pos: 0, write, append: (fdflags & 1) !== 0, dirty: !!(creat || trunc) };
      if (write) f.data = new Uint8Array(Math.max(16, data.length)), f.data.set(data);
      fds.set(nextFd, f); v().setUint32(outfd, nextFd++, true); return 0;
    },
    fd_read(fd, iovs, n, outp) {
      let total = 0;
      for (let i = 0; i < n; i++) {
        const p = v().getUint32(iovs + i * 8, true), l = v().getUint32(iovs + i * 8 + 4, true);
        let chunk;
        if (fd === 0) { chunk = stdin ? stdin.subarray(stdinPos, stdinPos + l) : new Uint8Array(0); stdinPos += chunk.length; }
        else { const f = fds.get(fd); if (!f) return 8; chunk = f.data.subarray(f.pos, Math.min(f.len, f.pos + l)); f.pos += chunk.length; }
        u8().set(chunk, p); total += chunk.length; if (chunk.length < l) break;
      }
      v().setUint32(outp, total, true); return 0;
    },
    fd_pread(fd, iovs, n, off, outp) { const f = fds.get(fd); if (!f) return 8; const save = f.pos; f.pos = Number(off); const r = W.fd_read(fd, iovs, n, outp); f.pos = save; return r; },
    fd_write(fd, iovs, n, outp) {
      let total = 0;
      for (let i = 0; i < n; i++) {
        const p = v().getUint32(iovs + i * 8, true), l = v().getUint32(iovs + i * 8 + 4, true);
        const chunk = u8().slice(p, p + l);
        if (fd === 1) stdout.push(chunk);
        else if (fd === 2) stderr += dec.decode(chunk);
        else {
          const f = fds.get(fd); if (!f) return 8;
          if (f.append) f.pos = f.len;
          const need = f.pos + l;
          if (need > f.data.length) { const nb = new Uint8Array(Math.max(need, f.data.length * 2)); nb.set(f.data.subarray(0, f.len)); f.data = nb; }
          f.data.set(chunk, f.pos); f.pos += l; f.len = Math.max(f.len, f.pos); f.dirty = true;
        }
        total += l;
      }
      v().setUint32(outp, total, true); return 0;
    },
    fd_seek(fd, off, whence, outp) {
      const f = fds.get(fd); if (!f || f.dir) return 70;
      const o = Number(off); f.pos = whence === 0 ? o : whence === 1 ? f.pos + o : f.len + o;
      v().setBigUint64(outp, BigInt(f.pos), true); return 0;
    },
    fd_tell(fd, outp) { const f = fds.get(fd); if (!f) return 8; v().setBigUint64(outp, BigInt(f.pos), true); return 0; },
    fd_close(fd) { const f = fds.get(fd); if (f && f.dirty) writeFile(f.path, f.data.slice(0, f.len)); fds.delete(fd); return 0; },
    fd_sync() { return 0; }, fd_datasync() { return 0; },
    fd_readdir() { return 52; },
    path_create_directory() { return 0; },
    path_unlink_file(fd, pp, pl) { const rel = resolve(str(pp, pl)); deleteFile(rel); return 0; },
    path_remove_directory() { return 0; },
    path_rename(fd, op, ol, nfd, np, nl) { const a = resolve(str(op, ol)), b = resolve(str(np, nl)); const d = readFile(a); if (!d) return 44; writeFile(b, d); deleteFile(a); return 0; },
    poll_oneoff() { return 52; }, sched_yield() { return 0; },
    proc_exit(c) { throw new Exit(c); },
  };
  const inst = new WebAssembly.Instance(mod, { wasi_snapshot_preview1: W });
  mem = inst.exports.memory;
  let code = 0;
  try { inst.exports._start(); } catch (e) { if (e instanceof Exit) code = e.code; else { stderr += '\n' + e; code = 134; } }
  for (const [fd, f] of fds) if (f.dirty) writeFile(f.path, f.data.slice(0, f.len));
  const outLen = stdout.reduce((a, b) => a + b.length, 0), out = new Uint8Array(outLen);
  let o = 0; for (const c of stdout) { out.set(c, o); o += c.length; }
  return { code, stdout: out, stderr };
}

// ---------- Emscripten binutils and cc1 ----------
const glueCache = new Map();
async function loadGlue(name) {
  if (!glueCache.has(name)) {
    const loadFactory=async()=>{if(!exactToolBytes)return (await import(new URL(name+'.mjs',TOOLCHAIN).href)).default;const b=await fetchTool(name+'.mjs'),url=URL.createObjectURL(new Blob([b],{type:'text/javascript'}));try{return (await import(url)).default;}finally{URL.revokeObjectURL(url);}};
    const [factory, module] = await Promise.all([loadFactory(),fetchTool(name + '.wasm').then(b => WebAssembly.compile(b))]);
    glueCache.set(name, { factory, module });
  }
  return glueCache.get(name);
}
const SYS_PREFIX = '/usr/';
let emBroad = false;
async function runEm(name, argv, cwd, mounts, outputs, stdin) {
  const { factory, module } = await loadGlue(name);
  let log = '', out = '', code = null;
  const mod = await factory({
    noInitialRun: true, print: m => out += m + '\n', printErr: m => log += m + '\n',
    quit: (s, e) => { code = s; throw e ?? new Error('exit'); }, onExit: s => { code = s; },
    instantiateWasm: (imports, cb) => { WebAssembly.instantiate(module, imports).then(i => cb(i)); return {}; },
  });
  const FS = mod.FS;
  const mk = d => { let c = ''; for (const p of d.split('/').filter(Boolean)) { c += '/' + p; try { FS.mkdir(c); } catch { } } };
  const P = '/proj';
  for (const m of mounts) {
    if (curReads && !m.startsWith('/') && !emBroad && !curReads.has(m)) curReads.set(m, version.get(m) || 0);
    const b = m.startsWith('/') ? sysFiles.get(m) : files.get(m);
    if (!b) continue;
    const d = m.startsWith('/') ? m : P + '/' + m; mk(d.slice(0, d.lastIndexOf('/'))); FS.writeFile(d, b);
  }
  mk(P + '/' + cwd); for (const o of outputs) { const d = P + '/' + norm(cwd + '/' + o); mk(d.slice(0, d.lastIndexOf('/'))); }
  if (stdin) { mk(P + '/.stdin'); FS.writeFile(P + '/.stdin/in', stdin); }
  FS.chdir(P + (cwd ? '/' + cwd : ''));
  try { mod.callMain(argv); } catch (e) { if (code == null) code = e?.status ?? 1; }
  if (code == null) code = 0;
  const res = {};
  if (code === 0) for (const o of outputs) { const rel = norm(cwd + '/' + o); try { res[o] = FS.readFile(P + '/' + rel); writeFile(rel, res[o]); } catch { log += 'missing output ' + o + '\n'; code = 1; } }
  return { code, log, res, out };
}
const SYS_CPP = ['/toolchain/sysinclude'];
// Broad mounts cover the normal source/include directories, but literal
// quoted includes can cross into other project directories (e.g. ../test).
// Follow only existing virtual project paths, never a host or an absolute
// path; preserve the compiler's actual include search order and diagnostics.
function addCppLiteralIncludes(input, cwd, dirs, mounts, stdin) {
  const seen = new Set(), search = [...dirs];
  const resolve = (base, rel) => {
    if (rel.startsWith('/') || rel.includes('\\') || rel.includes('\0')) return null;
    const parts = base.split('/').filter(Boolean);
    for (const p of rel.split('/')) {
      if (!p || p === '.') continue;
      if (p === '..') { if (!parts.length) return null; parts.pop(); }
      else parts.push(p);
    }
    return parts.join('/');
  };
  const scan=(name,bytes,base)=>{
    if (!bytes || seen.has(name)) return;
    seen.add(name);
    if (seen.size > 10000) throw Error('CPP literal include inventory limit');
    for (const m of dec.decode(bytes).matchAll(/^\s*#\s*include\s*(["<])([^">\r\n]+)[">]/gm)) {
      const candidates = m[1] === '"' ? [base, ...search] : search;
      for (const dir of candidates) {
        const p = resolve(dir, m[2]); if (!p || !exists(p)) continue;
        mounts.add(p); scan(p, readFile(p), p.includes('/') ? p.slice(0,p.lastIndexOf('/')) : ''); break;
      }
    }
  };
  if (input === '-') scan('<stdin>', stdin, cwd);
  else if (input) { const p=norm(cwd+'/'+input);scan(p,readFile(p),p.includes('/')?p.slice(0,p.lastIndexOf('/')):''); }
}

function scanAsIncludes(text, cwd, incDirs, mounts, depth = 0) {
  if (depth > 20) return;
  for (const m of text.matchAll(/^\s*\.(include|incbin)\s+"([^"]+)"/gm)) {
    for (const d of [cwd, ...incDirs]) {
      const p = norm(d + '/' + m[2]);
      if (mounts.has(p)) break;
      if (exists(p)) { mounts.add(p); if (m[1] === 'include') { const b = readFile(p); if (b) scanAsIncludes(dec.decode(b), p.slice(0, p.lastIndexOf('/')), incDirs, mounts, depth + 1); } break; }
    }
  }
}

// ---------- tiny shell for recipe lines ----------
function tokenize(s) {
  const toks = []; let cur = null, i = 0;
  const push = () => { if (cur !== null) toks.push(cur); cur = null; };
  while (i < s.length) {
    const c = s[i];
    if (c === ' ' || c === '\t') { push(); i++; continue; }
    if (s.startsWith('&&', i)) { push(); toks.push({ op: '&&' }); i += 2; continue; }
    if (s.startsWith('<(', i)) { push(); let depth = 1, j = i + 2; while (j < s.length && depth) { if (s[j] === '(') depth++; else if (s[j] === ')') depth--; j++; } toks.push({ proc: s.slice(i + 2, j - 1) }); i = j; continue; }
    if (s.startsWith('>>', i)) { push(); toks.push({ op: '>>' }); i += 2; continue; }
    if (c === '>') { push(); toks.push({ op: '>' }); i++; continue; }
    if (c === '<') { push(); toks.push({ op: '<' }); i++; continue; }
    if (c === '|') { push(); toks.push({ op: '|' }); i++; continue; }
    if (c === '"' || c === "'") { const j = s.indexOf(c, i + 1); cur = (cur ?? '') + s.slice(i + 1, j); i = j + 1; continue; }
    cur = (cur ?? '') + c; i++;
  }
  push(); return toks;
}
// JavaScript port of pret's tools/cpp-toplevel-only.awk: keep only lines from the top-level file.
function cppToplevelOnly(text) {
  const lines = text.split('\n'); if (lines[lines.length - 1] === '') lines.pop();
  const out = []; const first = (lines.shift() || '').trim().split(/\s+/); const top = first[2]; let at = false;
  for (const l of lines) {
    if (l.startsWith('#')) { if (at) out.push(''); const f = l.trim().split(/\s+/); at = f[1] !== '0' && f[1] !== undefined && f[2] === top; }
    else if (at) out.push(l);
  }
  return out.length ? out.join('\n') + '\n' : '';
}
function echoE(s) { return s.replace(/\\n/g, '\n').replace(/\\t/g, '\t'); }
function concat(list) { const n = list.reduce((a, b) => a + b.length, 0), o = new Uint8Array(n); let k = 0; for (const b of list) { o.set(b, k); k += b.length; } return o; }

function arPack(members) {
  const syms = [];
  const names = Object.keys(members);
  const globals = n => {
    const obj=members[n],fail=msg=>{throw Error('ar: '+n+': '+msg);};
    if(!(obj instanceof Uint8Array)||obj.length<52||obj[0]!==127||obj[1]!==69||obj[2]!==76||obj[3]!==70||obj[4]!==1||obj[5]!==1||obj[6]!==1)fail('expected little-endian ELF32 object');
    const dv=new DataView(obj.buffer,obj.byteOffset,obj.byteLength),out=[];
    if(dv.getUint16(16,true)!==1)fail('expected relocatable ELF');
    const shoff=dv.getUint32(0x20,true),shentsize=dv.getUint16(0x2e,true),shnum=dv.getUint16(0x30,true),range=(o,n)=>Number.isSafeInteger(o)&&Number.isSafeInteger(n)&&o>=0&&n>=0&&o+n<=obj.length;
    if(!shnum||shentsize<40||!range(shoff,shentsize*shnum))fail('invalid section table');
    for(let i=0;i<shnum;i++){
      const sh=shoff+i*shentsize;if(dv.getUint32(sh+4,true)!==2)continue;
      const so=dv.getUint32(sh+16,true),ss=dv.getUint32(sh+20,true),link=dv.getUint32(sh+24,true),ent=dv.getUint32(sh+36,true);
      if(ent<16||ss%ent||!range(so,ss)||link>=shnum)fail('invalid symbol table');
      const st=shoff+link*shentsize,str=dv.getUint32(st+16,true),size=dv.getUint32(st+20,true);
      if(dv.getUint32(st+4,true)!==3||!range(str,size))fail('invalid symbol strings');
      for(let k=0;k<ss/ent;k++){
        const at=so+k*ent,nm=dv.getUint32(at,true),info=obj[at+12],shndx=dv.getUint16(at+14,true),bind=info>>4;
        if((bind===1||bind===2)&&shndx!==0&&nm){if(nm>=size)fail('invalid symbol name offset');let e=str+nm;while(e<str+size&&obj[e])e++;if(e===str+size)fail('unterminated symbol name');out.push(dec.decode(obj.subarray(str+nm,e)));}
      }
    }
    return out;
  };
  names.forEach((n, i) => globals(n).forEach(s => syms.push([s, i])));
  const hdr = (name, size) => enc.encode(name.padEnd(16) + '0'.padEnd(12) + '0'.padEnd(6) + '0'.padEnd(6) + '644'.padEnd(8) + String(size).padEnd(10) + '`\n');
  const blob = enc.encode(syms.map(s => s[0]).join('\0') + (syms.length ? '\0' : ''));
  let idxLen = 4 + syms.length * 4 + blob.length; if (idxLen & 1) idxLen++;
  const arName = {}; let longStr = '';
  for (const n of names) { if (n.length < 16) arName[n] = n + '/'; else { arName[n] = '/' + longStr.length; longStr += n + '/\n'; } }
  const longTab = enc.encode(longStr);
  let pos = 8 + 60 + idxLen + (longTab.length ? 60 + longTab.length + (longTab.length & 1) : 0); const offs = [];
  for (const n of names) { offs.push(pos); pos += 60 + members[n].length + (members[n].length & 1); }
  const idx = new Uint8Array(idxLen), dv = new DataView(idx.buffer);
  dv.setUint32(0, syms.length); syms.forEach((s, i) => dv.setUint32(4 + i * 4, offs[s[1]])); idx.set(blob, 4 + syms.length * 4);
  const parts = [enc.encode('!<arch>\n'), hdr('/', idxLen), idx];
  if (longTab.length) { parts.push(hdr('//', longTab.length), longTab); if (longTab.length & 1) parts.push(enc.encode('\n')); }
  for (const n of names) { parts.push(hdr(arName[n], members[n].length), members[n]); if (members[n].length & 1) parts.push(enc.encode('\n')); }
  return concat(parts);
}

const WASI_TOOLS = { GFX: 'gbagfx', AIF: 'aif2pcm', MID: 'mid2agb', MAPJSON: 'mapjson', JSONPROC: 'jsonproc', FIX: 'gbafix', PREPROC: 'preproc', RAMSCRGEN: 'ramscrgen', SMOL: 'compresSmol', SMOLTM: 'compresSmolTilemap' };
// The reviewed upstream compresSmol directory has two distinct executables.
const sourceToolDirectory=tool=>tool==='compresSmolTilemap'?'compresSmol':tool;
function helperForPath(path){const m=/^(?:\.\/)?(?:.*\/)?tools\/([\w-]+)\/([\w-]+?)(?:\.exe)?$/.exec(path);return m&&sourceToolDirectory(m[2])===m[1]?m[2]:null;}
async function runSelectedHelper(tool,args,cwd,stdin){
  if(tool==='mid2agb'&&chosenFingerprints.mid2agb==='7ad556074eeabc95'){
    const failure=stderr=>({code:1,stdout:new Uint8Array(0),stderr});
    if(chosen.mid2agb!=='expansion-1.17.2')return failure('Reviewed Emerald Expansion mid2agb is required for symbolic voice groups.');
    const input=norm(cwd+'/'+(args[0]||'')),output=norm(cwd+'/'+(args[1]||''));
    if(args.length<2||!input.endsWith('.mid')||!output.endsWith('.s')||input===output||sources.has(output))return failure('Unsupported reviewed mid2agb invocation');
    const battle=readFile('include/config/battle.h'),general=readFile('include/config/general.h');
    // The exact helper compiles the low-health beep count from these headers.
    // Never silently use a stale compiled configuration.
    if(!battle||!general||await hexSha(battle)!=='7600c4622f7d154aef50f74bb8fd20fbd5aa84a928557fa1feadd14bda34861a'||await hexSha(general)!=='270073678c6849e9d16816bc6dcaecdd1124988353a1e7d0dc2552e13e187fd5')return failure('Reviewed mid2agb configuration differs; rebuild its exact helper.');
    const invalidate=()=>deleteFile(output);if(!readFile(input)?.length){invalidate();return failure('mid2agb: missing input');}
    const before=mtimes.get(output);let result;
    try{result=runWasi(await toolModule(tool),[tool,...args],cwd,stdin);}catch(error){invalidate();throw error;}
    if(result.code){invalidate();return result;}
    if(!readFile(output)?.length||mtimes.get(output)===before){invalidate();return failure('mid2agb: no fresh output');}
    return result;
  }
  if(tool!=='compresSmol'&&tool!=='compresSmolTilemap')return runWasi(await toolModule(tool),[tool,...args],cwd,stdin);
  const failure=stderr=>({code:1,stdout:new Uint8Array(0),stderr});
  // The native image compressor can exit 0 after reporting missing input or
  // failing to write output. A stale asset must not satisfy a successful step.
  const tilemap=tool==='compresSmolTilemap';
  if(tilemap?args.length!==2:(!['-w','-d'].includes(args[0])||args.length<3))return failure('Unsupported '+tool+' invocation');
  const input=norm(cwd+'/'+args[tilemap?0:1]),output=norm(cwd+'/'+args[tilemap?1:2]);
  if(input===output||sources.has(output))return failure(tool+': output must be a separate generated asset');
  // Invalidate failed/generated output in the virtual build cache as well, so
  // another build cannot accept a half-written or obsolete compressed asset.
  const invalidate=()=>deleteFile(output);
  if(!readFile(input)?.length){invalidate();return failure(tool+': missing or invalid input '+input);}
  const before=mtimes.get(output);
  let result;try{result=runWasi(await toolModule(tool),[tool,...args],cwd,stdin);}catch(error){invalidate();throw error;}
  if(result.code){invalidate();return result;}
  if(!readFile(output)?.length||mtimes.get(output)===before){invalidate();return failure(tool+': no fresh output '+output);}
  return result;
}

async function runStage(argv, cwd, stdin) {
  const [cmd, ...a] = argv;
  const t0 = performance.now();
  const done = (r, tool) => { const s = stats.byTool[tool] ??= { n: 0, ms: 0 }; s.n++; s.ms += performance.now() - t0; return r; };
  if (WASI_TOOLS[cmd]) return done(await runSelectedHelper(WASI_TOOLS[cmd],a,cwd,stdin),cmd);
  const tool=helperForPath(cmd);
  if(tool)return done(await runSelectedHelper(tool,a,cwd,stdin),tool);
  if(cmd==='python3'){try{if(await reviewedLearnsetGenerator(a,p=>readFile(cwd+'/'+p),(p,b)=>writeFile(cwd+'/'+p,b),()=>[...files.keys()].filter(p=>!cwd||p.startsWith(cwd+'/')).map(p=>cwd?p.slice(cwd.length+1):p),p=>{const b=readFile(cwd+'/'+p);if(!b)throw Error('Missing touched script '+p);writeFile(cwd+'/'+p,b);}))return done({code:0,stdout:new Uint8Array(0),stderr:''},'reviewed-generator');}catch(e){return {code:1,stdout:new Uint8Array(0),stderr:e.message};}}
  if(cmd==='python3'&&a.length===1){try{if(await reviewedExpansionGenerator(a[0],p=>readFile(cwd+'/'+p),(p,b)=>writeFile(cwd+'/'+p,b)))return done({code:0,stdout:new Uint8Array(0),stderr:''},'reviewed-generator');}catch(e){return {code:1,stdout:new Uint8Array(0),stderr:e.message};}}
  if (cmd === 'cat') {
    const parts = a.map(x => x === '-' ? stdin : x.startsWith('\u0000proc:') ? enc.encode(x.slice(6)) : readFile(cwd + '/' + x));
    if (parts.some(p => !p)) return { code: 1, stdout: new Uint8Array(0), stderr: 'cat: missing input' };
    return done({ code: 0, stdout: concat(parts), stderr: '' }, 'cat');
  }
  if (cmd === 'echo') { const e = a[0] === '-e'; const t = (e ? a.slice(1) : a).join(' '); return { code: 0, stdout: enc.encode((e ? echoE(t) : t) + '\n'), stderr: '' }; }
  if (cmd === ':' || cmd === 'true') return { code: 0, stdout: new Uint8Array(0), stderr: '' };
  if (cmd === 'mkdir' || cmd === 'touch' && false) return { code: 0, stdout: new Uint8Array(0), stderr: '' };
  if (cmd === 'awk' && a[0] === '-f' && /cpp-toplevel-only\.awk$/.test(a[1])) return { code: 0, stdout: enc.encode(cppToplevelOnly(dec.decode(stdin || new Uint8Array(0)))), stderr: '' };
  if (cmd === 'grep') {
    let inv = false, pat = null; const srcs = [];
    for (const x of a) { if (/^-[vE]+$/.test(x)) { if (x.includes('v')) inv = true; continue; } if (pat == null) pat = x; else srcs.push(x); }
    const re = new RegExp(pat.replace(/\\([(){}|+?])/g, '$1')); // basic and extended patterns used in pret recipes
    const text = srcs.length ? srcs.map(f => dec.decode(readFile(cwd + '/' + f) || new Uint8Array(0))).join('') : dec.decode(stdin || new Uint8Array(0));
    const lines = text.split('\n'); if (lines[lines.length - 1] === '') lines.pop();
    const keep = lines.filter(l => re.test(l) !== inv);
    return { code: keep.length ? 0 : 1, stdout: enc.encode(keep.map(l => l + '\n').join('')), stderr: '' };
  }
  if (cmd === 'sort') { const lines = dec.decode(stdin || new Uint8Array(0)).split('\n').filter((l, i, all) => i < all.length - 1 || l); let out = lines.sort(); if (a.includes('-u')) out = [...new Set(out)]; return { code: 0, stdout: enc.encode(out.map(l => l + '\n').join('')), stderr: '' }; }
  if (cmd === 'dd') { const o = Object.fromEntries(a.map(x => x.split('='))); if (o.if !== '/dev/zero') return { code: 1, stdout: new Uint8Array(0), stderr: 'dd: only if=/dev/zero is supported' }; const n = Number(o.bs || 512) * Number(o.count || 0); return { code: 0, stdout: new Uint8Array(n), stderr: '' }; }
  if (cmd === 'rm') { for (const x of a) if (!x.startsWith('-')) { const p = norm(cwd + '/' + x); deleteFile(p); } return { code: 0, stdout: new Uint8Array(0), stderr: '' }; }
  if (cmd === 'cp') { const d = readFile(cwd + '/' + a[0]); if (!d) return { code: 1, stderr: 'cp: missing ' + a[0], stdout: new Uint8Array(0) }; writeFile(cwd + '/' + a[1], d.slice()); return { code: 0, stdout: new Uint8Array(0), stderr: '' }; }
  if (cmd === 'head' && a[0] === '-c' && a[2] === '/dev/zero') return { code: 0, stdout: new Uint8Array(Number(a[1])), stderr: '' };
  if (cmd === 'sed') { try{if(a.length<1||a.length>2)throw Error('Unsupported sed arguments');const bytes=a.length===2?readFile(cwd+'/'+a[1]):stdin;if(!bytes)throw Error('sed: missing input');return {code:0,stdout:enc.encode(literalSed(a[0],dec.decode(bytes))),stderr:''};}catch(e){return {code:1,stdout:new Uint8Array(0),stderr:e.message};} }
  if(cmd==='arm-none-eabi-ar'){
    try{if(a.length<3||!/^[-]?[rcsD]+$/.test(a[0])||!a[0].includes('r'))throw Error('ar: unsupported archive invocation');const out=norm(cwd+'/'+a[1]),members=Object.create(null);if(!out||sources.has(out))throw Error('ar: archive output overlaps source');
    for(const o of a.slice(2)){const p=norm(cwd+'/'+o),name=p.split('/').at(-1);if(p===out||!/^[-.A-Za-z0-9_]+$/.test(name)||Object.hasOwn(members,name))throw Error('ar: invalid or duplicate archive member '+o);const b=readFile(p);if(!b)throw Error('ar: missing member '+o);members[name]=b;}
    const bytes=arPack(members);writeFile(out,bytes);return done({code:0,stdout:new Uint8Array(0),stderr:''},'ar');}catch(e){return{code:1,stdout:new Uint8Array(0),stderr:e.message};}
  }
  if (cmd === 'CPP') {
    const user = [], dirs = new Set(); let input = null;
    for (let i = 0; i < a.length; i++) {
      const x = a[i];
      // dependency output and -x are driver options; the build does not use the .d files
      if (x === '-MQ' || x === '-MF' || x === '-MT' || x === '-x') { i++; continue; }
      if (x === '-MMD' || x === '-MD' || x === '-MP' || x === '-M' || x === '-MM') continue;
      if (x === '-I' || x === '-iquote') { dirs.add(norm(cwd + '/' + a[i + 1])); user.push(x, a[++i]); continue; }
      if (x === '-') { input = '-'; continue; }
      if (!x.startsWith('-')) { input = x; const f = norm(cwd + '/' + x); if (f.includes('/')) dirs.add(f.replace(/\/[^/]*$/, '')); user.push(x); continue; }
      user.push(x);
    }
    const mounts = listUnder([...dirs].map(d => d ? d + '/' : ''));
    for (const s of sysFiles.keys()) if (SYS_CPP.some(d => s.startsWith(d + '/'))) mounts.add(s);
    if (input && input !== '-') mounts.add(norm(cwd + '/' + input));
    addCppLiteralIncludes(input, cwd, dirs, mounts, stdin);
    if (input === '-') user.push('/proj/.stdin/in');
    emBroad = true;
    const r = await runEm('cc1-arm', ['-E', '-quiet', '-D__USES_INITFINI__', '-nostdinc', ...SYS_CPP.flatMap(d => ['-isystem', d]), ...user, '-mcpu=arm7tdmi', '-mfloat-abi=soft', '-marm', '-mlibarch=armv4t', '-march=armv4t', '-o', '.cpp-out'], cwd, mounts, ['.cpp-out'], input === '-' ? stdin : null);
    emBroad = false;
    if (r.code === 0 && curReads) {
      const t = dec.decode(r.res['.cpp-out']);
      for (const m of t.matchAll(/^# \d+ "([^"]+)"/gm)) { let p = m[1]; if (p.startsWith('/proj/')) p = p.slice(6); else if (p.startsWith('/') || p.startsWith('<')) continue; else p = norm(cwd + '/' + p); if (exists(p) && !curReads.has(p)) curReads.set(p, version.get(p) || 0); }
      if (input && input !== '-') { const q = norm(cwd + '/' + input); if (!curReads.has(q)) curReads.set(q, version.get(q) || 0); }
    }
    return done({ code: r.code, stdout: r.res['.cpp-out'] || new Uint8Array(0), stderr: r.log }, 'CPP');
  }
  if (cmd === 'CC1') {
    const opts = ['-quiet', '-fpreprocessed']; let out = '-';
    for (let i = 0; i < a.length; i++) { if (a[i] === '-o') { out = a[++i]; continue; } if (a[i] === '-') continue; opts.push(a[i]); }
    const r = await runEm('cc1-arm', [...opts, '/proj/.stdin/in', '-o', '.cc1-out'], cwd, new Set(), ['.cc1-out'], stdin);
    return done({ code: r.code, stdout: r.res['.cc1-out'] || new Uint8Array(0), stderr: r.log }, 'CC1');
  }
  if (cmd === 'AS') {
    const args = [], incDirs = [cwd]; let out = null, input = null;
    for (let i = 0; i < a.length; i++) {
      const x = a[i];
      if (x === '-o') { out = a[++i]; continue; }
      if (x === '-I') { incDirs.push(norm(cwd + '/' + a[i + 1])); args.push(x, a[++i]); continue; }
      if (x === '--defsym') { args.push(x, a[++i]); continue; }
      if (x === '-') { input = '-'; continue; }
      if (!x.startsWith('-')) { input = x; args.push(x); continue; }
      args.push(x);
    }
    const mounts = new Set();
    let text;
    if (input && input !== '-') { mounts.add(norm(cwd + '/' + input)); text = readFile(cwd + '/' + input); } else { text = stdin; args.push('/proj/.stdin/in'); }
    scanAsIncludes(dec.decode(text || new Uint8Array(0)), cwd, incDirs, mounts);
    const r = await runEm('arm-none-eabi-as', [...args, '-o', out], cwd, mounts, [out], input && input !== '-' ? null : stdin);
    return done({ code: r.code, stdout: new Uint8Array(0), stderr: r.log }, 'AS');
  }
  if (cmd === 'LD') {
    const outs = [], mounts = new Set(), L = [];
    for (let i = 0; i < a.length; i++) {
      if (a[i] === '-o') outs.push(a[i + 1]);
      if (a[i] === '-Map') outs.push(a[i + 1]);
      if (a[i] === '-L') L.push(a[i + 1]); else if (a[i].startsWith('-L') && a[i].length > 2) L.push(a[i].slice(2));
    }
    for (const k of listUnder([cwd + '/'])) mounts.add(k);
    for (const x of a) if (!x.startsWith('-') && !x.startsWith('/')) { const p = norm(cwd + '/' + x); if (exists(p)) mounts.add(p); }
    for (const x of a) if (x.startsWith('-l')) {
      for (const d of L) {
        const lib = 'lib' + x.slice(2) + '.a';
        if (d.startsWith('/')) { const p = norm(d) ; const full = '/' + p + '/' + lib; if (sysFiles.has(full)) { mounts.add(full); break; } }
        else { const p = norm(cwd + '/' + d + '/' + lib); if (exists(p)) { mounts.add(p); break; } }
      }
    }
    const r = await runEm('arm-none-eabi-ld', a, cwd, mounts, outs, null);
    return done({ code: r.code, stdout: enc.encode(r.out), stderr: r.log }, 'LD');
  }
  if (cmd === 'OBJCOPY') {
    // input and output are the last two plain arguments (options like --pad-to take values)
    const pos = a.filter((x, i) => !x.startsWith('-') && !/^(-O|-I|-B|-j|-R|--gap-fill|--pad-to|--set-section-flags|--change-section-address)$/.test(a[i - 1] || '')).slice(-2);
    const r = await runEm('arm-none-eabi-objcopy', a, cwd, new Set([norm(cwd + '/' + pos[0])]), [pos[1]], null);
    return done({ code: r.code, stdout: new Uint8Array(0), stderr: r.log }, 'OBJCOPY');
  }
  return { code: 127, stdout: new Uint8Array(0), stderr: 'unknown command ' + cmd };
}

async function runLine(cmd, cwd0) {
  const mapVersion=reviewedMapVersionRecipe(cmd);if(mapVersion){const name=norm(cwd0+'/.map_version'),bytes=enc.encode(mapVersion+'\n');if(!same(readFile(name),bytes))writeFile(name,bytes);return {code:0,log:''};}
  let cwd = cwd0;
  const toks = tokenize(cmd);
  const lists = [[]]; for (const t of toks) { if (t.op === '&&') lists.push([]); else lists[lists.length - 1].push(t); }
  let log = '';
  for (const list of lists) {
    if (list[0] === 'cd') { cwd = norm(cwd + '/' + list[1]); continue; }
    const stages = [[]]; for (const t of list) { if (t.op === '|') stages.push([]); else stages[stages.length - 1].push(t); }
    let data = null, last = null;
    for (const st of stages) {
      const argv = []; let redir = null, inputRedirect = null;
      for (let i = 0; i < st.length; i++) {
        const t = st[i];
        if (t.op === '>' || t.op === '>>') { redir = { op: t.op, path: st[++i] }; continue; }
        if(t.op==='<'){inputRedirect=st[++i];if(typeof inputRedirect!=='string')return {code:1,log:'Missing input redirection file'};continue;}
        if (typeof t === 'string' && t.startsWith('>') && t.length > 1) { redir = { op: '>', path: t.slice(1) }; continue; }
        if (t.proc) { const pt = tokenize(t.proc); const ea = pt.slice(1).filter(x => x !== '-e'); argv.push('\u0000proc:' + echoE(ea.join(' ')) + '\n'); continue; }
        argv.push(t);
      }
      if(inputRedirect!==null){data=readFile(cwd+'/'+inputRedirect);if(!data)return {code:1,log:'Missing redirected input '+inputRedirect};}
      const r = await runStage(argv, cwd, data);
      log += r.stderr || '';
      // like sh, a pipeline's status is its last command's (grep -v with nothing left is still fine mid-pipe)
      if (r.code && (st === stages[stages.length - 1] || argv[0] !== 'grep')) { if (!(argv[0] === 'grep' && r.code === 1 && st === stages[stages.length - 1] && false)) return { code: r.code, log: log + `\n[stage failed: ${argv.join(' ').slice(0, 400)} (exit ${r.code})]` }; }
      data = r.stdout; last = r;
      if (redir) { const p = norm(cwd + '/' + redir.path); writeFile(p, redir.op === '>>' ? concat([readFile(p) || new Uint8Array(0), data]) : data); data = null; }
    }
  }
  return { code: 0, log };
}


// ---------- make host ----------
const PRINT_FILE = {
  'libgcc.a': '/toolchain/lib/libgcc.a', 'libnosys.a': '/toolchain/lib/libnosys.a', 'libc.a': '/toolchain/lib/libc.a',
};
let scanincMod = null; const makeLog = []; const preGoals = new Set();
let reviewedMapVersion = null;
// Make sees a reviewed WASI tool as an available executable prerequisite.
// No empty placeholder is ever written into the source or exported ROM.
const toolDependency=p=>{const rel=norm(p),tool=rel.startsWith('tools/')?helperForPath(rel):null;return !!tool&&Object.hasOwn(chosen,tool)&&!chosen[tool].endsWith(' (closest)');};
const host = {
  beginTarget, finishTarget, checkpointTaint,
  exists: p => files.has(norm(p))||toolDependency(p),
  mtime: p => { p = norm(p); if (mtimes.has(p)) return mtimes.get(p); return host.exists(p) ? 0 : undefined; },
  now: () => ++clock,
  list: () => files.keys(),
  readText: p => { const b = readFile(p); return b ? dec.decode(b) : null; },
  shell(cmd, cwd) {
    if(checkpointRecording&&!reviewedExactShellForm(cmd)){checkpointTaint('unhandled shell expression');makeLog.push('unreviewed exact $(shell '+cmd.slice(0,120)+')');return '';}
    if (/uname/.test(cmd)) return 'Linux';
    const pf = /-print-file-name=(\S+)/.exec(cmd); if (pf) return PRINT_FILE[pf[1]] || pf[1];
    if (/--print-prog-name=cc1/.test(cmd)) return 'cc1';
    const dn = /^\s*(dirname|basename)\s+(\S+)\s*$/.exec(cmd); if (dn) { const q = dn[2].replace(/\/+$/, ''); const k = q.lastIndexOf('/'); return dn[1] === 'dirname' ? (k > 0 ? q.slice(0, k) : k === 0 ? '/' : '.') : q.slice(k + 1); }
    if (/command -v sha1sum/.test(cmd)) return 'sha1sum';
    if (/^\s*mkdir\b/.test(cmd)) return '';
    if (/make_tools\.mk/.test(cmd)) return '';
    const mapVersion=reviewedGeneratedMake(cmd);if(mapVersion&&chosenFingerprints.mapjson==='49573b14697d3ec6'){reviewedMapVersion=mapVersion;return '';}
    const includes=reviewedIncFind(cmd,files.keys(),cwd);if(includes!==null)return includes;
    const romtest=/^\s*command -v (mgba-rom-test(?:-mac)?) 2>\/dev\/null \|\| echo tools\/mgba\/\1\s*$/.exec(cmd);if(romtest)return 'tools/mgba/'+romtest[1];
    if(/^\s*command -v mgba-rom-test-hydra 2>\/dev\/null \|\| echo tools\/mgba-rom-test-hydra\/mgba-rom-test-hydra\s*$/.test(cmd))return 'tools/mgba-rom-test-hydra/mgba-rom-test-hydra';
    const sub = /^\s*make\s+([\w./-]+)\s*(\|.*)?$/.exec(cmd); if (sub) { preGoals.add(sub[1]); return ''; }
    const cs = /^\s*cat\s+(\S+)\s*\|\s*sed\s+"s\/ \/(\w+)\/g"\s*$/.exec(cmd); if (cs) { const b = readFile(norm(cwd + '/' + cs[1]));if(!b)checkpointTaint('missing shell input');return b ? dec.decode(b).split(' ').join(cs[2]) : ''; }
    if (/scaninc\b/.test(cmd)) { const t0 = performance.now(); const argv = tokenize(cmd).filter(x => typeof x === 'string'); argv[0] = 'scaninc'; const r = runWasi(scanincMod, argv, cwd, null);if(r.code)checkpointTaint('scaninc shell failure'); const s = stats.byTool.SCANINC ??= { n: 0, ms: 0 }; s.n++; s.ms += performance.now() - t0; return dec.decode(r.stdout); }
    checkpointTaint('unhandled shell expression');
    makeLog.push('unhandled $(shell ' + cmd.slice(0, 120) + ')'); return '';
  },
  run: (line, cwd) => runLine(line, cwd),
  log: m => { if (m.trim()) makeLog.push(m.slice(0, 300)); },
};
const VARS = { MODERN: '1' };
for (const n of 'CPP CC1 AS LD OBJCOPY'.split(' ')) VARS[n] = n; // the project's own tools/ paths are mapped to WebAssembly builds
async function makeBuild() {
  await chooseTools(); scanincMod = await toolModule('scaninc');
  const t0 = performance.now();
  preGoals.clear(); reviewedMapVersion=null;
  let mk = new Make(host, { vars: VARS, goals: [] });
  mk.include('Makefile');
  // Expansion's reviewed versioned recursive make executes generated data
  // before dependency scanning. Map groups are independent prerequisites;
  // make them first so downstream generated work sees current map constants.
  if(reviewedMapVersion){
    const mapVersion=reviewedMapVersion;
    if(chosen.mapjson!=='expansion-1.17.2')return {ok:false,error:'The verified Emerald Expansion mapjson helper is required for generated map prerequisites.',parseMs:performance.now()-t0,tools:{...chosen}};
    const goals=['include/constants/map_groups.h','generated'];
    const oldMarker=readFile('.map_version'),newMarker=enc.encode(mapVersion+'\n');
    if(oldMarker&&!same(oldMarker,newMarker))writeFile('.map_version',newMarker);
    const pre=new Make(host,{vars:{...VARS,MAP_VERSION:mapVersion},goals:['generated']});
    pre.include('Makefile');
    try{await pre.build(goals);}catch(e){return {ok:false,error:String(e.message||e).slice(0,2000),parseMs:performance.now()-t0,ms:performance.now()-t0,recipes:pre.stats.recipes,makeLog:makeLog.splice(0,20),tools:{...chosen}};}
    reviewedMapVersion=null;preGoals.clear();mk=new Make(host,{vars:VARS,goals:[]});mk.include('Makefile');
  }
  for (let pass = 0; pass < 4 && await mk.remakeMakefiles(); pass++) { mk = new Make(host, { vars: VARS, goals: [] }); mk.include('Makefile'); }
  // pret Makefiles run `$(MAKE) generated` while being read, so scaninc sees generated
  // headers: build those goals first, then read the Makefile again.
  if (preGoals.size) {
    const pre = new Make(host, { vars: VARS, goals: [...preGoals] }); pre.include('Makefile');
    try { await pre.build([...preGoals]); } catch (e) { return { ok: false, error: String(e.message || e).slice(0, 2000), parseMs: performance.now() - t0, ms: performance.now() - t0, recipes: pre.stats.recipes, makeLog: makeLog.splice(0, 20) }; }
    preGoals.clear(); mk = new Make(host, { vars: VARS, goals: [] }); mk.include('Makefile');
    for (let pass = 0; pass < 4 && await mk.remakeMakefiles(); pass++) { mk = new Make(host, { vars: VARS, goals: [] }); mk.include('Makefile'); }
  }
  const parsed = performance.now() - t0;
  let error = null;
  try { await mk.build([]); } catch (e) { error = String(e.message || e).slice(0, 2000); }
  return { ok: !error, error, parseMs: parsed, ms: performance.now() - t0, recipes: mk.stats.recipes, makeLog: makeLog.splice(0, 20), tools: { ...chosen } };
}

// ---------- saving build state in IndexedDB ----------
const idb = () => new Promise((ok, no) => { const r = indexedDB.open('decomp-build-' + projectKey, 1); r.onupgradeneeded = () => { for (const n of ['files', 'meta']) if (!r.result.objectStoreNames.contains(n)) r.result.createObjectStore(n); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const txDone = tx => new Promise((ok, no) => { tx.oncomplete = ok; tx.onerror = () => no(tx.error); tx.onabort = () => no(tx.error); });
async function saveState() {
  const t0 = performance.now(), db = await idb();
  const tx = db.transaction(['files', 'meta'], 'readwrite'), st = tx.objectStore('files');
  let bytes = 0, n = 0;
  for (const p of unsaved) { const b = files.get(p); if (b) { st.put(b, p); bytes += b.length; n++; } else st.delete(p); }
  tx.objectStore('meta').put({ mtimes: [...mtimes], clock, prints: [...prints] }, 'state');
  await txDone(tx); db.close(); unsaved.clear();
  return { savedFiles: n, savedBytes: bytes, ms: performance.now() - t0 };
}
async function loadState() {
  const t0 = performance.now(), db = await idb();
  const tx = db.transaction(['files', 'meta'], 'readonly');
  const meta = await new Promise(ok => { const r = tx.objectStore('meta').get('state'); r.onsuccess = () => ok(r.result); });
  if (!meta) { db.close(); return null; }
  let n = 0, bytes = 0;
  await new Promise(ok => { const r = tx.objectStore('files').openCursor(); r.onsuccess = () => { const c = r.result; if (!c) return ok(); files.set(c.key, c.value); n++; bytes += c.value.length; c.continue(); }; });
  db.close();
  for (const [p, m] of meta.mtimes) mtimes.set(p, m); clock = meta.clock; for (const [p, f] of meta.prints || []) prints.set(p, f);
  return { loadedFiles: n, loadedBytes: bytes, ms: performance.now() - t0 };
}

// ---------- starter builds ----------
// A starter is a finished build of a known upstream (pokeemerald, pokefirered, Heart & Soul),
// made by the same toolchain when the editor page is published. A project with no saved build
// of its own starts from the closest starter, so only the files it changed are compiled.
const MAGIC = 'PBSTARTER1\n';
async function gunzip(b) { return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); }
async function gzip(b) { return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()); }
async function toolchainId() { const a = await fetchTool('files.json'), b = await fetchTool('tools.json'); const h = new Uint8Array(await crypto.subtle.digest('SHA-256', concat([a, b]))); return [...h.slice(0, 8)].map(x => x.toString(16).padStart(2, '0')).join(''); }
async function exportStarter() {
  const outs = [...files.keys()].filter(p => !sources.has(p)).sort();
  const header = enc.encode(JSON.stringify({ toolchain: await toolchainId(), clock, mtimes: [...mtimes].filter(([p]) => !sources.has(p) || prints.has(p)), prints: [...prints], files: outs.map(p => [p, files.get(p).length]) }));
  const len = new Uint8Array(4); new DataView(len.buffer).setUint32(0, header.length, true);
  return gzip(concat([enc.encode(MAGIC), len, header, ...outs.map(p => files.get(p))]));
}
async function loadStarter(base, incoming, post) {
  // Not found (404) means there is no starter here. Any other failure is reported, not hidden:
  // a silent fall back to compiling the whole game takes hours on a phone.
  let index; try { const r = await fetch(new URL('index.json', base)); if (!r.ok) return null; index = await r.json(); } catch (e) { throw Error('could not reach the starter builds (' + (e.message || e) + ')'); }
  const tid = await toolchainId();
  const mine = new Map(incoming.map(([p, b]) => [norm(p), fp(b)]));
  let best = null;
  for (const st of index.starters || []) {
    if (st.toolchain !== tid) continue;
    let sp; try { const pr = await fetch(new URL(st.prints, base)); if (!pr.ok) throw Error('HTTP ' + pr.status); sp = JSON.parse(dec.decode(await gunzip(new Uint8Array(await pr.arrayBuffer())))); } catch (e) { throw Error('could not read the ' + st.name + ' starter list (' + (e.message || e) + ')'); }
    let same = 0; for (const [p, f] of sp) if (mine.get(p) === f) same++;
    const score = same / Math.max(sp.length, 1);
    if (score >= 0.5 && (!best || score > best.score)) best = { st, score };
  }
  if (!best) return null;
  const parts = [];
  for (let i = 0; i < best.st.parts.length; i++) {
    post('status', { message: `Downloading the ${best.st.name} starter build (${i + 1} of ${best.st.parts.length})…` });
    const r = await fetch(new URL(best.st.parts[i], base)); if (!r.ok) throw Error('the download failed (HTTP ' + r.status + ')'); parts.push(new Uint8Array(await r.arrayBuffer()));
  }
  post('status', { message: `Unpacking the ${best.st.name} starter build…` });
  const packed = concat(parts); parts.length = 0;
  const raw = await gunzip(packed);
  if (dec.decode(raw.subarray(0, MAGIC.length)) !== MAGIC) throw Error('the starter file is damaged');
  const hl = new DataView(raw.buffer, raw.byteOffset + MAGIC.length, 4).getUint32(0, true);
  const h = JSON.parse(dec.decode(raw.subarray(MAGIC.length + 4, MAGIC.length + 4 + hl)));
  let o = MAGIC.length + 4 + hl;
  for (const [p, n] of h.files) { files.set(p, raw.slice(o, o + n)); unsaved.add(p); o += n; }
  for (const [p, m] of h.mtimes) mtimes.set(p, m); for (const [p, f] of h.prints) prints.set(p, f); clock = h.clock;
  return { name: best.st.name, match: Math.round(best.score * 100), files: h.files.length };
}

// ---------- toolchain ----------
let toolCache = null;
// Helper tools come in sets built from known upstreams (Heart & Soul / expansion, pokeemerald,
// pokefirered). Each tool is matched to the set whose source is identical to the project's
// tools/<name>/ files; otherwise the set for the project's family is used.
let toolSets = null; const chosen = {},chosenFingerprints={}; const toolMods = new Map();
const TOOL_EXT = /\.(c|cpp|h|hpp|inc|def)$/;
async function fingerprint(prefix) {
  const list = [...files.keys()].filter(p => p.startsWith(prefix) && TOOL_EXT.test(p)).sort();
  if (!list.length) return null;
  const parts = []; for (const p of list) { parts.push(enc.encode(p.slice(prefix.length) + '\0'), files.get(p), enc.encode('\0')); }
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', concat(parts)));
  return [...h.slice(0, 8)].map(b => b.toString(16).padStart(2, '0')).join('');
}
function family() {
  if ([...files.keys()].some(p => p.startsWith('include/config/'))) return 'expansion';
  const mk = files.get('Makefile'); return mk && /pokefirered|FIRERED/.test(dec.decode(mk)) ? 'pokefirered' : 'pokeemerald';
}
async function chooseTools() {
  toolSets ??= JSON.parse(dec.decode(await fetchTool('tools.json')));
  const fam = family(); for (const k in chosen){delete chosen[k];delete chosenFingerprints[k];}
  for (const t of Object.keys(toolSets.tools)) {
    const fp = await fingerprint('tools/' + sourceToolDirectory(t) + '/');chosenFingerprints[t]=fp;
    const exact = fp && Object.entries(toolSets.tools[t]).find(([set, f]) => f === fp);
    chosen[t] = exact ? exact[0] : (toolSets.tools[t][toolSets.family[fam]] ? toolSets.family[fam] : Object.keys(toolSets.tools[t])[0]);
    if (!exact) chosen[t] += ' (closest)';
  }
}
async function toolModule(t) {
  const set = (chosen[t] || '').split(' ')[0]; if (!set) throw new Error('No WebAssembly build of tools/' + t);
  const key = set + '/' + t;
  if (!toolMods.has(key)) toolMods.set(key, await WebAssembly.compile(await fetchTool('tools/' + key + '.wasm')));
  return toolMods.get(key);
}
async function fetchTool(name) {
  const url = new URL(name, TOOLCHAIN).href;
  if(exactToolBytes){if(exactToolBytes.has(name))return exactToolBytes.get(name);if(exactToolsSealed)throw Error('Uncaptured tool dependency '+name);const r=await fetch(url,reviewedNativeTools?{cache:'no-store',redirect:'error',credentials:'omit'}:{cache:'no-store'});if(!r.ok)throw Error('Toolchain file missing: '+name);const n=Number(r.headers.get('Content-Length'));if(n>512*1024*1024-exactToolSize)throw Error('Exact tool inventory size limit');const b=new Uint8Array(await r.arrayBuffer());if(exactToolSize+b.length>512*1024*1024||exactToolBytes.size>=100000)throw Error('Exact tool inventory limit');if(reviewedNativeTools)await reviewedNativeTools.verifyReviewedTool(name,b);exactToolSize+=b.length;exactToolBytes.set(name,b);return b;}
  toolCache ??= await caches.open('decomp-toolchain-v1').catch(() => null);
  let r = toolCache && await toolCache.match(url);
  if (!r) { r = await fetch(url); if (!r.ok) throw new Error('Toolchain file missing: ' + name); if (toolCache) await toolCache.put(url, r.clone()); }
  return new Uint8Array(await r.arrayBuffer());
}
async function loadToolchain(progress) {
  if (sysFiles.size) return;
  const list = JSON.parse(dec.decode(await fetchTool('files.json'))).files;
  const need = list.filter(f => f.startsWith('sysinclude/') || f.startsWith('lib/'));
  let n = 0;
  await Promise.all(need.map(async f => { sysFiles.set('/toolchain/' + f, await fetchTool(f)); if (++n % 40 === 0) progress(n, need.length); }));
  // warm the big tools so the first build step is not the one that waits
  await Promise.all(['cc1-arm.wasm', 'arm-none-eabi-as.wasm', 'arm-none-eabi-ld.wasm', 'arm-none-eabi-objcopy.wasm'].map(fetchTool));
}

// Private opt-in exact checkpoint path. Never feeds the legacy cache or starter.
// The private QA server must supply immutable engine modules and SHA256s. On a
// fresh worker, all executable tool and glue bytes used by this mode are captured
// and sealed before any recipe is executed. Unknown tools fail closed.
const exactEngineFiles=['worker.js','make.js','generated-shell.js','expansion-generators.js','learnset-generators.js','checkpoint-cache.js'];
const exactGlueNames=['cc1-arm','arm-none-eabi-as','arm-none-eabi-ld','arm-none-eabi-objcopy'];
const hexSha=async b=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(x=>x.toString(16).padStart(2,'0')).join('');
// Exact expansion source tree includes three reviewed, immutable multiboot
// assets. They are input dependencies, never a playable build or cache output.
const exactMultibootAssets={
 'data/mb_berry_fix.gba':'f3d87e14688faf0190b33e071607887c7783462b45f92f1cb7135eec56260740',
 'data/mb_colosseum.gba':'d133d340ce7507932bcb3a83f9ee1dd9905072763d493b66db20e1bde4304572',
 'data/mb_ereader.gba':'e50d06841b3485282bf772f1cfe2988da2bb476eb26ff5337b467af8a60bdf07'
};
async function verifyExactSourceEntries(entries){
 for(const [p,b] of entries)if(/\.gba$/i.test(p)){
  if(!Object.hasOwn(exactMultibootAssets,p)||!(b instanceof Uint8Array)||await hexSha(b)!==exactMultibootAssets[p])throw Error('Exact checkpoint refuses unreviewed ROM input: '+p);
 }
}
async function captureExactIdentity(entries,hashes){
 if(!hashes||Object.keys(hashes).sort().join(',')!==exactEngineFiles.slice().sort().join(','))throw Error('Exact checkpoint requires complete engine SHA256 inventory');
 const engine=await Promise.all(exactEngineFiles.map(async p=>{const r=await fetch(new URL(p,self.location.href),{cache:'no-store'});if(!r.ok)throw Error('Missing exact engine module '+p);const b=new Uint8Array(await r.arrayBuffer());if(await hexSha(b)!==hashes[p])throw Error('Engine module drift '+p);return[p,b];}));
 await chooseTools();if(reviewedNativeTools)for(const key of reviewedNativeTools.REVIEWED_HELPERS)if(chosen[key]!=='expansion-1.17.2')throw Error('Reviewed native helper source mismatch: '+key);for(const p of exactGlueNames){await fetchTool(p+'.mjs');await fetchTool(p+'.wasm');}
 for(const [tool,set] of Object.entries(chosen))await fetchTool('tools/'+set.split(' ')[0]+'/'+tool+'.wasm');
 exactToolsSealed=true;
 return exactCheckpointKey({source:entries,engine,toolchain:[...exactToolBytes]});
}
function restoreExactSnapshot(snapshot){if(!snapshot)return 0;for(const [p,b] of snapshot.entries){files.set(p,b);version.set(p,1);}for(const [p,m] of snapshot.mtimes)mtimes.set(p,m);clock=snapshot.clock;return snapshot.entries.length;}
async function savePrivateExact(scope,key,entries){
 if(checkpointTainted||targetFrames.length)return {refused:checkpointTainted||'unclosed target transaction'};
 for(const [p,b] of entries)if(!same(files.get(p),b))return {refused:'source bytes changed: '+p};
 const sourcePaths=entries.map(([p])=>p),set=new Set(sourcePaths),outputs=[...files].filter(([p])=>!set.has(p)&&!/\.gba$/i.test(p)),keep=new Set([...sourcePaths,...outputs.map(([p])=>p)]);
 const seal=await saveExactCheckpoint(scope,{key,entries:outputs,mtimes:[...mtimes].filter(([p])=>keep.has(p)),clock,sourcePaths});return {seal,savedFiles:outputs.length};
}

// ---------- project files from the page ----------
function syncProject(entries) {
  // A changed or new file gets a new time; a removed one is dropped. Build outputs stay.
  let changed = 0;
  const incoming = new Set();
  for (const [p0, b] of entries) {
    const p = norm(p0); incoming.add(p);
    const cur = files.get(p);
    if (cur ? !same(cur, b) : prints.get(p) !== fp(b)) { mtimes.set(p, ++clock); version.set(p, (version.get(p) || 0) + 1); changed++; }
    else if (!mtimes.has(p)) mtimes.set(p, 0);
    files.set(p, b); prints.set(p, fp(b));
  }
  for (const p of [...sources, ...prints.keys()]) if (!incoming.has(p) && prints.has(p)) { files.delete(p); mtimes.delete(p); sources.delete(p); prints.delete(p); changed++; }
  for (const p of incoming) sources.add(p);
  return changed;
}
const sources = new Set();
const prints = new Map(); // source path -> fingerprint, saved with the build
function fp(b) { let h = 0x811c9dc5; for (let i = 0; i < b.length; i++) { h ^= b[i]; h = Math.imul(h, 16777619); } return b.length + ':' + (h >>> 0); }
function findRom(since) {
  let best = null;
  for (const [p, b] of files) if (!p.includes('/') && p.endsWith('.gba') && (mtimes.get(p) || 0) > since && (!best || b.length > best[1].length)) best = [p, b];
  return best;
}
let busy = false;
onmessage = async e => {
  const d = e.data || {};
  if (d.exportStarter) { if(exactToolBytes||busy){postMessage({type:'error',message:'Exact or active build cannot export a starter.'});return;}const b = await exportStarter(); postMessage({ type: 'starter', bytes: b }, [b.buffer]); return; }
  if (busy) { postMessage({ type: 'error', message: 'A build is already running.' }); return; }
  busy = true;
  const post = (type, extra) => postMessage({ type, ...extra });
  try {
    const campaignProblem=customCampaignBuildProblem(new Map(d.files||[]));if(campaignProblem)throw Error(campaignProblem);
    const exact=d.exactCheckpoint||null;
    if(d.reviewedNativeSpecies===true){
      if(!exact||!d.noStarter||!d.allowFull)throw Error('Native species requires exact fresh-worker mode with no starter');
      reviewedNativeTools=await import('./reviewed-native-tools.js');
      const reviewedURL=new URL(reviewedNativeTools.REVIEWED_NATIVE_TOOL_DIR,self.location.href).href;
      if(!Array.isArray(d.toolchain)||d.toolchain.length!==1||new URL(d.toolchain[0],self.location.href).href!==reviewedURL)throw Error('Native species requires local reviewed compiler pack');
    }

    const checkpointTargets=exact?.checkpointTargets??0;if(!Number.isInteger(checkpointTargets)||checkpointTargets<0||checkpointTargets>10000)throw Error('Invalid private checkpoint target interval');
    if(exact){if(sysFiles.size||sources.size||files.size||exactToolBytes)throw Error('Exact checkpoint requires a fresh worker');if(!exact.scope||!d.noStarter||!d.files?.length)throw Error('Exact checkpoint requires source-only input and no starter');await verifyExactSourceEntries(d.files);exactToolBytes=new Map();}
    else if(exactToolBytes)throw Error('Exact checkpoint worker cannot be reused');
    if(reviewedNativeTools){TOOLCHAIN=new URL(reviewedNativeTools.REVIEWED_NATIVE_TOOL_DIR,self.location.href).href;}
    else if (d.toolchain && !sysFiles.size) {
      let found = false;
      for (const base of [].concat(d.toolchain)) { const u = new URL(base, self.location.href).href; try { const r = await fetch(new URL('files.json', u)); if (r.ok) { TOOLCHAIN = u; found = true; break; } } catch { } }
      if (!found) throw new Error('Could not download the compiler. Check your internet connection and try again. It is a one-off download of about 41 MB.');
    }
    if (d.projectKey && d.projectKey !== projectKey) { projectKey = d.projectKey; files.clear(); mtimes.clear(); version.clear(); sources.clear(); prints.clear(); }
    const t0 = performance.now();
    post('status', { message: 'Loading the toolchain…' });
    await loadToolchain((n, of) => post('status', { message: `Loading the toolchain… ${n} of ${of} files` }));
    let starter = null;
    if (!exact&&!sources.size && !d.fresh) {
      const l = await loadState().catch(() => null);
      if (l) post('status', { message: `Restored the last build (${l.loadedFiles.toLocaleString()} files).` });
      else if (d.starters && !d.noStarter) {
        post('status', { message: 'Looking for a starter build…' });
        let starterError = null;
        for (const base of [].concat(d.starters)) {
          try { starter = await loadStarter(new URL(base, self.location.href).href, d.files || [], post); }
          catch (e) { starterError ??= e; files.clear(); mtimes.clear(); prints.clear(); unsaved.clear(); clock = 1; }
          if (starter) break;
        }
        // The starter is what makes a first build quick. If it exists but could not be loaded (no network,
        // not enough memory), stop and say so; building everything from scratch takes hours on a phone.
        if (!starter && starterError && !d.allowFull) throw Error('The ready-made starter build could not be loaded: ' + (starterError.message || starterError) + '. A build from scratch can take hours on a phone, so it was stopped. Check the connection, close other apps and try again, or choose Build from scratch.');
        if (starter) post('status', { message: `Starting from the ${starter.name} build (${starter.match}% of files match).` });
      }
    }
    const changed = syncProject(d.files || []);
    let checkpointKey=null,restored=0;
    if(exact){checkpointKey=await captureExactIdentity(d.files,exact.engineSHA256);const snapshot=d.fresh?null:await loadExactCheckpoint(exact.scope,checkpointKey,d.files.map(([p])=>p)).catch(()=>null);restored=restoreExactSnapshot(snapshot);checkpointTainted=null;checkpointRecording=true;}
    // Private exact QA only. Await a sealed cache at committed, outermost
    // targets. Interruptions cannot publish partial target data or a ROM.
    let committedTargets=0,nextCheckpoint=checkpointTargets;
    if(checkpointTargets)host.afterTarget=async()=>{
      if(targetFrames.length||checkpointTainted)return;
      if(++committedTargets<nextCheckpoint)return;
      nextCheckpoint+=checkpointTargets;
      const saved=await savePrivateExact(exact.scope,checkpointKey,d.files).catch(err=>({error:String(err)}));
      post('checkpoint-progress',{targets:committedTargets,...saved});
    };
    const startClock = clock;
    post('status', { message: changed ? `${changed.toLocaleString()} source files changed. Building…` : 'Checking the build…' });
    let last = 0;
    host.run = async (line, cwd) => { const now = performance.now(); if (now - last > 700) { last = now; const m = /-o\s+(\S+)|>\s*(\S+)\s*$/.exec(line); const shown = m ? (m[1] || m[2]) : (line.split(/\s+/).filter(w => w.includes('/') || w.includes('.')).pop() || line); post('progress', { recipes: recipeCount, line: shown.slice(0, 120), ms: now - t0 }); } recipeCount++; return runLine(line, cwd); };
    let recipeCount = 0;
    const r = await makeBuild();
    checkpointRecording=false;
    const sv = exact?await savePrivateExact(exact.scope,checkpointKey,d.files).catch(err=>({error:String(err)})):await saveState().catch(err => ({ error: String(err) }));
    // A starter can contain an unrelated, intact .gba before the first recipe.
    // Never include that cached ROM (or a partial output) in a failed-build result.
    const rom = r.ok ? (findRom(startClock) || (!exact?findRom(-1):null)) : null; // successful no-op builds may return the existing ROM
    post('done', { ok: r.ok&&(!exact||!!rom), error: exact&&r.ok&&!rom?'Build completed without a fresh ROM':r.error, tools: r.tools, starter, recipes: recipeCount, ms: performance.now() - t0, parseMs: r.parseMs, save: sv, checkpoint:exact?{key:checkpointKey,restored,tainted:checkpointTainted}:undefined, stats, rom: rom ? { name: rom[0], bytes: rom[1].slice() } : null, makeLog: r.makeLog });
  } catch (err) { post('done', { ok: false, error: String(err && err.stack || err) }); }
  finally { host.afterTarget=null;checkpointRecording=false;busy = false; }
};
