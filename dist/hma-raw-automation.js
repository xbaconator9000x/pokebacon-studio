// Explicit raw-byte subset of HexManiac Automation (.hma).
// Upstream ViewPort.cs: @!put takes contiguous hex pairs and does not move
// the cursor; @!game checks the original GBA header code + decimal revision.
// No interpreter, eval, Python, asset access, implicit formatting or relocation.
import {hexState,readROMHexRange,stageROMHexBatch} from './native-hex-workspace.js';
import {sha256,sha256Small} from './sha256.js';
import {hmaMetadata,fixedNumericHMATable,encodeTableFieldValue,decodeTableFieldValue} from './hma-table-workspace.js';
const MAX_TEXT=256*1024,MAX_BYTES=4096,MAX_RANGES=256,MAX_ROM=32*1024*1024;
const fail=m=>{throw Error(m);};
const digestPattern=/^[0-9a-f]{64}$/;
const codePattern=/^[A-Z0-9]{4}(?:0|[1-9][0-9]{0,2})$/;
const header=source=>{
 if(!(source instanceof Uint8Array)||source.length<512||source.length>MAX_ROM)fail('Open the original GBA ROM first.');
 const code=String.fromCharCode(...source.subarray(0xac,0xb0));
 if(!/^[A-Z0-9]{4}$/.test(code))fail('The original GBA game code is invalid.');
 return code+source[0xbc];
};
export async function hmaSourceFingerprint(source){
 header(source);
 if(!globalThis.crypto?.subtle)return sha256(source);
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',source)),b=>b.toString(16).padStart(2,'0')).join('');
}
const rangeOK=(at,length,size)=>Number.isSafeInteger(at)&&at>=512&&Number.isInteger(length)&&length>0&&at+length<=size;
const hex=bytes=>Array.from(bytes,n=>n.toString(16).toUpperCase().padStart(2,'0')).join('');
const sameTable=(a,b)=>a.address===b.address&&a.stride===b.stride&&a.count===b.count&&a.name.toLowerCase()===b.name.toLowerCase()&&a.fields.length===b.fields.length&&a.fields.every((f,i)=>f.name.toLowerCase()===b.fields[i].name.toLowerCase()&&f.type===b.fields[i].type&&f.offset===b.fields[i].offset);
const ownerCheck=(state,at,length,typed=null)=>{
 const overlaps=(a,n)=>Number.isInteger(a)&&Number.isInteger(n)&&n>0&&a<at+length&&at<a+n;
 if((state?.tables||[]).some(t=>overlaps(t.address,t.stride*t.count)&&!(typed&&sameTable(t,typed.table))))fail('A known typed-table layout owns part of this raw range.');
 if((state?.repoints||[]).some(p=>overlaps(p.address,p.length)||(p.sites||[]).some(x=>overlaps(x,4))||overlaps(p.countSite,p.countWidth)||(p.extraCountSites||[]).some(x=>overlaps(x.at,x.width))||(p.engineSites||[]).some(x=>overlaps(x.at,2)))||
    (state?.textRepoints||[]).some(p=>overlaps(p.address,p.original.length)||(p.sites||[]).some(x=>overlaps(x,4))))fail('A staged relocation owns part of this raw range.');
};
// Upstream PokemonModel.GetAddressFromAnchor resolves a decimal row and
// case-insensitive field name. Only complete fixed numeric fields, never
// pointer follows or inferred row/paste syntax, enter the shared byte overlay.
const typedAddress=/^@([a-z_][a-z0-9_.-]{0,119})\/(0|[1-9][0-9]{0,3})\/([a-z_][a-z0-9_-]{0,119})$/i;
const makeLayoutIndex=(source,metadata)=>new Map((metadata?.anchors||[]).map(anchor=>[anchor,fixedNumericHMATable(anchor,source.length,{anchors:metadata.anchors})]));
function resolveTyped(source,metadata,token,match,line,layoutIndex=null){
 if(!metadata?.raw)fail('Line '+line+': import the matching original HMA TOML metadata first.');
 if(metadata.warnings.length)fail('Line '+line+': HMA metadata has unresolved warnings or conflicting anchor definitions.');
 const anchors=metadata.anchors,found=anchors.filter(x=>x.name.toLowerCase()===match[1].toLowerCase());
 if(found.length!==1)fail('Line '+line+': exact HMA anchor is missing or ambiguous.');
 const anchor=found[0],table=layoutIndex?layoutIndex.get(anchor):fixedNumericHMATable(anchor,source.length,{anchors});
 if(!table)fail('Line '+line+': anchor does not have a supported fixed numeric HMA layout.');
 const row=Number(match[2]),fields=table.fields.filter(x=>x.name.toLowerCase()===match[3].toLowerCase());
 if(row>=table.count||fields.length!==1||!/^([us])(8|16|32)$/.test(fields[0].type))fail('Line '+line+': choose an existing numeric field; pointer fields, invalid rows and ambiguous names are refused.');
 const field=fields[0],at=table.address+row*table.stride+field.offset,length=Number(field.type.slice(1))/8;
 if(!rangeOK(at,length,source.length))fail('Line '+line+': typed field is outside the supported original ROM region.');
 for(const a of anchors)if(a!==anchor){
  const other=layoutIndex?layoutIndex.get(a):fixedNumericHMATable(a,source.length,{anchors});
  if((a.at>=table.address&&a.at<table.address+table.stride*table.count)||(other&&other.address<table.address+table.stride*table.count&&table.address<other.address+other.stride*other.count))fail('Line '+line+': another HMA anchor overlaps the typed table.');
 }
 return {token,anchor:anchor.name,format:anchor.format,table,row,field,at,length};
}
export function parseHmaRawAutomation(source,text,digest,{metadata=null}={}){
 const game=header(source);
 if(typeof text!=='string'||!text.length||text.length>MAX_TEXT||/\u0000/.test(text))fail('Choose a UTF-8 .hma file of at most 256 KiB.');
 if(!digestPattern.test(digest||''))fail('Compute the exact original ROM SHA-256 first.');
 let layoutIndex=null,expected=null,metadataExpected=null,active=true,at=null,typed=null,total=0,commands=0,skipped=0,declared=0;const ranges=[],seen=new Set();
 for(const [index,line] of text.replace(/^\uFEFF/,'').split(/\r?\n/).entries()){
  const trimmed=line.trim();
  if(/^#\s*PokeBacon\s+source\s+SHA-256\b/i.test(trimmed)){
   const m=trimmed.match(/^#\s*PokeBacon\s+source\s+SHA-256:\s*([0-9a-f]{64})\s*$/i);
   if(!m||expected)fail('Line '+(index+1)+': invalid or duplicate PokéBacon source checksum.');
   expected=m[1].toLowerCase();if(expected!==digest)fail('This .hma patch was exported for a different exact original ROM.');
  }
  if(/^#\s*PokeBacon\s+metadata\s+SHA-256\b/i.test(trimmed)){
   const m=trimmed.match(/^#\s*PokeBacon\s+metadata\s+SHA-256:\s*([0-9a-f]{64})\s*$/i);
   if(!m||metadataExpected)fail('Line '+(index+1)+': invalid or duplicate PokéBacon metadata checksum.');
   metadataExpected=m[1].toLowerCase();
   if(!metadata?.raw||sha256Small(new TextEncoder().encode(metadata.raw))!==metadataExpected)fail('This .hma patch requires the exact original TOML metadata exported with it.');
  }
  const code=line.split('#',1)[0].replace(/^\uFEFF/,'').trim();if(!code)continue;
  for(const token of code.split(/\s+/).flatMap(t=>t.startsWith('@')&&!t.startsWith('@!')&&t.includes('!')?[t.slice(0,t.indexOf('!')),...t.slice(t.indexOf('!')+1).split('!').map(x=>'@!'+x)]:[t])){
   if(++commands>1024)fail('The .hma script exceeds 1,024 supported commands.');
   let m=token.match(/^@!game\(([^()]+)\)$/i);
   if(m){
    const tokens=m[1].toUpperCase().split('_');
    if(tokens.length===1&&tokens[0]==='ALL'){active=true;at=null;typed=null;continue;}
    if(tokens.length>16||tokens.some(v=>!codePattern.test(v)||Number(v.slice(4))>255)||new Set(tokens).size!==tokens.length)fail('Line '+(index+1)+': use exact HMA game code and decimal revision, or All.');
    active=tokens.includes(game);at=null;typed=null;continue;
   }
   m=token.match(/^@(?:0x)?([0-9a-f]{1,8})$/i);
   if(m){let next=parseInt(m[1],16);if(next>=0x08000000&&next<0x0A000000)next-=0x08000000;if(next>=MAX_ROM||next<512||active&&next>=source.length)fail('Line '+(index+1)+': explicit address is outside the supported ROM region.');at=next;typed=null;continue;}
   m=token.match(typedAddress);
   if(m){typed=active?resolveTyped(source,metadata,token,m,index+1,layoutIndex??=makeLayoutIndex(source,metadata)):{inactive:true};at=active?typed.at:512;continue;}
   m=token.match(/^@!put\(([0-9a-f]+)\)$/i);
   if(m){
    if(!at||m[1].length%2)fail('Line '+(index+1)+': raw put requires an explicit address and complete hex byte pairs.');
    const size=m[1].length/2;if(++declared>MAX_RANGES||size>MAX_BYTES||(total+=size)>MAX_BYTES)fail('Review at most 256 raw ranges and 4,096 declared bytes.');
    if(!active){skipped++;continue;}
    if(!rangeOK(at,size,source.length))fail('Line '+(index+1)+': raw bytes fall outside the original ROM.');
    const bytes=Array.from(m[1].match(/../g),v=>parseInt(v,16));
    if(typed){if(size!==typed.length)fail('Line '+(index+1)+': @!put must contain exactly one complete numeric field.');const decoded=decodeTableFieldValue(typed.field,Uint8Array.from(bytes));const encoded=encodeTableFieldValue(typed.field,decoded,source.length);if(hex(encoded)!==hex(bytes))fail('Numeric field encoding did not round trip.');}
    for(let i=0;i<bytes.length;i++){if(seen.has(at+i))fail('Line '+(index+1)+': active raw ranges overlap; no writes made.');seen.add(at+i);}
    ranges.push({at,bytes,line:index+1,...(typed?{typed}:{} )});continue;
   }
   // HMA CompleteCellEdit treats ordinary/signed integer fields as decimal,
   // and |h fields as bare hex; it advances the cursor after each value.
   // Permit one explicit named numeric field only, with no inferred stream.
   // Reject child pointer tables because upstream NotifyChildren may resize
   // or repoint their payload when an ordinary integer is edited.
   if(typed&&/^(?:[+-]?[0-9]{1,10}|[a-f0-9]{1,8})$/i.test(token)){
    const size=active?typed.length:4;if(++declared>MAX_RANGES||(total+=size)>MAX_BYTES)fail('Review at most 256 raw ranges and 4,096 declared bytes.');
    if(!active){skipped++;at=null;typed=null;continue;}
    if(typed.table.fields.some(f=>f.type==='ptr'))fail('Line '+(index+1)+': direct numeric paste cannot infer child pointer updates; use explicit reviewed @!put for an exact numeric field instead.');
    const isHex=typed.field.display==='hex';
    if(isHex?!/^[a-f0-9]{1,8}$/i.test(token):!(/^[+-]?[0-9]{1,10}$/.test(token)))fail('Line '+(index+1)+': enter one '+(isHex?'bare hexadecimal':'decimal')+' integer for the named field.');
    const value=isHex?Number.parseInt(token,16):Number(token);
    if(!isHex&&(value< -2147483648||value>2147483647))fail('Line '+(index+1)+': decimal values must fit upstream HMA signed 32-bit parsing.');
    let bytes;try{bytes=Array.from(encodeTableFieldValue(typed.field,value,source.length));}catch(err){fail('Line '+(index+1)+': '+err.message);}
    for(let i=0;i<bytes.length;i++){if(seen.has(at+i))fail('Line '+(index+1)+': active raw ranges overlap; no writes made.');seen.add(at+i);}
    ranges.push({at,bytes,line:index+1,typed:{...typed,directValue:value,directRadix:isHex?16:10}});at=null;typed=null;continue;
   }
   fail('Line '+(index+1)+': unsupported HMA syntax. Only explicit @hex, @anchor/row/field with one numeric value or @!put(contiguous hex), @!game and comments are accepted; no code, implicit data streams, macros, file I/O or Python. No writes made.');
  }
 }
 if(!ranges.length)fail('No supported raw ranges match the opened game and revision.');
 return {game,digest,expected,metadataExpected,skipped,ranges};
}
export function previewHmaRawAutomation(project,sourceId,source,text,digest){
 const parsed=parseHmaRawAutomation(source,text,digest,{metadata:hmaMetadata(project,sourceId,source)}),state=hexState(project,sourceId),ranges=[];let changed=0;
 for(const range of parsed.ranges){
  ownerCheck(state,range.at,range.bytes.length,range.typed);
  const read=readROMHexRange(project,sourceId,source,range.at,range.bytes.length);
  for(let i=0;i<range.bytes.length;i++){
   if(read.before[i]!==read.current[i]&&read.current[i]!==range.bytes[i])fail('Existing staged byte edit conflicts at ROM offset 0x'+(range.at+i).toString(16).toUpperCase()+'. Resolve the existing edit first.');
   if(read.current[i]!==range.bytes[i])changed++;
  }
  ranges.push({...range,before:Array.from(read.before),current:Array.from(read.current)});
 }
 if(!changed)fail('The supported script has no new byte changes.');
 return {sourceId,text,digest:parsed.digest,game:parsed.game,requiresExactSource:!!parsed.expected,requiresExactMetadata:!!parsed.metadataExpected,skipped:parsed.skipped,changed,ranges};
}
export function applyReviewedHmaRawAutomation(project,sourceId,source,review,digest){
 if(!review||review.sourceId!==sourceId||digest!==review.digest)fail('The reviewed .hma belongs to another exact original ROM.');
 const current=previewHmaRawAutomation(project,sourceId,source,review.text,digest);
 if(JSON.stringify(current)!==JSON.stringify(review))fail('The raw script review is stale; preview the current source and project again.');
 return stageROMHexBatch(project,sourceId,source,current.ranges.map(x=>({at:x.at,bytes:Uint8Array.from(x.bytes)})));
}
// Reconstruct named field paths only from a matching original metadata layout.
// A partially modified multi-byte field exports its full current encoding and
// rechecks the unchanged bytes too. No inferred edits or expanded table rows.
export function exportHmaRawAutomation(project,sourceId,source,digest){
 const game=header(source);if(!digestPattern.test(digest||''))fail('Compute the exact original ROM SHA-256 first.');
 const state=hexState(project,sourceId),patches=state?.patches||[],metadata=hmaMetadata(project,sourceId,source);
 if((state?.repoints||[]).length||(state?.textRepoints||[]).length)fail('Raw .hma export cannot include pending relocations. Use a reviewed ROM or binary patch export.');
 if(!patches.length||patches.length>MAX_BYTES)fail('Export 1–4,096 edited bytes as .hma; use a binary patch for a larger project.');
 const sorted=[...patches].sort((a,b)=>a.at-b.at),ranges=[],typed=new Map();
 const layoutIndex=makeLayoutIndex(source,metadata),layouts=[...layoutIndex].filter(([,table])=>table).map(([anchor,table])=>({anchor,table}));
 const contains=(t,at)=>t.address<=at&&at<t.address+t.stride*t.count;
 for(const p of sorted){
  if(!rangeOK(p.at,1,source.length))fail('This edit is outside the supported HMA script address region.');
  const owners=(state?.tables||[]).filter(t=>contains(t,p.at)),known=layouts.filter(x=>contains(x.table,p.at));
  if(owners.length>1||known.length>1)fail('Overlapping typed-table owners cannot be exported as .hma.');
  if(owners.length&&!known.length)fail('A known typed-table layout has no matching original HMA TOML; use ROM or binary patch export.');
  if(known.length){
   const {anchor,table}=known[0];
   if(owners.length&&!sameTable(owners[0],table))fail('Typed-table layout disagrees with the original HMA TOML; use ROM or binary patch export.');
   const row=Math.floor((p.at-table.address)/table.stride),offset=(p.at-table.address)%table.stride;
   const fields=table.fields.filter(field=>/^([us])(8|16|32)$/.test(field.type)&&offset>=field.offset&&offset<field.offset+Number(field.type.slice(1))/8);
   if(fields.length!==1)fail('Only complete fixed numeric fields can be exported as named HMA edits; pointers and unknown fields require ROM or binary patch export.');
   const token='@'+anchor.name+'/'+row+'/'+fields[0].name,match=token.match(typedAddress);
   if(!match)fail('The HMA anchor or field cannot be represented safely in a smart script.');
   const fieldAt=table.address+row*table.stride+fields[0].offset;
   if(typed.has(fieldAt))continue;
   const resolved=resolveTyped(source,metadata,token,match,1,layoutIndex);
   ownerCheck(state,resolved.at,resolved.length,resolved);
   if(!typed.has(resolved.at)){const range={at:resolved.at,length:resolved.length,typed:resolved};typed.set(resolved.at,range);ranges.push(range);}
   continue;
  }
  ownerCheck(state,p.at,1);
  let last=ranges.at(-1);if(!last||last.typed||last.at+last.length!==p.at){last={at:p.at,length:0};ranges.push(last);}last.length++;
 }
 ranges.sort((a,b)=>a.at-b.at);
 if(ranges.length>MAX_RANGES||ranges.reduce((n,r)=>n+r.length,0)>MAX_BYTES)fail('HMA export is limited to 256 complete ranges and 4,096 declared bytes.');
 const lines=['# PokeBacon source SHA-256: '+digest];
 if(typed.size)lines.push('# PokeBacon metadata SHA-256: '+sha256Small(new TextEncoder().encode(metadata.raw)));
 lines.push('# Explicit bytes; verify the exact original ROM and matching metadata before applying.','@!game('+game+')');
 for(const r of ranges){ownerCheck(state,r.at,r.length,r.typed);const {current}=readROMHexRange(project,sourceId,source,r.at,r.length);lines.push((r.typed?r.typed.token:'@'+r.at.toString(16).toUpperCase())+' @!put('+hex(current)+')');}
 const text=lines.join('\n')+'\n',check=parseHmaRawAutomation(source,text,digest,{metadata}),expected=new Map(patches.map(p=>[p.at,p]));
 // Audit reconstructed named field bytes: changed positions must be exactly
 // the sparse overlay; any extra declared bytes must equal the original.
 let changed=0;
 for(const r of check.ranges)for(let i=0;i<r.bytes.length;i++){const at=r.at+i,p=expected.get(at),after=r.bytes[i];if(after!==source[at]){if(!p||p.before!==source[at]||p.after!==after)fail('Internal .hma field byte mismatch.');changed++;}else if(p)fail('Internal .hma overlay precondition mismatch.');}
 if(changed!==patches.length)fail('Internal .hma edited-byte count mismatch.');
 return text;
}
