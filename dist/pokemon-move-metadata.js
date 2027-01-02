// Read-only move display metadata. Missing or ambiguous source fields stay unknown;
// this never changes eligibility, selected move IDs, or the native writer.
import {decodeScriptText} from './script-engine.js';
const read=(files,path)=>files?.get(path) instanceof Uint8Array?new TextDecoder().decode(files.get(path)):'';
const sourceCache=new WeakMap();
const title=s=>s.toLowerCase().replace(/_/g,' ').replace(/\b[a-z]/g,c=>c.toUpperCase());
const TYPES=['None','Normal','Fighting','Flying','Poison','Ground','Rock','Bug','Ghost','Steel','Mystery','Fire','Water','Grass','Electric','Psychic','Ice','Dragon','Dark','Fairy','Stellar'];
const CATEGORIES=['Physical','Special','Status'];
function definitions(files){
 const result=new Map();
 for(const path of ['include/config/general.h','include/config/battle.h']){
  const text=read(files,path);
  for(const [,key,value] of text.matchAll(/^\s*#define\s+([A-Z_][A-Z0-9_]*)\s+([^\r\n]+)/gm)){
   const clean=value.replace(/\/\/.*|\/\*.*?\*\//g,'').trim();
   if(result.has(key)&&result.get(key)!==clean)result.set(key,null);else result.set(key,clean);
  }
 }
 return result;
}
function numeric(raw,defs,seen=new Set()){
 if(typeof raw!=='string'||seen.size>24)return null;
 let s=raw.trim();
 while(s.startsWith('(')&&s.endsWith(')')){
  let depth=0,outer=true;for(let i=0;i<s.length;i++){if(s[i]==='(')depth++;if(s[i]===')')depth--;if(depth===0&&i<s.length-1){outer=false;break;}}
  if(!outer)break;s=s.slice(1,-1).trim();
 }
 if(/^\d+$/.test(s))return Number(s);
 if(/^0x[0-9a-f]+$/i.test(s))return Number(s);
 if(/^[A-Z_][A-Z0-9_]*$/.test(s)){if(seen.has(s)||!defs.get(s))return null;return numeric(defs.get(s),defs,new Set([...seen,s]));}
 const m=s.match(/^([A-Z_][A-Z0-9_]*|\d+)\s*(>=|<=|==|!=|>|<)\s*([A-Z_][A-Z0-9_]*|\d+)\s*\?\s*(.+):\s*([^:]+)$/);
 if(!m)return null;const a=numeric(m[1],defs,seen),b=numeric(m[3],defs,seen);
 if(a===null||b===null)return null;const yes={'>=':a>=b,'<=':a<=b,'==':a===b,'!=':a!==b,'>':a>b,'<':a<b}[m[2]];
 // Nested conditional expressions are not inferred from an ambiguous colon.
 if(m[4].includes('?'))return null;return numeric(yes?m[4]:m[5],defs,seen);
}
function textLiterals(raw){
 if(!raw)return null;const parts=[...raw.matchAll(/"(?:[^"\\]|\\.)*"/g)];
 if(!parts.length)return null;
 try{return parts.map(x=>JSON.parse(x[0])).join('').replace(/\\[nlp]|[\r\n\t]+/g,' ').replace(/\s+/g,' ').trim().slice(0,240)||null;}catch{return null;}
}
function single(body,field){
 const matches=[...body.matchAll(new RegExp('^ {8}\\.'+field+'\\s*=\\s*([^,\\r\\n]+),','gm'))];
 return matches.length===1?matches[0][1].trim():null;
}
function bounded(n,max){return Number.isInteger(n)&&n>=0&&n<=max?n:null;}
export function sourceMoveMetadata(files){
 if(!(files instanceof Map))return new Map();if(sourceCache.has(files))return sourceCache.get(files);
 const out=new Map(),defs=definitions(files),data=read(files,'src/data/moves_info.h'),shared=new Map();
 for(const m of data.matchAll(/static\s+const\s+u8\s+(\w+)\s*\[\s*\]\s*=\s*_\(([\s\S]*?)\);/g))shared.set(m[1],shared.has(m[1])?null:textLiterals(m[2]));
 const rows=data.split(/^ {4}\[(MOVE_[A-Z0-9_]+)\]\s*=\s*\{/gm);
 for(let i=1;i+1<rows.length;i+=2){
  const id=rows[i],body=rows[i+1].split(/^ {4}\},/m)[0];
  if(out.has(id)){out.set(id,null);continue;}
  const t=single(body,'type'),c=single(body,'category'),type=t?.match(/^TYPE_([A-Z0-9_]+)$/)?.[1],category=c?.match(/^(?:DAMAGE_CATEGORY|SPLIT)_([A-Z0-9_]+)$/)?.[1];
  let desc=null;const dd=[...body.matchAll(/^ {8}\.description\s*=\s*(?:COMPOUND_STRING\(([\s\S]*?)\),|([A-Za-z_]\w*),)/gm)];
  if(dd.length===1)desc=dd[0][1]?textLiterals(dd[0][1]):shared.get(dd[0][2])??null;
  const meta={type:type?title(type):null,category:category?title(category):null,power:bounded(numeric(single(body,'power'),defs),511),accuracy:bounded(numeric(single(body,'accuracy'),defs),100),pp:bounded(numeric(single(body,'pp'),defs),255),description:desc};
  if(Object.values(meta).some(x=>x!==null))out.set(id,meta);
 }
 sourceCache.set(files,out);return out;
}
export function compiledMoveMetadata(bytes,profile,id){
 if(!(bytes instanceof Uint8Array)||!Number.isInteger(id)||id<1||id>=profile.gMovesInfoCount)return null;
 const off=profile.gMovesInfo+id*68;if(!Number.isInteger(off)||off<512||off+68>bytes.length)return null;
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),packed=view.getUint16(off+10,true),type=TYPES[packed&31]??null,category=CATEGORIES[(packed>>5)&3]??null;
 if(!type||!category)return null;let description=null;
 const ptr=view.getUint32(off+4,true)-0x08000000;
 if(ptr>=512&&ptr<bytes.length){try{const decoded=decodeScriptText(bytes,ptr);if(decoded.length<=240&&!/\\x|\{|\}/.test(decoded.text))description=decoded.text.replace(/\\[nlp]|[\r\n]+/g,' ').replace(/\s+/g,' ').trim()||null;}catch{}}
 return{type,category,power:packed>>7,accuracy:bounded(view.getUint16(off+12,true)&127,100),pp:bytes[off+14],description};
}
export const moveSearchText=({name,details,method})=>[name,method,details?.type,details?.category,details?.description].filter(Boolean).join(' ');
export function moveRowMarkup({name,details,method},esc){
 const d=details||{},cat=d.category||'Unknown',symbol={Physical:'◆',Special:'◎',Status:'◉'}[cat]||'?';
 const val=n=>n==null?'?':n===0?'—':String(n);
 return '<span class="pm-cat pm-'+esc(cat.toLowerCase())+'" title="'+esc(cat)+'" aria-label="'+esc(cat)+'">'+symbol+'</span><span class="pm-body"><strong>'+esc(name)+'</strong>'+(d.type||d.category?'<small class="pm-type">'+esc([d.type,d.category].filter(Boolean).join(' · '))+'</small>':'')+(d.description?'<small class="pm-desc">'+esc(d.description)+'</small>':'')+(method?'<small class="pm-method">'+esc(method)+'</small>':'')+(details?'<small class="pm-accuracy">Acc '+esc(val(d.accuracy))+' · PP '+esc(val(d.pp))+'</small>':'<small class="pm-method">Move details unavailable from this source</small>')+'</span><span class="pm-power"><small>Power</small><strong>'+esc(val(d.power))+'</strong></span>';
}
