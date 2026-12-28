import {sourceText} from './source-archive.js';
import {readWAV,writeWAV} from './pcm-sample.js';
import {crc32} from './zip.js';
// Source adapter for Emerald-family builds using paired symbolic cry tables
// and the reviewed wav2agb compressed-cry rule. Numeric enum positions depend
// on build-time family switches, so no numeric cry ID is assumed.
const PATH=/^sound\/direct_sound_samples\/cries\/[A-Za-z0-9_]+\.wav$/;
const norm=s=>s.replace(/_/g,'').toLowerCase();
const key=s=>s.toLowerCase()==='cry_eiscuenoice'?'cryeiscuenoiceface':norm(s);
const cache=new WeakMap();
const read=(files,p)=>files.has(p)?sourceText(files.get(p)):'';
export function inspectSourceCries(files,engine){
 if(!files||engine!=='pokeemerald')return null;
 if(cache.has(files))return cache.get(files);
 const result=inspect(files);cache.set(files,result);return result;
}
function inspect(files){
 const rule=read(files,'audio_rules.mk'),table=read(files,'sound/cry_tables.inc'),data=read(files,'sound/direct_sound_data.inc'),ids=read(files,'include/constants/cries.h');
 if(!/^CRY_SUBDIR\s*:=\s*sound\/direct_sound_samples\/cries\s*$/m.test(rule)||!/\$\(CRY_BIN_DIR\)\/%\.bin:\s*\$\(CRY_SUBDIR\)\/%\.wav[\s\S]*?\t\$\(WAV2AGB\) -b -c -l 1 --no-pad \$< \$@/.test(rule))return null;
 const normal=[...table.matchAll(/^[ \t]*cry[ \t]+(Cry_\w+)[ \t]*\r?$/gm)].map(m=>m[1]),reverse=[...table.matchAll(/^[ \t]*cry_reverse[ \t]+(Cry_\w+)[ \t]*\r?$/gm)].map(m=>m[1]);
 const tokens=[...ids.matchAll(/^[ \t]*(CRY_[A-Z0-9_]+)[ \t]*,[ \t]*\r?$/gm)].map(m=>m[1]).filter(x=>x!=='CRY_NONE'&&x!=='CRY_COUNT');
 if(!normal.length||normal.length!==tokens.length||normal.length!==reverse.length||normal.some((s,i)=>s!==reverse[i]||key(s)!==norm(tokens[i]))||new Set(normal).size!==normal.length)return null;
 const labels=[...data.matchAll(/^([A-Za-z_]\w*)::[ \t]*\r?$/gm)],refs=new Map();
 for(let i=0;i<labels.length;i++){const m=labels[i],body=data.slice(m.index+m[0].length,labels[i+1]?.index??data.length),paths=[...body.matchAll(/^[ \t]*\.incbin[ \t]+"(sound\/direct_sound_samples\/cries\/[A-Za-z0-9_]+)\.bin"[ \t]*\r?$/gm)].map(x=>x[1]+'.wav');if(paths.length===1&&!refs.has(m[1]))refs.set(m[1],paths[0]);}
 const usage=new Map();
 const speciesFiles=[...files.keys()].filter(p=>/^src\/data\/pokemon\/species_info(?:\/[^/]+)?\.h$/.test(p));
 for(const p of speciesFiles){const c=read(files,p).replace(/\/\*[\s\S]*?\*\//g,'').replace(/\/\/[^\n]*/g,''),rows=[...c.matchAll(/^[ \t]*\[(SPECIES_[A-Z0-9_]+)\][ \t]*=/gm)];for(let i=0;i<rows.length;i++){const row=rows[i],part=c.slice(row.index,rows[i+1]?.index??c.length);for(const x of part.matchAll(/\.cryId\s*=\s*(CRY_[A-Z0-9_]+)\s*,/g)){if(!usage.has(x[1]))usage.set(x[1],new Set());usage.get(x[1]).add(row[1]);}}}
 const allPaths=[...refs.values()],rows=[];
 normal.forEach((symbol,i)=>{const path=refs.get(symbol),cry=tokens[i],aliases=[...(usage.get(cry)||[])].sort();if(!path||!PATH.test(path)||!aliases.length||allPaths.filter(p=>p===path).length!==1||!files.has(path)||files.has(path.replace(/\.wav$/,'.bin')))return;rows.push({cry,symbol,path,aliases,before:crc32(files.get(path)).toString(16)});});
 return rows.length?rows:null;
}
export function sourceCrySample(files,row){if(!row||!PATH.test(row.path)||!files.has(row.path))throw Error('Source WAV missing.');return readWAV(files.get(row.path));}
export function validateSourceCryEdits(s){
 const edits=s.cryEdits;if(edits===undefined)return;
 if(s.engine!=='pokeemerald'||!Array.isArray(edits)||edits.length>128)throw Error('Invalid source cry edits.');
 const paths=new Set();let total=0;
 for(const e of edits){if(!e||!Object.keys(e).every(k=>['cry','path','before','aliases','rate','pcm'].includes(k))||!/^CRY_[A-Z0-9_]+$/.test(e.cry)||!PATH.test(e.path)||!/^[a-f0-9]{1,8}$/.test(e.before)||paths.has(e.path)||!Array.isArray(e.aliases)||!e.aliases.length||e.aliases.length>200||new Set(e.aliases).size!==e.aliases.length||e.aliases.some(x=>!/^SPECIES_[A-Z0-9_]+$/.test(x))||!Number.isInteger(e.rate)||e.rate<4000||e.rate>32000||!Array.isArray(e.pcm)||!e.pcm.length||e.pcm.length>65536||e.pcm.length/e.rate>3||e.pcm.some(x=>!Number.isInteger(x)||x<0||x>255))throw Error('Invalid source cry edit.');paths.add(e.path);total+=e.pcm.length;}
 if(total>1e6)throw Error('Source cry sample budget is 1 MB.');
}
export function applySourceCryEdits(original,files,s){
 validateSourceCryEdits(s);if(!s.cryEdits?.length)return files;
 const a=inspectSourceCries(original,s.engine),b=inspectSourceCries(files,s.engine);if(!a||!b)throw Error('Source cry tables are not supported.');
 const out=new Map(files);
 for(const e of s.cryEdits){const prior=a.find(r=>r.cry===e.cry),next=b.find(r=>r.cry===e.cry);if(!prior||!next||JSON.stringify(prior)!==JSON.stringify(next)||prior.path!==e.path||prior.before!==e.before||JSON.stringify(prior.aliases)!==JSON.stringify(e.aliases))throw Error('Cry source or shared species mapping changed. Reopen the original source before editing.');out.set(e.path,writeWAV({rate:e.rate,pcm:Uint8Array.from(e.pcm)}));}
 return out;
}
