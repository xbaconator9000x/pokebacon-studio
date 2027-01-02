import{crc32}from'./zip.js';
import{BG_FIELDS,BG_DEFAULTS,bgPropertyValid,sourceBackgroundCatalogue,sourceBackgroundProperties}from'./source-bg-events.js';
// Reads a pret-style decomp project (pokeemerald, pokeemerald-expansion, pokefirered,
// Heart & Soul) straight from its own files. Input is a Map of path -> Uint8Array, the
// same shape source-archive.js produces. Nothing here guesses at ROM offsets.
const dec = new TextDecoder();
const text = (files, path) => { const b = files.get(path); return b ? dec.decode(b) : null; };
const json = (files, path) => { const t = text(files, path); if (t == null) return null; try { return JSON.parse(t); } catch { return null; } };

export function detectDecomp(files) {
  let paths;try{paths=porymapPaths(files);}catch{return null;}
  if (!files.has(paths.groups) || !files.has(paths.layouts)) return null;
  const make = text(files, 'Makefile') || '';
  const has = p => [...files.keys()].some(k => k.startsWith(p));
  let engine = 'pokeemerald';
  if (/pokefirered|firered/i.test(make) && !has('include/config/')) engine = 'pokefirered';
  else if (has('include/config/') || files.has('include/constants/expansion.h') || /expansion/i.test(make)) engine = 'pokeemerald-expansion';
  const build = /^\s*TITLE\s*[:?]?=\s*(.+)$/m.exec(make);
  return { engine, title: build ? build[1].trim() : null, hasSpeciesNames: files.has('src/data/text/species_names.h') };
}

export function readMapGroups(files) {
  let paths;try{paths=porymapPaths(files);}catch{return [];}const g = json(files, paths.groups); if (!g) return [];
  const out = [];
  (g.group_order || []).forEach((label, group) => {
    (g[label] || []).forEach((name, index) => out.push({ group, index, groupLabel: label, name }));
  });
  return out;
}

export function readDecompMaps(files) {
  let paths;try{paths=porymapPaths(files);}catch{return [];}return readMapGroups(files).map(m => {
    const j = json(files, `${paths.maps}/${m.name}/map.json`);
    if (!j) return { ...m, missing: true };
    return {
      ...m, id: j.id, layout: j.layout, music: j.music, section: j.region_map_section, type: j.map_type,
      weather: j.weather, connections: (j.connections || []).length,
      objects: (j.object_events || []).length, warps: (j.warp_events || []).length,
      coordEvents: (j.coord_events || []).length, signs: (j.bg_events || []).length,
    };
  });
}

export function readDecompLayouts(files) {
  let paths;try{paths=porymapPaths(files);}catch{return [];}const l = json(files, paths.layouts); if (!l) return [];
  return (l.layouts || []).filter(x => x && x.id).map(x => ({
    id: x.id, name: x.name, width: x.width, height: x.height,
    primaryTileset: x.primary_tileset, secondaryTileset: x.secondary_tileset,
    blockdata: x.blockdata_filepath, border: x.border_filepath,
  }));
}

// Map blocks are little-endian u16: 10 bits metatile, 2 bits collision, 4 bits elevation.
export function readLayoutBlocks(files, layout) {
  const b = files.get(layout.blockdata); if (!b) return null;
  const n = layout.width * layout.height;
  if (b.length < n * 2) return null;
  const out = new Uint16Array(n);
  for (let i = 0; i < n; i++) out[i] = b[i * 2] | (b[i * 2 + 1] << 8);
  return out;
}
export const blockMetatile = v => v & 0x3ff;
export const blockCollision = v => (v >> 10) & 3;
export const blockElevation = v => v >> 12;
// Source map bucket fill uses the same bounded, reviewed 16-bit layout model
// as the single-cell editor. Matching only one field never alters other fields.
export function fillSourceMap(view, blocks, seed, replacement, {field='metatile', region='connected'}={}) {
 const masks={metatile:0x3ff,collision:0xc00,elevation:0xf000,block:0xffff};
 const mask=Object.hasOwn(masks,field)?masks[field]:undefined;
 const word=v=>Number.isInteger(v)&&v>=0&&v<=0xffff;
 const {width,height}=view;
 if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||width*height!==view.blocks.length||
    blocks.length!==view.blocks.length||!Array.from(blocks).every(word)||!Number.isInteger(seed)||seed<0||seed>=blocks.length||
    !word(replacement)||mask===undefined||!['connected','all'].includes(region))throw Error('Invalid bounded source map fill.');
 const allowed=new Set(allowedMapIds(view));
 if((mask&0x3ff)&&!allowed.has(blockMetatile(replacement)))throw Error('Use only metatiles already present on this original layout or verified in the assigned source banks.');
 const original=blocks[seed]&mask,target=replacement&mask,next=Array.from(blocks);
 if(original===target)return {blocks:next,changed:0};
 let changed=0;
 const paint=i=>{if((blocks[i]&mask)!==original)return false;next[i]=(blocks[i]&~mask)|target;changed++;return true;};
 if(region==='all'){for(let i=0;i<blocks.length;i++)paint(i);}
 else {
  const visited=new Uint8Array(blocks.length),queue=[seed];visited[seed]=1;
  const add=i=>{if(!visited[i]){visited[i]=1;queue.push(i);}};
  for(let at=0;at<queue.length;at++){const i=queue[at];if(!paint(i))continue;
   const x=i%width,y=Math.floor(i/width);
   if(x>0)add(i-1);if(x+1<width)add(i+1);if(y>0)add(i-width);if(y+1<height)add(i+width);
  }
 }
 return {blocks:next,changed};
}
// Fixed-size source rectangle tooling. Snapshot before every copy/move so
// overlapping selections cannot smear. A move fills only the vacated cells;
// no tile graphic, event or connection is rotated or silently displaced.
export function transformSourceRectangle(view,blocks,{x,y,width,height,operation,dx=x,dy=y,fill}={}){
 const w=view.width,h=view.height,word=v=>int(v,0,65535);
 if(!int(w,1,512)||!int(h,1,512)||w*h>CELLS_MAX||view.blocks.length!==w*h||blocks.length!==w*h||!Array.from(blocks).every(word)||
    !int(x,0,w-1)||!int(y,0,h-1)||!int(width,1,w-x)||!int(height,1,h-y)||!['copy','move','mirror-x','mirror-y','rotate-180','rotate-cw','rotate-ccw'].includes(operation))mapError('Choose a valid in-bounds source rectangle.');
 const moving=operation==='copy'||operation==='move',quarter=operation==='rotate-cw'||operation==='rotate-ccw';
 const outW=quarter?height:width,outH=quarter?width:height;
 if(!moving){dx=x;dy=y;}
 if(!int(dx,0,w-outW)||!int(dy,0,h-outH))mapError('The destination rectangle extends beyond the map.');
 // Non-square in-place rotation would leave holes; make that explicit
 // rather than inventing a fill, cropping, or overwriting adjacent cells.
 if(quarter&&width!==height)mapError('Quarter-turn rotation requires a square rectangle; use a half turn or a square.');
 const allowed=new Set(allowedMapIds(view));
 if(operation==='move'&&(!word(fill)||!allowed.has(blockMetatile(fill))))mapError('Choose a valid fill cell already present on the original layout or verified in the assigned source banks.');
 const next=Array.from(blocks),snapshot=[];
 for(let sy=0;sy<height;sy++)for(let sx=0;sx<width;sx++){
  const v=blocks[(y+sy)*w+x+sx];if(!allowed.has(blockMetatile(v)))mapError('Rectangle contains an unsupported metatile.');snapshot.push(v);
 }
 if(operation==='move')for(let sy=0;sy<height;sy++)for(let sx=0;sx<width;sx++){
  const px=x+sx,py=y+sy;if(px<dx||px>=dx+width||py<dy||py>=dy+height)next[py*w+px]=fill;
 }
 for(let sy=0;sy<height;sy++)for(let sx=0;sx<width;sx++){
  let nx=sx,ny=sy;
  if(operation==='mirror-x'||operation==='rotate-180')nx=width-1-sx;
  if(operation==='mirror-y'||operation==='rotate-180')ny=height-1-sy;
  if(operation==='rotate-cw'){nx=height-1-sy;ny=sx;}
  if(operation==='rotate-ccw'){nx=sy;ny=width-1-sx;}
  next[(dy+ny)*w+dx+nx]=snapshot[sy*width+sx];
 }
 return {blocks:next,changed:next.reduce((n,v,i)=>n+(v!==blocks[i]),0),x:dx,y:dy,width:outW,height:outH};
}
export function writeLayoutBlocks(files, layout, blocks) {
  const n = layout.width * layout.height;
  if (blocks.length !== n) throw new Error('Block count does not match the layout size.');
  const out = new Uint8Array(n * 2);
  for (let i = 0; i < n; i++) { out[i * 2] = blocks[i] & 255; out[i * 2 + 1] = blocks[i] >> 8; }
  const next = new Map(files); next.set(layout.blockdata, out); return next;
}

function resolveDefines(src) {
  const defs = new Map(), lines = [...src.matchAll(/^\s*#define\s+([A-Z0-9_]+)\s+(.+?)\s*(?:\/\/.*|\/\*.*)?$/gm)];
  const val = (expr, depth = 0) => {
    if (depth > 8) return null;
    const t = expr.trim().replace(/^\((.*)\)$/, '$1');
    if (/^(0x[0-9a-f]+|\d+)$/i.test(t)) return Number(t);
    if (defs.has(t)) return val(defs.get(t), depth + 1);
    const m = /^([A-Z0-9_]+)\s*([+-])\s*(0x[0-9a-f]+|\d+)$/i.exec(t);
    if (m) { const a = val(m[1], depth + 1); return a == null ? null : m[2] === '+' ? a + Number(m[3]) : a - Number(m[3]); }
    return null;
  };
  for (const [, k, v] of lines) defs.set(k, v);
  return { defs, val };
}

export function readDecompSpecies(files) {
  const names = text(files, 'src/data/text/species_names.h'), consts = text(files, 'include/constants/species.h');
  if (!names || !consts) return [];
  const { defs, val } = resolveDefines(consts);
  const byConst = new Map();
  for (const m of names.matchAll(/\[(SPECIES_[A-Z0-9_]+)\]\s*=\s*_\("((?:[^"\\]|\\.)*)"\)/g)) byConst.set(m[1], m[2]);
  const out = [];
  for (const [c, name] of byConst) {
    if (!defs.has(c)) continue;
    const id = val(defs.get(c)); if (id == null) continue;
    out.push({ id, constant: c, name });
  }
  return out.sort((a, b) => a.id - b.id);
}

export function summariseDecomp(files) {
  const d = detectDecomp(files); if (!d) return null;
  const maps = readDecompMaps(files), layouts = readDecompLayouts(files), species = readDecompSpecies(files);
  return { ...d, mapCount: maps.length, missingMaps: maps.filter(m => m.missing).length, layoutCount: layouts.length, speciesCount: species.filter(s => s.id > 0).length };
}


// Source-authoritative edits. This is deliberately a fixed-layout subset:
// don't guess map masks, change the dimensions of a shared layout, add native
// script roots, or reconstruct a ROM when the source describes the real data.
const MAP_HEADER_FLAGS=['requires_flash','allow_cycling','allow_escaping','allow_running','show_map_name'];
const EVENT_LISTS=['object_events','warp_events','coord_events','bg_events'];
// Native event compiler stores elevation and object movement ranges in
// four-bit fields. Only existing numeric values are editable.
const eventPropertyKeys=list=>list==='object_events'?['elevation','movement_range_x','movement_range_y']:list==='coord_events'?['elevation','var_value']:list==='bg_events'?['elevation',...BG_FIELDS]:['elevation'];
// mapjson accepts decimal strings as well as numbers. Preserve the native representation;
// symbolic expressions, weather events and missing/dynamic conditions remain read-only.
const triggerValue=n=>typeof n==='string'&&/^(0|[1-9][0-9]{0,4})$/.test(n)?Number(n):n;
const validEventProperty=(list,key,n)=>list==='bg_events'&&BG_FIELDS.includes(key)?bgPropertyValid(key,n):key==='var_value'?list==='coord_events'&&(typeof n==='number'||typeof n==='string')&&int(triggerValue(n),0,65535):int(n,0,15);
function eventProperties(list,e,bg){const base=Object.fromEntries(eventPropertyKeys(list).filter(k=>!BG_FIELDS.includes(k)&&validEventProperty(list,k,e[k])&&(k!=='var_value'||e.type==='trigger'&&typeof e.var==='string'&&/^VAR_[A-Z0-9_]+$/.test(e.var)&&pathName(e.script))).map(k=>[k,e[k]]));if(list!=='bg_events')return{properties:base,defaults:[]};const review=sourceBackgroundProperties(bg,e);return{properties:{...base,...review.properties},defaults:review.defaults};}
const OPPOSITE={up:'down',down:'up',left:'right',right:'left'};
const CELLS_MAX=32768, EDITS_MAX=4096;
const enc=new TextEncoder(), strictDec=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true});
function mapError(msg){throw Error('Source maps: '+msg);}
function own(o,k){return Object.hasOwn(o,k);}
function int(n,min,max){return Number.isInteger(n)&&n>=min&&n<=max;}
function pathName(n){return typeof n==='string'&&/^[A-Za-z0-9_]+$/.test(n)&&n.length<=160;}
function layoutPath(p){safeRelative(p);if(!/\.bin$/i.test(p))mapError('Unsupported layout path.');return p;}
function fileText(files,p){const b=files.get(p);if(!(b instanceof Uint8Array))mapError('Missing '+p+'.');return strictDec.decode(b);}
function strictJSON(files,p){
  const src=fileText(files,p);if(src.length>4*1024*1024)mapError('JSON too large.');
  // Track native JSON token spans. Unlike JSON.stringify, replacing these
  // spans preserves unknown properties, whitespace, escaping and order.
  const spans=new Map(), values=new Map();let at=0;
  const ws=()=>{while(/[ \t\r\n]/.test(src[at]||''))at++;};
  const err=()=>mapError('Invalid or ambiguous JSON: '+p);
  const str=()=>{const a=at++;let c;while(at<src.length){c=src[at++];if(c==='\\'){at++;continue;}if(c==='"'){try{return JSON.parse(src.slice(a,at));}catch{err();}}}err();};
  function read(path,depth=0){
    if(depth>40)err();ws();const a=at,c=src[at],key=JSON.stringify(path);
    if(c==='{'){at++;ws();const seen=new Set();if(src[at]==='}'){at++;spans.set(key,[a,at]);return;}
      while(true){ws();if(src[at]!=='"')err();const k=str();if(seen.has(k))err();seen.add(k);ws();if(src[at++]!==':')err();read([...path,k],depth+1);ws();if(src[at]==='}'){at++;spans.set(key,[a,at]);return;}if(src[at++]!==',')err();}
    }
    if(c==='['){at++;ws();if(src[at]===']'){at++;spans.set(key,[a,at]);return;}let i=0;while(true){read([...path,i++],depth+1);ws();if(src[at]===']'){at++;spans.set(key,[a,at]);return;}if(src[at++]!==',')err();}}
    let v;if(c==='"')v=str();else{const m=/^(?:true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)/.exec(src.slice(at));if(!m)err();at+=m[0].length;v=JSON.parse(m[0]);}
    spans.set(key,[a,at]);values.set(key,v);
  }
  read([]);ws();if(at!==src.length)err();return {src,parsed:JSON.parse(src),spans,values};
}
function editJSON(doc,changes,extra=[]){let src=doc.src;const edits=[...extra];for(const {path,before,after} of changes){const key=JSON.stringify(path),span=doc.spans.get(key);if(!span||doc.values.get(key)!==before)mapError('Map JSON field changed; review again.');if(before===after)continue;edits.push({span,after});}
  edits.sort((a,b)=>b.span[0]-a.span[0]);let end=src.length;for(const {span:[a,b],after,raw} of edits){if(b>end)mapError('Conflicting JSON edits.');src=src.slice(0,a)+(typeof raw==="string"?raw:JSON.stringify(after))+src.slice(b);end=a;}return enc.encode(src);
}
function appendBackgroundDefaults(doc,index,values){
 const original=doc.parsed.bg_events[index],keys=Object.keys(original),base=['bg_events',index],last=doc.spans.get(JSON.stringify([...base,keys.at(-1)])),object=doc.spans.get(JSON.stringify(base));
 if(!last||!object||!keys.length||last[1]>=object[1]||Object.keys(values).some(k=>!own(BG_DEFAULTS,k)||own(original,k)))mapError('Original optional background field changed; review again.');
 const trailing=doc.src.slice(last[1],object[1]-1);if(!/^\s*$/.test(trailing))mapError('Unsupported background JSON token layout.');const sep=trailing.includes('\n')?','+trailing+'  ':', ';
 return{span:[last[1],last[1]],raw:Object.entries(values).map(([k,v])=>sep+JSON.stringify(k)+': '+JSON.stringify(v)).join('')};
}
function mapMasks(files,paths=porymapPaths(files)){
  const p=paths.fieldmap;const s=fileText(files,p).replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g,'');
  for(const [key,configKey,identKey,expected] of [['METATILE_ID','block_metatile_id_mask','define_mask_metatile',0x3ff],['COLLISION','block_collision_mask','define_mask_collision',0xc00],['ELEVATION','block_elevation_mask','define_mask_elevation',0xf000]]){
    const symbol=paths.cfg.get('ident/'+identKey)||'MAPGRID_'+key+'_MASK';const mask=directDefine(s,symbol),over=paths.cfg.get(configKey),global=paths.cfg.get('global_constant/'+symbol);
    if(mask!==expected||over!==undefined&&configInt(over)!==expected||global!==undefined&&configInt(global)!==expected)mapError('Unsupported or ambiguous map masks; no writes attempted.');
  }
  return true;
}
function sourceMapIndex(files){
  const paths=porymapPaths(files);mapMasks(files,paths);
  const groups=strictJSON(files,paths.groups).parsed;
  if(!Array.isArray(groups.group_order)||new Set(groups.group_order).size!==groups.group_order.length)mapError('Invalid map group table.');
  const names=[];for(const label of groups.group_order){if(!pathName(label)||!Array.isArray(groups[label]))mapError('Unknown map group.');for(const name of groups[label]){if(!pathName(name))mapError('Invalid map directory.');names.push(name);}}
  if(!names.length||names.length>4096||new Set(names).size!==names.length)mapError('Ambiguous map directories.');
  const layoutDoc=strictJSON(files,paths.layouts).parsed;if(!Array.isArray(layoutDoc.layouts))mapError('Missing layouts.');
  const layouts=new Map();for(const l of layoutDoc.layouts){
    // Native FireRed reserves table slots as literal empty objects. They
    // have no editable ID; preserve the raw layout table without renumbering.
    if(l&&typeof l==='object'&&!Array.isArray(l)&&Object.keys(l).length===0)continue;
    if(!l||!pathName(l.id)||layouts.has(l.id))mapError('Ambiguous layout IDs.');layouts.set(l.id,l);}
  return {names,layouts,paths};
}
export function sourceMapSupported(files){try{sourceMapIndex(files);return true;}catch{return false;}}
export function sourceMapNames(files){return sourceMapIndex(files).names;}
function mapDocument(files,name,index){if(!pathName(name)||!index.names.includes(name))mapError('Map not in the original source groups.');const path=index.paths.maps+'/'+name+'/map.json',doc=strictJSON(files,path),j=doc.parsed;
 if(!j||!pathName(j.id)||!pathName(j.layout)||!index.layouts.has(j.layout))mapError('Unknown map or layout.');return {path,doc,j};}
// Author a new reciprocal edge without replacing an existing native row.
export function sourceMapConnectionCandidate(files,name,targetName,direction,offset,index=sourceMapIndex(files)){
 if(name===targetName||!own(OPPOSITE,direction))mapError('Choose another map and a cardinal direction.');
 const a=mapDocument(files,name,index),b=mapDocument(files,targetName,index),id=a.j.id,targetId=b.j.id;
 const ids=index.names.map(n=>mapDocument(files,n,index).j.id);
 if(ids.filter(x=>x===id).length!==1||ids.filter(x=>x===targetId).length!==1)mapError('Ambiguous map IDs.');
 const la=index.layouts.get(a.j.layout),lb=index.layouts.get(b.j.layout);
 const checked=[la,lb].every(l=>int(l.width,1,512)&&int(l.height,1,512)&&l.width*l.height<=CELLS_MAX&&typeof l.blockdata_filepath==='string'&&l.blockdata_filepath.startsWith(index.paths.layoutFolder+'/')&&files.get(layoutPath(l.blockdata_filepath))?.length===l.width*l.height*2);
 if(!checked)mapError('Unsupported connection layout.');
 const vertical=direction==='up'||direction==='down',width=vertical?la.width:la.height,targetWidth=vertical?lb.width:lb.height;
 const min=1-targetWidth,max=width-1;
 if(!int(offset,min,max))mapError('New connection must overlap both edges ('+min+' to '+max+').');
 for(const [m,t,d] of [[a,b, direction],[b,a,OPPOSITE[direction]]]){
   const rows=m.j.connections;
   if(rows!==null&&(!Array.isArray(rows)||rows.length>=255||rows.some(c=>!c||typeof c!=='object')))mapError('Unsupported native connection table.');
   if(rows?.some(c=>c.direction===d||c.map===t.j.id&&c.direction===OPPOSITE[d]))mapError('An endpoint edge is already occupied; choose unconnected edges.');
 }
 return {targetName,targetId,targetLayout:b.j.layout,direction,offset,width,targetWidth};
}
function appendConnection(doc,entry){
 const span=doc.spans.get('["connections"]'),table=doc.parsed.connections;
 if(!span)mapError('Original connection table is unavailable.');
 const [a,b]=span,row=JSON.stringify(entry);
 if(table===null)return {span,raw:'['+row+']'};
 if(!table.length)return {span:[b-1,b-1],raw:row};
 let position=b-1;while(position>a&&/\s/.test(doc.src[position-1]))position--;
 const indent=doc.src.slice(a+1,b-1).match(/^(\r?\n[ \t]+)/)?.[1]??'';
 return {span:[position,position],raw:','+indent+row};
}
// Only delete the exact reviewed pair; unknown per-row metadata may be
// consumed by an out-of-tree engine, so refuse it rather than discard it.
function removeConnection(doc,index){
 if(doc.parsed.connections_no_include===true||doc.parsed.connections_no_include==='TRUE')mapError('Native connection table is externally managed; removal requires external review.');
 const rows=doc.parsed.connections,span=doc.spans.get(JSON.stringify(['connections',index]));
 const row=rows?.[index];if(!span||!row||Object.keys(row).sort().join(',')!=='direction,map,offset')mapError('Connection carries unknown metadata; removal requires external review.');
 const [a,b]=span;
 if(rows.length===1)return {span:[a,b],raw:''};
 if(index<rows.length-1){const next=doc.spans.get(JSON.stringify(['connections',index+1]));if(!next)mapError('Unsupported neighboring connection.');return {span:[a,next[0]],raw:''};}
 const prev=doc.spans.get(JSON.stringify(['connections',index-1]));if(!prev)mapError('Unsupported neighboring connection.');return {span:[prev[1],b],raw:''};
}
// Native Porymap warps use stable array indices (not a generated
// object event ID). Review the exact destination row, never infer a warp
// from coordinates or overwrite the destination map's return route.
function warpIndex(v){return typeof v==='string'&&/^(0|[1-9][0-9]{0,2})$/.test(v)?Number(v):v;}
function validWarp(row,l){return row&&int(row.x,0,l.width-1)&&int(row.y,0,l.height-1)&&JSON.stringify(row).length<=4096;}
export function sourceMapWarpTargets(files,name,sourceIndex,targetName,index=sourceMapIndex(files)){
 const a=mapDocument(files,name,index),b=mapDocument(files,targetName,index),al=index.layouts.get(a.j.layout),bl=index.layouts.get(b.j.layout);
 const ids=index.names.map(n=>({name:n,id:mapDocument(files,n,index).j.id}));
 if(ids.filter(x=>x.id===a.j.id).length!==1||ids.filter(x=>x.id===b.j.id).length!==1)mapError('Ambiguous map IDs.');
 for(const l of [al,bl])if(!int(l.width,1,512)||!int(l.height,1,512)||l.width*l.height>CELLS_MAX||typeof l.blockdata_filepath!=='string'||!l.blockdata_filepath.startsWith(index.paths.layoutFolder+'/')||files.get(layoutPath(l.blockdata_filepath))?.length!==l.width*l.height*2)mapError('Unsupported warp layout.');
 const row=a.j.warp_events?.[sourceIndex],old=warpIndex(row?.dest_warp_id);
 if(!int(sourceIndex,0,254)||!Array.isArray(a.j.warp_events)||!validWarp(row,al)||!int(old,0,254)||!ids.some(x=>x.id===row.dest_map))mapError('Select a fixed native warp; dynamic or unknown destinations are not editable.');
 const originalName=ids.filter(x=>x.id===row.dest_map);
 if(originalName.length!==1)mapError('Original destination is ambiguous.');
 const original=mapDocument(files,originalName[0].name,index),originalLayout=index.layouts.get(original.j.layout);
 if(!Array.isArray(original.j.warp_events)||!validWarp(original.j.warp_events[old],originalLayout))mapError('Original destination row is unverified.');
 if(!Array.isArray(b.j.warp_events))return [];
 return b.j.warp_events.flatMap((v,i)=>{
   if(!int(i,0,254)||name===targetName&&i===sourceIndex||!validWarp(v,bl))return [];
   const returns=v.dest_map===a.j.id&&warpIndex(v.dest_warp_id)===sourceIndex;
   return [{index:sourceIndex,sourceIdentity:JSON.stringify(row),beforeMap:row.dest_map,beforeWarp:row.dest_warp_id,targetName,targetId:b.j.id,targetLayout:b.j.layout,targetIndex:i,targetIdentity:JSON.stringify(v),x:v.x,y:v.y,returns}];
 });
}
function canonicalConnections(j,w,h,documents,index){
 const rows=Array.isArray(j.connections)?j.connections:[],result=[];
 for(const [i,c] of rows.entries()){
   if(!c||!own(OPPOSITE,c.direction)||!pathName(c.map)||!int(c.offset,-511,511)||i>255||JSON.stringify(c).length>4096||c.map===j.id)continue;
   const matches=documents.filter(d=>d.j.id===c.map),sourceMatches=documents.filter(d=>d.j.id===j.id);
   if(matches.length!==1||sourceMatches.length!==1)continue;
   const target=matches[0],l=index.layouts.get(target.j.layout);
   if(!int(l.width,1,512)||!int(l.height,1,512)||l.width*l.height>CELLS_MAX||!Array.isArray(target.j.connections))continue;
   // A mirrored seam is editable only when both existing native rows are
   // unique and already reciprocal. Do not invent a missing route.
   if(rows.filter(r=>r?.map===c.map&&r.direction===c.direction).length!==1)continue;
   const mirrors=target.j.connections.map((v,k)=>({v,k})).filter(x=>x.v?.map===j.id&&x.v.direction===OPPOSITE[c.direction]);
   if(mirrors.length!==1)continue;
   const {v,k}=mirrors[0];if(k>255||v.offset!==-c.offset||JSON.stringify(v).length>4096)continue;
   const vertical=c.direction==='up'||c.direction==='down',a=vertical?w:h,b=vertical?l.width:l.height;
   const min=1-b,max=a-1;if(!int(c.offset,min,max))continue;
   result.push({index:i,direction:c.direction,targetName:target.name,targetId:c.map,targetIndex:k,targetLayout:l.id,identity:JSON.stringify(c),mirrorIdentity:JSON.stringify(v),offset:c.offset,min,max});
 }
 return result;
}
function readCanonicalMap(files,name,index,checkOwners=true){
  const {path,doc,j}=mapDocument(files,name,index),l=index.layouts.get(j.layout),w=l.width,h=l.height,blockdata=layoutPath(l.blockdata_filepath);if(!blockdata.startsWith(index.paths.layoutFolder+'/'))mapError('Layout binary is outside the configured layout folder.');
  if(!int(w,1,512)||!int(h,1,512)||w*h>CELLS_MAX)mapError('Unsupported map size.');
  const bytes=files.get(blockdata);if(!(bytes instanceof Uint8Array)||bytes.length!==2*w*h)mapError('Map.bin size differs from the layout.');
  const blocks=Array.from(readLayoutBlocks(files,{width:w,height:h,blockdata}));
  const owners=[],documents=[],borderOwners=[],warpProtection=[],warpOwners=[];
  const bp=l.border_filepath,bw=l.border_width,bh=l.border_height;
  const bb=typeof bp==='string'&&bp.startsWith(index.paths.layoutFolder+'/')&&/\.bin$/i.test(bp)&&!bp.split('/').some(x=>!x||x==='.'||x==='..')&&!bp.includes('\\')?files.get(bp):null;
  const borderLayouts=[...index.layouts.values()].filter(x=>x.border_filepath===bp);
  const validBorder=bp!==blockdata&&int(bw,1,16)&&int(bh,1,16)&&bb instanceof Uint8Array&&bb.length===2*bw*bh&&borderLayouts.every(x=>x.border_width===bw&&x.border_height===bh&&x.primary_tileset===l.primary_tileset&&x.secondary_tileset===l.secondary_tileset)&&![...index.layouts.values()].some(x=>x.blockdata_filepath===bp);
  if(checkOwners){
    // Also consider layouts reusing the same blockdata path, not only layout IDs.
    const ids=new Set([...index.layouts.values()].filter(x=>x.blockdata_filepath===blockdata).map(x=>x.id));
    for(const m of index.names){const other=mapDocument(files,m,index).j;if(ids.has(other.layout)){owners.push(m);const ol=index.layouts.get(other.layout);const compatible=int(ol.width,1,512)&&int(ol.height,1,512)&&ol.width*ol.height===w*h;warpOwners.push({name:m,width:ol.width,height:ol.height,compatible});if(compatible&&Array.isArray(other.warp_events))for(const row of other.warp_events)if(row&&int(row.x,0,ol.width-1)&&int(row.y,0,ol.height-1))warpProtection.push({name:m,x:row.x,y:row.y,at:row.y*ol.width+row.x});}if(validBorder&&borderLayouts.some(x=>x.id===other.layout))borderOwners.push(m);if(Array.isArray(j.connections)&&j.connections.length)documents.push({name:m,j:other});}
  }
  const header=Object.fromEntries(MAP_HEADER_FLAGS.filter(k=>typeof j[k]==='boolean').map(k=>[k,j[k]]));
  const bg=index.paths.fieldmap==='include/global.fieldmap.h'&&j.bg_events?.length?sourceBackgroundCatalogue(files):null;const events=[];for(const list of EVENT_LISTS){if(!Array.isArray(j[list]))continue;j[list].forEach((e,i)=>{if(e&&int(e.x,0,w-1)&&int(e.y,0,h-1)&&JSON.stringify(e).length<=4096){const {properties,defaults}=eventProperties(list,e,bg);events.push({list,index:i,x:e.x,y:e.y,identity:JSON.stringify(e),properties,...(defaults.length?{defaulted:defaults}:{}),...(list==='warp_events'?{warp:{map:e.dest_map,index:e.dest_warp_id}}:{}),label:String(e.local_id??e.script??e.dest_map??e.graphics_id??(list==='bg_events'?(e.item??e.secret_base_id??e.type):list)).slice(0,100)});}});}
  return {name,id:j.id,layout:j.layout,width:w,height:h,blockdata,blocks,owners,warpProtection,warpOwners,border:validBorder?{path:bp,width:bw,height:bh,owners:borderOwners,tilesets:[l.primary_tileset??null,l.secondary_tileset??null],blocks:Array.from(readLayoutBlocks(files,{width:bw,height:bh,blockdata:bp}))}:null,header,events,...(bg?{backgroundItemChoices:bg.choices}:{}),connections:canonicalConnections(j,w,h,documents,index),doc,path,primaryTileset:l.primary_tileset,secondaryTileset:l.secondary_tileset,primarySplit:porymapSplit(files,index.paths)};
}
// Append a new ordinary NPC template at the end of the native object list.
// mapjson assigns the local ID from the 1-based list index; never copy a
// symbolic local_id or renumber an existing template.
export function sourceMapObjectDuplicate(files,name,sourceIndex,x,y,index=sourceMapIndex(files)){
 const m=readCanonicalMap(files,name,index),j=m.doc.parsed,rows=j.object_events;
 const capFile=files.get('include/constants/global.h');
 const cap=capFile instanceof Uint8Array?directDefine(strictDec.decode(capFile),'OBJECT_EVENT_TEMPLATES_COUNT'):null;
 if(!int(cap,1,254)||!Array.isArray(rows)||rows.length>=cap||own(j,'shared_events_map')||j.object_events_no_include)mapError('Native object list ownership or template capacity is unverified.');
 if(index.names.some(n=>n!==name&&[name,j.id].includes(mapDocument(files,n,index).j.shared_events_map)))mapError('Other maps share this object list; duplication requires external review.');
 if(!int(sourceIndex,0,rows.length-1)||!int(x,0,m.width-1)||!int(y,0,m.height-1))mapError('Choose an existing object and in-bounds destination.');
 if(rows.some(r=>!r||typeof r!=='object'||Array.isArray(r)||!int(r.x,0,m.width-1)||!int(r.y,0,m.height-1)))mapError('Object list has unverified positions.');
 const ids=rows.flatMap(r=>own(r,'local_id')?[r.local_id]:[]);
 if(ids.some(id=>!pathName(id))||new Set(ids).size!==ids.length)mapError('Original local ID declarations are ambiguous.');
 const r=rows[sourceIndex],known=['type','local_id','graphics_id','x','y','elevation','movement_type','movement_range_x','movement_range_y','trainer_type','trainer_sight_or_berry_tree_id','script','flag'];
 if(Object.keys(r).some(k=>!known.includes(k))||(r.type!==undefined&&r.type!=='object')||typeof r.graphics_id!=='string'||!/^OBJ_EVENT_GFX_[A-Z0-9_]+$/.test(r.graphics_id)||typeof r.movement_type!=='string'||!/^MOVEMENT_TYPE_[A-Z0-9_]+$/.test(r.movement_type)||r.trainer_type!=='TRAINER_TYPE_NONE'||!['0',0].includes(r.flag)||!['0',0].includes(r.trainer_sight_or_berry_tree_id)||!['elevation','movement_range_x','movement_range_y'].every(k=>int(r[k],0,15))||!pathName(r.script))mapError('Only reviewed ordinary NPCs with no trainer or hide flag can be duplicated.');
 if(EVENT_LISTS.some(k=>Array.isArray(j[k])&&j[k].some(e=>e?.x===x&&e?.y===y)))mapError('Destination already contains an event.');
 const block=m.blocks[y*m.width+x];if(blockCollision(block)!==0||blockElevation(block)!==r.elevation)mapError('Destination must be passable and match the object elevation.');
 // Verify the source script root in the attached native .inc and its original
 // inclusion. For this bounded slice only a literal message and end are safe
 // to share; reject branches, flags, named movements, or other side effects.
 const path=index.paths.maps+'/'+name+'/scripts.inc',root=fileText(files,path),master=fileText(files,'data/event_scripts.s');
 if(master.split(/\r?\n/).filter(line=>line.trim()==='.include "'+path+'"').length!==1)mapError('The original same-map script include is unverified.');
 const lines=root.split(/\r?\n/),starts=lines.flatMap((line,i)=>line.trim()===r.script+':'||line.trim()===r.script+'::'?[i]:[]);
 if(starts.length!==1)mapError('Original script label is absent or ambiguous.');
 const body=[];for(let i=starts[0]+1;i<lines.length;i++){let line=lines[i].trim();if(!line||line.startsWith('@'))continue;if(/^[A-Za-z0-9_]+::?$/.test(line))break;body.push(line);if(line==='end')break;if(body.length>2)break;}
 if(body.length!==2||!/^msgbox\s+[A-Za-z_][A-Za-z0-9_]*,\s*MSGBOX_NPC$/.test(body[0])||body[1]!=='end')mapError('Only a same-map plain NPC message script can be shared; stateful scripts require external review.');
 const {local_id,...rest}=r;
 return {sourceIndex,sourceIdentity:JSON.stringify(r),localId:rows.length+1,x,y,capacity:cap,script:r.script,scriptBody:body.join('\n'),destinationBlock:block,objectRow:JSON.stringify({...rest,x,y})};
}
function appendObject(doc,row){
 const span=doc.spans.get('["object_events"]');
 if(!span||!Array.isArray(doc.parsed.object_events)||!doc.parsed.object_events.length)mapError('Original object list unavailable.');
 const [a,b]=span;let position=b-1;while(position>a&&/\s/.test(doc.src[position-1]))position--;
 const indent=doc.src.slice(a+1,b-1).match(/^(\r?\n[ \t]+)/)?.[1]??'';
 return {span:[position,position],raw:','+indent+row};
}

 // Metatile selection only needs verified binary geometry, not decoded behavior
 // semantics. A mixed-engine project can use FRLG artwork under an Emerald
 // engine with a 640 split; trust the project's own direct defines.
 function mapMetatileChoices(files,m,index){
  const fallback=[...new Set(m.blocks.map(blockMetatile))].sort((a,b)=>a-b);
  const borderFallback=[...new Set([...fallback,...(m.border?.blocks||[]).map(blockMetatile)])].sort((a,b)=>a-b);
  try{
   const paths=index.paths,defs=fileText(files,paths.constants).replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g,'');
   const split=porymapSplit(files,paths),totalKey=paths.cfg.get('ident/define_metatiles_total')||'NUM_METATILES_TOTAL',total=directDefine(defs,totalKey);
   if(!int(split,1,1023)||!int(total,split+1,1024)||directDefine(defs,'NUM_TILES_PER_METATILE')!==8||paths.cfg.has('global_constant/'+totalKey)&&configInt(paths.cfg.get('global_constant/'+totalKey))!==total)throw Error('Unverified source metatile capacity.');
   const header=bvdHeader(fileText(files,palettePath(paths,'tilesets_headers','src/data/tilesets/headers.h'))),src=fileText(files,palettePath(paths,'tilesets_metatiles','src/data/tilesets/metatiles.h'));
   const variant=mixedBankVariant(defs);
   const boundaryFor=variant?mixedBankBoundary(files,paths,defs,'Metatiles',total,variant):()=>split;
   const count=(label,secondary,boundary,layout)=>{
    const bank=header.get(label);if(!bank||bank.secondary!==secondary)throw Error('Unverified assigned tileset.');
    const path=bvdPath(src,bank.tiles,16,true),folder=palettePath(paths,secondary?'data_secondary_tilesets_folders':'data_primary_tilesets_folders',secondary?'data/tilesets/secondary':'data/tilesets/primary',true);
    const bytes=files.get(path);if(!path.startsWith(folder+'/')||!(bytes instanceof Uint8Array)||!bytes.length||bytes.length%16||bytes.length/16>(secondary?total-boundary:boundary))throw Error('Unverified metatile binary geometry.');
    const attrs=[];for(const width of [16,32])try{const p=bvdPath(src,bank.attrs,width,true),a=files.get(p);if(p!==path&&p.startsWith(folder+'/')&&a instanceof Uint8Array&&[2,4].includes(a.length/(bytes.length/16)))attrs.push({path:p,width:a.length/(bytes.length/16)});}catch{}
    if(attrs.length!==1||variant==='upc-frlg'&&attrs[0].width!==(layout.layout_version==='frlg'?4:2))throw Error('Unverified associated native metatile attributes.');
    return bytes.length/16;
   };
   const layoutRange=l=>{
    const boundary=boundaryFor(l);
    if(!int(boundary,1,total-1))throw Error('Unverified mixed-engine layout version.');
    const primary=count(l.primary_tileset,false,boundary,l),secondary=count(l.secondary_tileset,true,boundary,l);
    return {boundary,primary,secondary,ids:[...Array.from({length:primary},(_,i)=>i),...Array.from({length:secondary},(_,i)=>boundary+i)]};
   };
   const local=layoutRange(index.layouts.get(m.layout));
   let ids=local.ids;
   // A physical layout can have more than one owner, with different banks.
   // New edits must be representable in every layout that shares the binary.
   for(const l of index.layouts.values())if(l.blockdata_filepath===m.blockdata){const other=layoutRange(l);if(other.boundary!==local.boundary)throw Error('Shared layouts disagree on the metatile bank split.');const valid=new Set(other.ids);ids=ids.filter(id=>valid.has(id));}
   // Borders already require identical assigned tilesets; additionally reject
   // cross-version shared borders rather than creating a newly ambiguous ID.
   let borderIds=local.ids;
   if(m.border)for(const l of index.layouts.values())if(l.border_filepath===m.border.path){const other=layoutRange(l);if(other.boundary!==local.boundary){borderIds=borderFallback;break;}}
   return {ids,borderIds,verified:true,split:local.boundary};
  }catch(e){return {ids:fallback,borderIds:borderFallback,verified:false,reason:e.message};}
 }
 const allowedMapIds=view=>view.metatileChoices?.ids??[...new Set(view.blocks.map(blockMetatile))];

// A graphical brush carries one native block and its verified bank identity.
export function sampleSourceMapBrush(view,block,artFingerprint=null){
 if(!int(block,0,65535)||!allowedMapIds(view).includes(blockMetatile(block)))mapError('Choose a valid source metatile.');
 return {block,primary:view.primaryTileset??null,secondary:view.secondaryTileset??null,split:view.metatileChoices?.verified?view.metatileChoices.split:null,map:view.name,artFingerprint};
}
export function sourceMapBrushCompatible(view,brush,artFingerprint=null){
 if(!brush||!int(brush.block,0,65535)||!allowedMapIds(view).includes(blockMetatile(brush.block)))return false;
 if(brush.map===view.name)return true;
 const split=view.metatileChoices?.verified?view.metatileChoices.split:null;
 if(!int(split,1,1023)||brush.split!==split||!view.primaryTileset||brush.primary!==view.primaryTileset)return false;
 if(brush.secondary===view.secondaryTileset&&view.secondaryTileset)return true;
 return blockMetatile(brush.block)<split&&typeof brush.artFingerprint==='string'&&brush.artFingerprint.length>0&&brush.artFingerprint===artFingerprint;
}
export function paintSourceMapBrush(view,block,brush,cloneMetadata=false,artFingerprint=null){
 if(!int(block,0,65535)||!sourceMapBrushCompatible(view,brush,artFingerprint))mapError('Sample a metatile from this map or a matching assigned tileset bank.');
 return cloneMetadata?brush.block:(block&0xfc00)|blockMetatile(brush.block);
}
// Tap two native cells to paint a straight line. Axis mode snaps the second
// tap to the dominant direction; free mode uses a deterministic grid line.
export function sourceMapLineCells(view,from,to,{axis=true}={}){
 const w=view.width,h=view.height,n=w*h;
 if(!int(w,1,512)||!int(h,1,512)||!int(from,0,n-1)||!int(to,0,n-1)||typeof axis!=='boolean')
  mapError('Choose two in-bounds map cells for the line.');
 let x=from%w,y=Math.floor(from/w),x1=to%w,y1=Math.floor(to/w);
 if(axis){if(Math.abs(x1-x)>=Math.abs(y1-y))y1=y;else x1=x;}
 const target=y1*w+x1,cells=[],dx=Math.abs(x1-x),dy=-Math.abs(y1-y),sx=x<x1?1:-1,sy=y<y1?1:-1;
 let err=dx+dy;
 while(true){cells.push(y*w+x);if(x===x1&&y===y1)break;const e=2*err;if(e>=dy){err+=dy;x+=sx;}if(e<=dx){err+=dx;y+=sy;}}
 return {cells,end:target};
}
// Bulk grid tools must not accidentally change a declared warp, including a
// different map sharing the same physical map.bin or a locally moved event.
// Single-cell/explicit doorway tooling remains available for deliberate edits.
export function assertSourceBulkWarpSafe(view,before,after,{events=[],queuedEdits=[],operation='Bulk edit'}={}){
 const w=view.width,h=view.height,n=w*h;
 if(!int(w,1,512)||!int(h,1,512)||before.length!==n||after.length!==n||!Array.isArray(events)||!Array.isArray(queuedEdits))mapError('Invalid bulk map preview.');
 const protectedCells=[...(view.warpProtection??[])];
 const add=(name,x,y,width,height)=>{if(int(x,0,width-1)&&int(y,0,height-1))protectedCells.push({name,x,y,at:y*width+x});};
 for(const e of [...(view.events??[]),...events])if(e.list==='warp_events')add(view.name,e.x,e.y,w,h);
 for(const owner of view.warpOwners??[]){if(owner.compatible===false)mapError('Shared layout owner has incompatible block geometry. Inspect individually.');const queued=queuedEdits.find(e=>e.name===owner.name);if(!queued)continue;
  if(queued.width!==owner.width||queued.height!==owner.height)mapError('Shared layout warp geometry changed. Review queued edits first.');
  for(const e of queued.events??[])if(e.list==='warp_events'){add(owner.name,e.beforeX,e.beforeY,owner.width,owner.height);add(owner.name,e.afterX,e.afterY,owner.width,owner.height);}
 }
 for(const c of protectedCells)if(before[c.at]!==after[c.at])mapError(operation+' would change a declared warp at '+c.x+', '+c.y+(c.name!==view.name?' on shared map '+c.name:'')+'. Inspect and edit that tile individually.');
}
export function paintSourceMapLine(view,blocks,from,to,brush,{axis=true,cloneMetadata=false,artFingerprint=null,events=[],queuedEdits=[]}={}){
 if(!Array.isArray(blocks)||blocks.length!==view.width*view.height||typeof cloneMetadata!=='boolean'||!Array.isArray(events))
  mapError('Invalid source line or map cells.');
 if(!sourceMapBrushCompatible(view,brush,artFingerprint))
  mapError('Sample a metatile from this map or a matching assigned tileset bank.');
 const line=sourceMapLineCells(view,from,to,{axis}),out=blocks.slice();let changed=0;
 for(const i of line.cells){const b=blocks[i];if(!int(b,0,65535))mapError('Invalid native source tile.');const after=cloneMetadata?brush.block:(b&0xfc00)|blockMetatile(brush.block);if(after===b)continue;out[i]=after;changed++;}
 assertSourceBulkWarpSafe(view,blocks,out,{events,queuedEdits,operation:'Line'});
 return {...line,blocks:out,changed};
}
// Source walking rules reuse assigned native metatiles, never rewrite shared
// attribute bytes. New variants require a separately reviewed allocator.
export function sourceMapWalkingCatalogue(files,name){
 const index=sourceMapIndex(files),view=readCanonicalMap(files,name,index,false),choices=mapMetatileChoices(files,view,index);
 if(!choices.verified)mapError('Native walking attributes require verified assigned banks.');
 const paths=index.paths,defs=fileText(files,paths.constants).replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g,''),mixed=int(directDefine(defs,'NUM_METATILES_IN_PRIMARY_EMERALD'),1,1023)&&directDefine(defs,'NUM_METATILES_IN_PRIMARY_EMERALD')!==directDefine(defs,'NUM_METATILES_IN_PRIMARY');
 const layout=index.layouts.get(view.layout),records=new Map();
 if(mixedBankVariant(defs)==='upc-frlg'&&layout.layout_version!=='emerald')mapError('Converted FRLG walking attributes need separate review; native artwork and block painting are available.');
 let banks;
 if(!mixed){
  const profile=bvdProfile(files,paths),native=sourceTilesetMetatiles(files,name);
  banks=native.banks.map(b=>({...b,start:b.kind==='secondary'?choices.split:0,behaviorMask:profile.family==='FRLG'?0x1ff:0xff,encounterMask:profile.family==='FRLG'?0x07000000:0,layerMask:profile.family==='FRLG'?0x60000000:0xf000,grassName:'MB_TALL_GRASS'}));
 }else{
  const field=fileText(files,paths.fieldmap).replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g,''),runtime=fileText(files,'src/fieldmap.c').replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g,'');
  const frlg=layout.layout_version==='frlg';
  if(!['frlg','emerald','hns'].includes(layout.layout_version)||!/if\s*\(layoutVersion\s*==\s*LAYOUT_VERSION_FRLG\)\s*return\s+GetAttributeByMetatileIdAndMapLayoutFrlg\(/.test(runtime))mapError('Mixed-layout attribute dispatch is not reviewed.');
  const behaviorMask=directDefine(field,frlg?'METATILE_ATTR_BEHAVIOR_MASK_FRLG':'METATILE_ATTR_BEHAVIOR_MASK'),layerMask=directDefine(field,frlg?'METATILE_ATTR_LAYER_MASK_FRLG':'METATILE_ATTR_LAYER_MASK');
  if(behaviorMask!==(frlg?0x1ff:0xff)||layerMask!==(frlg?0x60000000:0xf000)||frlg&&!/\[METATILE_ATTRIBUTE_ENCOUNTER_TYPE\]\s*=\s*0x07000000\b/i.test(runtime))mapError('Mixed-layout attribute masks are not reviewed.');
  const h=bvdHeader(fileText(files,palettePath(paths,'tilesets_headers','src/data/tilesets/headers.h'))),src=fileText(files,palettePath(paths,'tilesets_metatiles','src/data/tilesets/metatiles.h'));
  let labels=frlg?[]:nativeBehaviorLabels(files,paths,'RSE ');
  if(frlg){const f=fileText(files,'include/constants/metatile_behaviors_frlg.h').replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g,'');labels=[...f.matchAll(/^\s*#define\s+(MB_FRLG_[A-Z0-9_]+)\s+(0x[0-9a-f]+|\d+)\s*$/gmi)].map(m=>({name:m[1],value:Number(m[2])}));}
  banks=[];
  for(const [i,label] of [view.primaryTileset,view.secondaryTileset].entries()){
   const bank=h.get(label);if(!bank||bank.secondary!==!!i)continue;
   const tiles=files.get(bvdPath(src,bank.tiles,16)),count=tiles?.length/16;let attributes=null;
   for(const width of [16,32])try{const a=files.get(bvdPath(src,bank.attrs,width));if(a instanceof Uint8Array&&[2,4].includes(a.length/count)){if(attributes)mapError('Ambiguous source metatile attributes.');attributes=a;}}catch(e){if(e.message.includes('Ambiguous'))throw e;}
   if(!attributes)continue;
   const width=attributes.length/count;
   const compact=frlg&&i===1&&label==='gTileset_Lab_Frlg'&&width===2&&directDefine(field,'METATILE_ATTR_LAYER_MASK')===0xf000&&directDefine(field,'METATILE_ATTR_BEHAVIOR_MASK')===0xff&&runtime.includes('gMapHeader.mapLayout->secondaryTileset == &gTileset_Lab_Frlg')&&runtime.includes('METATILE_ATTR_LAYER_SHIFT_FRLG - METATILE_ATTR_LAYER_SHIFT');
   if(width!==(frlg?4:2)&&!compact)continue;
   banks.push({kind:i?'secondary':'primary',start:i?choices.split:0,count,tiles,attributes,behaviorLabels:compact?nativeBehaviorLabels(files,paths,'RSE '):labels,behaviorMask:compact?0xff:behaviorMask,encounterMask:frlg&&!compact?0x07000000:0,layerMask:compact?0xf000:layerMask,grassName:frlg&&!compact?'MB_FRLG_TALL_GRASS':'MB_TALL_GRASS'});
  }
 }
 for(const b of banks){
  const labels=new Map((b.behaviorLabels||[]).map(x=>[x.value,x.name])),width=b.attributes.length/b.count,knownGrass=labels.get(2)===b.grassName;
  if(![2,4].includes(width)||!b.behaviorMask||!b.layerMask)continue;
  const v=new DataView(b.attributes.buffer,b.attributes.byteOffset,b.attributes.byteLength);
  for(let i=0;i<b.count;i++){
   const id=b.start+i;if(!choices.ids.includes(id))continue;const raw=width===4?v.getUint32(i*width,true):v.getUint16(i*width,true),behavior=raw&b.behaviorMask,encounter=b.encounterMask?(raw&b.encounterMask)>>>24:null;
   records.set(id,{id,raw,behavior,label:labels.get(behavior)||null,grass:knownGrass&&behavior===2&&(encounter===null||encounter===1),encounter,layer:(raw&b.layerMask)>>>(width===4?29:12),variantMask:(b.behaviorMask|b.encounterMask)>>>0,kind:b.kind,art:Array.from(b.tiles.subarray(i*16,i*16+16)).join(',')});
  }
 }
 if(!records.size)mapError('No reviewed native metatile walking attributes.');
 // Emerald-family soil is native only when the real runtime and named constant agree.
 const berryDefs=nativeBehaviorLabels(files,paths,'RSE '),berryRuntime=files.get('src/metatile_behavior.c'),supportsBerry=berryDefs.some(x=>x.name==='MB_BERRY_TREE_SOIL'&&x.value===0xa0)&&berryRuntime&&/MetatileBehavior_IsBerryTreeSoil\s*\([^)]*\)\s*\{[\s\S]{0,150}MB_BERRY_TREE_SOIL/.test(dec.decode(berryRuntime));
 if(supportsBerry)for(const r of records.values()){r.berrySupported=true;r.berrySoil=r.behavior===0xa0&&!r.encounter;}
 return records;
}
// A conservative per-map review warns about normal/unknown declared warp
// cells without assuming that locked doors, arrival tiles and decorative
// apron cells must become active. Never writes source.
export function reviewSourceMapWarps(files,name,blocks){
 const index=sourceMapIndex(files),m=readCanonicalMap(files,name,index,false),warps=m.doc.parsed.warp_events||[],catalogue=sourceMapWalkingCatalogue(files,name),grid=blocks??m.blocks,review=[];
 if(!Array.isArray(grid)||grid.length!==m.blocks.length)mapError('Warp review requires the current native map geometry.');
 for(const w of warps){
  const valid=int(w.x,0,m.width-1)&&int(w.y,0,m.height-1);
  if(!valid){review.push({x:w.x,y:w.y,reason:'outside layout; may be an unused placeholder'});continue;}
  const word=grid[w.x+w.y*m.width],row=catalogue.get(blockMetatile(word));
  if(!row){review.push({x:w.x,y:w.y,reason:'behavior not reviewed for this bank'});continue;}
  if(row.behavior!==0)continue;
  const peer=warps.find(v=>v!==w&&v.dest_map===w.dest_map&&String(v.dest_warp_id)===String(w.dest_warp_id)&&int(v.x,0,m.width-1)&&int(v.y,0,m.height-1)&&Math.abs(w.x-v.x)+Math.abs(w.y-v.y)<=2&&[0x60,0x61,0x62,0x63,0x64,0x65,0x69].includes(catalogue.get(blockMetatile(grid[v.x+v.y*m.width]))?.behavior));
  review.push({x:w.x,y:w.y,reason:peer?'ordinary tile beside a native warp; may be intentional apron':blockCollision(word)?'ordinary solid tile; may be gated or scripted':'ordinary walkable tile; review native warp or arrival intent'});
 }
 return {total:warps.length,review,summary:warps.length+' declared warp'+(warps.length===1?'':'s')+' · '+review.length+' ordinary, unknown or outside-layout cell'+(review.length===1?'':'s')+' to review. Other cells have nonzero behavior, not proof of gameplay. No automatic edits.'};
}
export function paintSourceWalkingRule(view,block,original,rule,records){
 if(!int(block,0,65535)||!int(original,0,65535))mapError('Choose a valid source cell.');
 if(rule==='walk')return block&~0xc00;
 if(rule==='block')return (block&~0xc00)|0x400;
 const current=records?.get(blockMetatile(block));
 if(!current)mapError('Native tile behaviour is not verified for this metatile.');
 if(rule==='original'){
  const old=records.get(blockMetatile(original));
  if(!old||old.art!==current.art)mapError('Imported rule belongs to different artwork. Restore that tile separately.');
  return original;
 }
 if(rule==='berry'){
  if(!current.berrySupported||![0,0xa0].includes(current.behavior)||current.encounter||blockElevation(block)!==3)mapError('Choose ordinary ground on a verified native berry-soil engine.');
  if(current.berrySoil)return (block&~0xc00)|0x400;
  const next=[...records.values()].find(r=>r.berrySoil&&r.kind===current.kind&&r.art===current.art&&r.variantMask===current.variantMask&&((r.raw&~r.variantMask)>>>0)===((current.raw&~current.variantMask)>>>0));
  if(!next||!allowedMapIds(view).includes(next.id))mapError('No reviewed Berry soil variant with identical artwork. Choose native soil from the tile palette or use the reviewed source berry tool. A berry-tree event and persistent slot are separate.');
  return (block&0xf000)|0x400|next.id;
 }
 if(rule!=='grass')mapError('Walking rule is not supported by this source profile.');
 if(current.grass)return block&~0xc00;
 // Strictly preserve all graphic tile words, layout/foreground attributes and
 // unknown bits; only the behaviour and verified encounter type may differ.
 const next=[...records.values()].find(r=>r.grass&&r.kind===current.kind&&r.art===current.art&&r.variantMask===current.variantMask&&((r.raw&~r.variantMask)>>>0)===((current.raw&~current.variantMask)>>>0));
 if(!next||!allowedMapIds(view).includes(next.id))mapError('No reviewed encounter-grass variant with identical artwork. Choose native grass from the tile palette; shared tile attributes will not be changed.');
 return (block&0xf000)|next.id;
}
// An independent existing object row can change its reviewed movement fields
// without changing a shared layout, event list, coordinates, script or artwork.
const REVIEWED_NPC_MOVEMENT_TYPES=new Set(['MOVEMENT_TYPE_NONE','MOVEMENT_TYPE_LOOK_AROUND','MOVEMENT_TYPE_FACE_UP','MOVEMENT_TYPE_FACE_DOWN','MOVEMENT_TYPE_FACE_LEFT','MOVEMENT_TYPE_FACE_RIGHT','MOVEMENT_TYPE_WANDER_AROUND','MOVEMENT_TYPE_WANDER_UP_AND_DOWN','MOVEMENT_TYPE_WANDER_LEFT_AND_RIGHT','MOVEMENT_TYPE_PB_PATROL']);
export function writeReviewedNativeNpcMovement(files,name,index,identity,{mode,rx,ry}){
 const sourceIndex=sourceMapIndex(files);if(!eventListIsIndependent(files,name,sourceIndex))mapError('Native event ownership is shared.');
 const m=readCanonicalMap(files,name,sourceIndex,false),row=m.doc.parsed.object_events?.[index];
 if(!row||JSON.stringify(row)!==identity||row.trainer_type!=='TRAINER_TYPE_NONE'||String(row.flag??'0')!=='0'||!REVIEWED_NPC_MOVEMENT_TYPES.has(row.movement_type)||!REVIEWED_NPC_MOVEMENT_TYPES.has(mode)||!int(rx,0,15)||!int(ry,0,15))mapError('Native movement fields or identity changed.');
 const changes=[['movement_type',mode],['movement_range_x',rx],['movement_range_y',ry]].map(([key,after])=>({path:['object_events',index,key],before:row[key],after}));
 const out=new Map(files);out.set(m.path,editJSON(m.doc,changes));return out;
}
export function sourceMapView(files,name){
  const index=sourceMapIndex(files),m=readCanonicalMap(files,name,index);const {doc,path,...view}=m;const metatileChoices=mapMetatileChoices(files,m,index);return {...view,metatileChoices,...(metatileChoices.verified?{primarySplit:metatileChoices.split}:{})};
}
// The native map buffer includes a 15×14-tile padding region. Only the
// reviewed Emerald Expansion runtime and compiler are supported for resizing.
export const SOURCE_RESIZE_PROFILE=Object.freeze({'include/fieldmap.h':[2917,0x6cfe28c7],'src/fieldmap.c':[32044,0x098ff6fb],'tools/mapjson/mapjson.cpp':[38460,0x9426fcfc],'include/global.fieldmap.h':[14509,0xbbbf7fc5],'asm/macros/map.inc':[6341,0xd5da9050]});
export function sourceMapResizeCandidate(files,name,index=sourceMapIndex(files),m=readCanonicalMap(files,name,index)){
 for(const [p,[n,crc]] of Object.entries(SOURCE_RESIZE_PROFILE)){const b=files.get(p);if(b?.length!==n||crc32(b)!==crc)mapError('Map expansion needs the reviewed Emerald Expansion runtime and compiler.');}
 if(!/^GAME_VERSION[ \t]*\?=[ \t]*EMERALD[ \t]*\r?$/m.test(fileText(files,'Makefile')))mapError('Map expansion requires the Emerald build.');
 if(index.paths.layouts!=='data/layouts/layouts.json'||index.paths.maps!=='data/maps')mapError('Custom layout location is not reviewed for expansion.');
 const j=m.doc.parsed,l=index.layouts.get(m.layout),layoutDoc=strictJSON(files,index.paths.layouts),layoutIndex=layoutDoc.parsed.layouts.findIndex(x=>x?.id===m.layout);
 if(j.map_type!=='MAP_TYPE_INDOOR'||l.layout_version!=='emerald'||j.shared_events_map||j.shared_scripts_map)mapError('Only ordinary Emerald indoor layouts can expand here.');
 if(m.owners.length!==1||m.owners[0]!==name||[...index.layouts.values()].filter(x=>x.blockdata_filepath===m.blockdata).length!==1||[...index.layouts.values()].some(x=>x.border_filepath===m.blockdata))mapError('Shared layout or binary cannot expand.');
 if(j.connections!==null&&(!Array.isArray(j.connections)||j.connections.length))mapError('Connected maps cannot expand here.');
 for(const other of index.names){const d=mapDocument(files,other,index).j;if(other!==name&&d.id===m.id)mapError('Duplicate map identity.');if(d.connections!==null&&d.connections!==0&&!Array.isArray(d.connections))mapError('Unreviewed map connection table.');if((d.connections||[]).some(c=>!c||!pathName(c.map)||c.map===m.id))mapError('Incoming or unknown connection prevents expansion.');}
 for(const list of EVENT_LISTS){if(!Array.isArray(j[list])||j[list].some(e=>!e||!int(e.x,0,m.width-1)||!int(e.y,0,m.height-1)))mapError('Unreviewed existing event coordinates.');}
 const bp=l.border_filepath,border=typeof bp==='string'&&bp.startsWith(index.paths.layoutFolder+'/')&&files.get(layoutPath(bp));if(!(border instanceof Uint8Array)||border.length!==8||layoutIndex<0||[...index.layouts.values()].some(x=>x.blockdata_filepath===bp))mapError('Layout or native 2×2 border geometry is unverified.');
 return {layoutIndex,mapCrc:crc32(files.get(m.path)),layoutCrc:crc32(enc.encode(JSON.stringify(l))),blocksCrc:crc32(files.get(m.blockdata)),borderCrc:crc32(border)};
}
const validResizeSize=(w,h,ow,oh)=>int(w,ow,512)&&int(h,oh,512)&&(w!==ow||h!==oh)&&(w+15)*(h+14)<=10240;
export function previewSourceMapResize(view,width,height,fill){
 if(!validResizeSize(width,height,view.width,view.height))mapError('Grow right/down only, within the native padded map buffer (10,240 cells).');
 if(!int(fill,0,65535)||!view.blocks.includes(fill))mapError('Choose an existing complete tile including collision and elevation.');
 const blocks=Array(width*height).fill(fill);for(let y=0;y<view.height;y++)for(let x=0;x<view.width;x++)blocks[y*width+x]=view.blocks[y*view.width+x];return{width,height,blocks,added:blocks.length-view.blocks.length};
}
export function snapshotSourceMapResize(files,name,width,height,fill){const index=sourceMapIndex(files),m=readCanonicalMap(files,name,index),binding=sourceMapResizeCandidate(files,name,index,m);previewSourceMapResize(m,width,height,fill);return{name:m.name,id:m.id,layout:m.layout,width:m.width,height:m.height,blockdata:m.blockdata,owners:m.owners,cells:[],flags:[],events:[],resize:{...binding,width,height,fill}};}
// Append an independent source room without reusing or renumbering any native
// map/layout IDs. Copy only geometry, reviewed header and optional fixed exits.
export const SOURCE_CREATE_PROFILE=Object.freeze({...SOURCE_RESIZE_PROFILE,'map_data_rules.mk':[2872,0x7bfe66f9],'tools/mapjson/required_map_defines.json':[40440,0x2b0cfcc8],'tools/mapjson/json11.cpp':[24938,0xcb3c4f99],'tools/mapjson/json11.h':[9229,0x9eb0f4d4],'tools/mapjson/mapjson.h':[667,0x1a4026b5],'include/constants/maps.h':[1164,0x24c646a6]});
const CREATE_HEADER_SYMBOLS=['music','region','region_map_section','weather','map_type','battle_scene'],CREATE_HEADER_FLAGS=['requires_flash','allow_cycling','allow_escaping','allow_running','show_map_name'];
const createName=/^[A-Za-z][A-Za-z0-9_]{1,39}$/;
function createLabels(raw){if(typeof raw!=='string'||!createName.test(raw)||/__/u.test(raw)||raw.endsWith('_'))mapError('Use 2–40 letters, numbers and single underscores, beginning with a letter.');const key=raw.replace(/([a-z0-9])([A-Z])/g,'$1_$2').toUpperCase();return{name:'PB_'+raw,id:'MAP_PB_'+key,layout:'LAYOUT_PB_'+key,layoutName:'PB_'+raw+'_Layout',scripts:'PB_'+raw+'_MapScripts'};}
export function sourceMapCreateTemplate(files,template,index=sourceMapIndex(files),m=readCanonicalMap(files,template,index)){
 for(const [p,[n,crc]] of Object.entries(SOURCE_CREATE_PROFILE)){const b=files.get(p);if(b?.length!==n||crc32(b)!==crc)mapError('New rooms need the reviewed Emerald Expansion map compiler and runtime.');}
 if(index.paths.groups!=='data/maps/map_groups.json'||index.paths.layoutFolder!=='data/layouts')mapError('Custom source group/layout paths are not reviewed for room creation.');
 const base=sourceMapResizeCandidate(files,template,index,m),j=m.doc.parsed,l=index.layouts.get(m.layout),groups=strictJSON(files,index.paths.groups),layouts=strictJSON(files,index.paths.layouts),required=strictJSON(files,'tools/mapjson/required_map_defines.json').parsed;
 if(j.region!=='REGION_HOENN'||!CREATE_HEADER_SYMBOLS.every(k=>pathName(j[k]))||!CREATE_HEADER_FLAGS.every(k=>typeof j[k]==='boolean')||!pathName(l.primary_tileset)||!pathName(l.secondary_tileset)||(m.width+15)*(m.height+14)>10240)mapError('Template header or native map capacity is not reviewed.');
 const group=groups.parsed.group_order.find(k=>groups.parsed[k].includes(template)),groupIndex=groups.parsed.group_order.indexOf(group),groupRows=groups.parsed[group];if(!/^gMapGroup_Indoor[A-Za-z0-9_]+$/.test(group)||group.endsWith('_Frlg')||!int(groupIndex,0,254)||!int(groupRows.length,1,254)||required.required_maps.some(r=>r[1]===groupIndex))mapError('Choose an ordinary Hoenn indoor group with an unreserved map slot.');
 const names=new Set(),ids=new Set();for(const n of index.names){const d=mapDocument(files,n,index).j;if(d.name!==n||names.has(n.toUpperCase())||ids.has(d.id))mapError('Ambiguous existing native map labels.');names.add(n.toUpperCase());ids.add(d.id);if(groupRows.includes(n)&&d.region!=='REGION_HOENN')mapError('Mixed-region group is not supported.');}
 const rows=layouts.parsed.layouts,labels=new Set();if(!int(rows.length,1,65533)||rows.some(x=>!x||!pathName(x.id)||!pathName(x.name)||labels.has(x.name)||!files.has(layoutPath(x.border_filepath))||!files.has(layoutPath(x.blockdata_filepath))||(labels.add(x.name),false)))mapError('Layout table contains an ambiguous or missing native row.');
 const host=fileText(files,'data/event_scripts.s'),anchor='\t.include "data/maps/'+template+'/scripts.inc"';if(host.split('\n').filter(x=>x.replace(/\r$/,'')===anchor).length!==1)mapError('Original map script include is not uniquely located.');
 let depth=0;for(const line of host.split(/\r?\n/)){if(/^\s*#\s*if(?:def|ndef)?\b/.test(line))depth++;if(/^\s*#\s*endif\b/.test(line))depth--;if(line===anchor&&depth!==0)mapError('Template script is inside a conditional include block.');}if(depth!==0)mapError('Unbalanced source script includes.');
 const exits=[];for(let i=0;i<j.warp_events.length;i++){const row=j.warp_events[i];if(!row||Object.keys(row).sort().join(',')!=='dest_map,dest_warp_id,elevation,x,y'||!int(row.elevation,0,15))continue;const targetName=index.names.find(n=>mapDocument(files,n,index).j.id===row.dest_map);if(!targetName||targetName===template)continue;try{const t=mapDocument(files,targetName,index).j;if(t.region!=='REGION_HOENN')continue;const targets=sourceMapWarpTargets(files,template,i,targetName,index);const target=targets.find(v=>v.targetIndex===warpIndex(row.dest_warp_id));if(!target)continue;exits.push({index:i,x:row.x,y:row.y,targetName,targetId:row.dest_map,targetIndex:target.targetIndex,targetX:target.x,targetY:target.y,targetIdentity:target.targetIdentity});}catch{}}
 return{template,group,groupIndex,mapIndex:groupRows.length,layoutIndex:rows.length+1,width:m.width,height:m.height,primary:m.primaryTileset,secondary:m.secondaryTileset,exits,mapCrc:base.mapCrc,layoutCrc:base.layoutCrc,blocksCrc:base.blocksCrc,borderCrc:base.borderCrc,groupsCrc:crc32(files.get(index.paths.groups)),layoutsCrc:crc32(files.get(index.paths.layouts)),scriptsCrc:crc32(files.get('data/event_scripts.s'))};
}
export function snapshotSourceMapCreate(files,template,raw,exitIndex=-1){const labels=createLabels(raw),index=sourceMapIndex(files),m=readCanonicalMap(files,template,index),t=sourceMapCreateTemplate(files,template,index,m),required=strictJSON(files,'tools/mapjson/required_map_defines.json').parsed;
 if(!int(exitIndex,-1,254)||exitIndex!==-1&&!t.exits.some(x=>x.index===exitIndex))mapError('Select a reviewed fixed exit or no exit.');
 const collisionIds=new Set([...index.names.map(n=>mapDocument(files,n,index).j.id),...required.required_maps.map(r=>r[0]),...required.required_layouts,...index.layouts.keys(),...[...index.layouts.values()].map(l=>l.name)].map(x=>x.toUpperCase()));const allLabels=[labels.name,labels.id,labels.layout,labels.layoutName,labels.scripts,labels.name+'_MapEvents',labels.name+'_MapConnections',labels.layoutName+'_Border',labels.layoutName+'_Blockdata'];
 if(allLabels.some(x=>collisionIds.has(x.toUpperCase()))||index.names.some(n=>n.toUpperCase()===labels.name.toUpperCase()))mapError('Map or layout label already exists; choose a different room name.');
 const prefixes=['data/maps/'+labels.name+'/','data/layouts/'+labels.name+'/'].map(x=>x.toLowerCase());if([...files.keys()].some(p=>prefixes.some(q=>p.toLowerCase().startsWith(q))))mapError('Map or layout folder already exists.');
 // Namespace is reserved for this workflow, but scan attached code for an existing
 // declaration/reference before adding symbols; never replace another label.
 const re=new RegExp('\\b(?:'+allLabels.join('|')+')\\b','i');for(const [path,b] of files)if(/\.(?:s|inc|h|c|cpp)$/i.test(path)&&re.test(dec.decode(b)))mapError('The proposed room label is already used by attached source.');
 const {exits,...binding}=t;return{...binding,raw,exitIndex,...labels,...(exitIndex>=0?{exit:exits.find(x=>x.index===exitIndex)}:{})};}
function appendSourceArray(doc,key,value){const span=doc.spans.get(JSON.stringify([key])),arr=doc.parsed[key];if(!span||!Array.isArray(arr)||!arr.length)mapError('Cannot append to the source table.');const last=doc.spans.get(JSON.stringify([key,arr.length-1]));if(!last)mapError('Missing original table entry.');const indent=doc.src.slice(span[0]+1,span[1]-1).match(/^(\r?\n[ \t]+)/)?.[1]??'';return editJSON(doc,[],[{span:[last[1],last[1]],raw:','+indent+JSON.stringify(value)}]);}
function applySourceMapCreate(files,r){const actual=snapshotSourceMapCreate(files,r.template,r.raw,r.exitIndex);if(JSON.stringify(actual)!==JSON.stringify(r))mapError('New-room source binding changed; review the template again.');const index=sourceMapIndex(files),m=readCanonicalMap(files,r.template,index),old=m.doc.parsed,l=index.layouts.get(m.layout),folder='data/maps/'+r.name,layoutFolder='data/layouts/'+r.name;
 const layout={id:r.layout,name:r.layoutName,width:r.width,height:r.height,primary_tileset:r.primary,secondary_tileset:r.secondary,border_filepath:layoutFolder+'/border.bin',blockdata_filepath:layoutFolder+'/map.bin',layout_version:'emerald'};
 const header=Object.fromEntries([...CREATE_HEADER_SYMBOLS,...CREATE_HEADER_FLAGS].map(k=>[k,old[k]]));const warp_events=r.exitIndex<0?[]:[{...old.warp_events[r.exitIndex]}];const map={id:r.id,name:r.name,layout:r.layout,...header,connections:null,object_events:[],warp_events,coord_events:[],bg_events:[]};
 const host=fileText(files,'data/event_scripts.s'),anchor='\t.include "data/maps/'+r.template+'/scripts.inc"',nl=host.includes('\r\n')?'\r\n':'\n';const next=new Map(files);next.set(index.paths.groups,appendSourceArray(strictJSON(files,index.paths.groups),r.group,r.name));next.set(index.paths.layouts,appendSourceArray(strictJSON(files,index.paths.layouts),'layouts',layout));next.set('data/event_scripts.s',enc.encode(host.split(/(\r?\n)/).map(line=>line===anchor?line+nl+'\t.include "'+folder+'/scripts.inc"':line).join('')));next.set(folder+'/map.json',enc.encode(JSON.stringify(map,null,2)+'\n'));next.set(folder+'/scripts.inc',enc.encode(r.scripts+'::\n\t.byte 0\n'));next.set(layout.blockdata_filepath,new Uint8Array(files.get(m.blockdata)));next.set(layout.border_filepath,new Uint8Array(files.get(l.border_filepath)));return{files:next,changedMaps:[{name:r.name,layout:r.layout,created:true,group:r.group,groupIndex:r.groupIndex,mapIndex:r.mapIndex,layoutIndex:r.layoutIndex,width:r.width,height:r.height,template:r.template,exit:r.exit??null,affectedLayoutOwners:[r.name],cells:r.width*r.height,events:warp_events.length,flags:0}]};}
// Map-local copy of a shared native layout. Append a layout ID without
// renumbering any existing IDs; retain the map ID, event arrays, scripts,
// connections, tileset assignments, dimensions and original layout bytes.
const INDEPENDENT_LAYOUT_PROFILES=[
 {'include/fieldmap.h':[3449,0x95f371af],'src/fieldmap.c':[34222,0x973a9522],'tools/mapjson/mapjson.cpp':[37747,0xd90a376a],'include/global.fieldmap.h':[14705,0x05536a5b],'asm/macros/map.inc':[6217,0x404f7e57]},
 SOURCE_RESIZE_PROFILE
];
function eventListIsIndependent(files,name,index=sourceMapIndex(files)){
 const j=mapDocument(files,name,index).j;
 return !j.shared_events_map&&!j.object_events_no_include&&!index.names.some(n=>n!==name&&[name,j.id].includes(mapDocument(files,n,index).j.shared_events_map));
}
export function sourceMapEventsIndependent(files,name){return eventListIsIndependent(files,name);}
function independentLayoutProfile(files,index){
 return index.paths.layouts==='data/layouts/layouts.json'&&index.paths.maps==='data/maps'&&index.paths.layoutFolder==='data/layouts'&&
  /^GAME_VERSION[ \t]*\?=[ \t]*EMERALD[ \t]*\r?$/m.test(fileText(files,'Makefile'))&&
  INDEPENDENT_LAYOUT_PROFILES.some(profile=>Object.entries(profile).every(([p,[len,crc]])=>files.get(p)?.length===len&&crc32(files.get(p))===crc));
}
export function planSourceIndependentLayout(files,name){
 const index=sourceMapIndex(files);if(!independentLayoutProfile(files,index))mapError('An independent layout requires a reviewed Emerald Expansion / Heart & Soul layout compiler.');
 const m=readCanonicalMap(files,name,index),j=m.doc.parsed,l=index.layouts.get(m.layout),table=strictJSON(files,index.paths.layouts);
 if(m.owners.length<2||!m.owners.includes(name)||!m.border||!sourceMapView(files,name).metatileChoices?.verified)mapError('Choose a shared map with verified original tile and border data.');
 if(!eventListIsIndependent(files,name,index)||j.shared_scripts_map||!EVENT_LISTS.every(k=>Array.isArray(j[k])))mapError('Map event or script ownership is shared; review it separately.');
 if(!['emerald','frlg'].includes(l.layout_version)||table.parsed.layouts.length>=65534||index.names.some(n=>n!==name&&mapDocument(files,n,index).j.id===m.id))mapError('Layout format or map identity is not reviewed.');
 const slug=name.replace(/[^A-Za-z0-9_]/g,'_'),layout='LAYOUT_PB_INDEPENDENT_'+slug.toUpperCase(),layoutName='PB_Independent_'+slug+'_Layout',folder='data/layouts/PB_Independent_'+slug;
 const blockdata=folder+'/map.bin',border=folder+'/border.bin';
 if(!pathName(layout)||!pathName(layoutName)||table.parsed.layouts.some(r=>r?.id===layout||r?.name===layoutName||[r?.blockdata_filepath,r?.border_filepath].some(p=>p===blockdata||p===border))||files.has(blockdata)||files.has(border))mapError('Independent layout name is already in use; attach its reviewed source instead.');
 return {name,id:m.id,baseLayout:m.layout,baseBlockdata:m.blockdata,baseBorder:m.border.path,owners:[...m.owners],layout,layoutName,blockdata,border,width:m.width,height:m.height,layoutCrc:crc32(enc.encode(JSON.stringify(l))),blocksCrc:crc32(files.get(m.blockdata)),borderCrc:crc32(files.get(m.border.path))};
}
export function validateSourceIndependentLayouts(settings){
 const rows=settings?.sourceIndependentLayouts;if(rows===undefined)return;
 if(!Array.isArray(rows)||rows.length>32||new Set(rows.map(r=>r?.name)).size!==rows.length||new Set(rows.map(r=>r?.layout)).size!==rows.length)mapError('Invalid independent layouts.');
 for(const r of rows){if(!r||Object.keys(r).length!==15||![r.name,r.id,r.baseLayout,r.layout,r.layoutName].every(pathName)||!Array.isArray(r.owners)||r.owners.length<2||r.owners.length>4096||!r.owners.includes(r.name)||new Set(r.owners).size!==r.owners.length||r.owners.some(x=>!pathName(x))||!int(r.width,1,512)||!int(r.height,1,512)||r.width*r.height>CELLS_MAX||![r.layoutCrc,r.blocksCrc,r.borderCrc].every(n=>int(n,0,0xffffffff)))mapError('Invalid independent layout binding.');for(const p of [r.baseBlockdata,r.baseBorder,r.blockdata,r.border])layoutPath(p);}
 if(rows.length&&(settings.mapCreate||settings.sourceLayerClones?.length||settings.tilesetBvdEdits?.length||settings.tilesetPaletteEdits?.length||settings.sourceDoorwayRuleEdits?.length))mapError('Export the independent layout before applying native bank or structural doorway changes.');
}
export function applySourceIndependentLayouts(original,settings){
 validateSourceIndependentLayouts(settings);let files=original;
 for(const r of settings.sourceIndependentLayouts||[]){
  const actual=planSourceIndependentLayout(files,r.name);if(JSON.stringify(actual)!==JSON.stringify(r))mapError('Original shared map layout changed. Reattach and review before making independent.');
  const index=sourceMapIndex(files),entry=mapDocument(files,r.name,index),row=index.layouts.get(r.baseLayout),out=new Map(files);
  out.set(index.paths.layouts,appendSourceArray(strictJSON(files,index.paths.layouts),'layouts',{...row,id:r.layout,name:r.layoutName,blockdata_filepath:r.blockdata,border_filepath:r.border}));
  out.set(entry.path,editJSON(entry.doc,[{path:['layout'],before:r.baseLayout,after:r.layout}]));
  out.set(r.blockdata,files.get(r.baseBlockdata).slice());out.set(r.border,files.get(r.baseBorder).slice());
  const v=sourceMapView(out,r.name);if(v.owners.length!==1||v.owners[0]!==r.name||v.id!==r.id||v.width!==r.width||v.height!==r.height||v.layout!==r.layout||v.blockdata!==r.blockdata||v.border?.path!==r.border||crc32(out.get(r.blockdata))!==r.blocksCrc||crc32(out.get(r.border))!==r.borderCrc)mapError('Independent layout validation failed.');
  files=out;
 }
 return files;
}
export function validateSourceMapEdits(s){
 validateSourceIndependentLayouts(s);
 const r=s?.mapCreate;if(r!==undefined){if(!r||!pathName(r.template)||!createName.test(r.raw)||!pathName(r.name)||!pathName(r.id)||!pathName(r.layout)||!pathName(r.layoutName)||!pathName(r.scripts)||!pathName(r.group)||!int(r.groupIndex,0,254)||!int(r.mapIndex,1,254)||!int(r.layoutIndex,2,65534)||!int(r.width,1,512)||!int(r.height,1,512)||(r.width+15)*(r.height+14)>10240||!pathName(r.primary)||!pathName(r.secondary)||!int(r.exitIndex,-1,254)||!['mapCrc','layoutCrc','blocksCrc','borderCrc','groupsCrc','layoutsCrc','scriptsCrc'].every(k=>int(r[k],0,0xffffffff))||s.mapEdits?.length)mapError('Invalid new room or conflicting map edits. Export this creation first.');}
 const a=s?.mapEdits;if(a===undefined)return;if(!Array.isArray(a)||a.length>128)mapError('Invalid saved source-map edits.');
 const names=new Set();let count=0;
 for(const e of a){
   if(!e||!pathName(e.name)||names.has(e.name)||!pathName(e.layout)||!pathName(e.id)||!Array.isArray(e.cells)||!Array.isArray(e.flags)||!Array.isArray(e.events)||!Array.isArray(e.owners)||e.owners.length>4096||e.owners.some(n=>!pathName(n))||new Set(e.owners).size!==e.owners.length||!int(e.width,1,512)||!int(e.height,1,512)||e.width*e.height>CELLS_MAX)mapError('Invalid saved map binding.');
   layoutPath(e.blockdata);names.add(e.name);const connections=e.connections??[];if(!Array.isArray(connections)||connections.length>256||e.flags.length>MAP_HEADER_FLAGS.length||e.events.length>256||(count+=e.cells.length+e.flags.length+e.events.length+connections.length*2)>EDITS_MAX)mapError('Too many edits; export this batch first.');
   const cells=new Set(),flags=new Set(),events=new Set();
   for(const c of e.cells){if(!c||!int(c.at,0,e.width*e.height-1)||cells.has(c.at)||!int(c.before,0,65535)||!int(c.after,0,65535)||c.before===c.after)mapError('Invalid cell edit.');cells.add(c.at);}
   for(const f of e.flags){if(!f||!MAP_HEADER_FLAGS.includes(f.key)||flags.has(f.key)||typeof f.before!=='boolean'||typeof f.after!=='boolean'||f.before===f.after)mapError('Invalid header edit.');flags.add(f.key);}
   for(const v of e.events){const key=v?.list+':'+v?.index;if(!v||!EVENT_LISTS.includes(v.list)||!int(v.index,0,255)||events.has(key)||typeof v.identity!=='string'||v.identity.length>4096||![v.beforeX,v.afterX].every(n=>int(n,0,e.width-1))||![v.beforeY,v.afterY].every(n=>int(n,0,e.height-1)))mapError('Invalid event position edit.');const fields=v.fields??[];if(!Array.isArray(fields)||fields.length>eventPropertyKeys(v.list).length||new Set(fields.map(f=>f?.key)).size!==fields.length||fields.some(f=>!f||!eventPropertyKeys(v.list).includes(f.key)||!validEventProperty(v.list,f.key,f.before)||!validEventProperty(v.list,f.key,f.after)||typeof f.before!==typeof f.after||f.before===f.after||f.missing!==undefined&&(f.missing!==true||v.list!=='bg_events'||!own(BG_DEFAULTS,f.key)||BG_DEFAULTS[f.key]!==f.before))||v.beforeX===v.afterX&&v.beforeY===v.afterY&&!fields.length)mapError('Invalid event property edit.');events.add(key);}
   const seams=new Set();for(const c of connections){if(!c||!int(c.index,0,255)||seams.has(c.index)||!pathName(c.targetName)||c.targetName===e.name||!pathName(c.targetId)||!pathName(c.targetLayout)||!int(c.targetIndex,0,255)||!own(OPPOSITE,c.direction)||typeof c.identity!=='string'||c.identity.length>4096||typeof c.mirrorIdentity!=='string'||c.mirrorIdentity.length>4096||!int(c.min,-511,0)||!int(c.max,0,511)||!int(c.before,c.min,c.max)||!int(c.after,c.min,c.max)||c.before===c.after)mapError('Invalid connection offset edit.');seams.add(c.index);}
   const n=e.newConnection;if(n!==undefined&&(!n||!pathName(n.targetName)||n.targetName===e.name||!pathName(n.targetId)||!pathName(n.targetLayout)||!own(OPPOSITE,n.direction)||!int(n.width,1,512)||!int(n.targetWidth,1,512)||!int(n.offset,1-n.targetWidth,n.width-1)))mapError('Invalid new connection.');
   const r=e.removedConnection;if(r!==undefined&&(!r||!int(r.index,0,255)||seams.has(r.index)||!pathName(r.targetName)||r.targetName===e.name||!pathName(r.targetId)||!pathName(r.targetLayout)||!int(r.targetIndex,0,255)||!own(OPPOSITE,r.direction)||typeof r.identity!=='string'||r.identity.length>4096||typeof r.mirrorIdentity!=='string'||r.mirrorIdentity.length>4096||!int(r.min,-511,0)||!int(r.max,0,511)||!int(r.offset,r.min,r.max)||e.newConnection))mapError('Invalid removed connection or conflicting structural changes.');
   const d=e.objectDuplicate;if(d!==undefined&&(!d||!int(d.sourceIndex,0,253)||!int(d.localId,2,254)||!int(d.capacity,d.localId,254)||!int(d.x,0,e.width-1)||!int(d.y,0,e.height-1)||!int(d.destinationBlock,0,65535)||!pathName(d.script)||typeof d.sourceIdentity!=='string'||d.sourceIdentity.length>4096||typeof d.objectRow!=='string'||d.objectRow.length>4096||typeof d.scriptBody!=='string'||d.scriptBody.length>256||e.cells.length||e.events.length))mapError('Invalid object duplication or conflicting local changes.');
   const warps=e.warpDestinations??[];if(!Array.isArray(warps)||warps.length>255||(count+=warps.length+warps.filter(w=>w?.reciprocal).length)>EDITS_MAX||new Set(warps.map(w=>w?.index)).size!==warps.length||warps.some(w=>!w||!int(w.index,0,254)||typeof w.sourceIdentity!=='string'||w.sourceIdentity.length>4096||!pathName(w.beforeMap)||!int(warpIndex(w.beforeWarp),0,254)||!pathName(w.targetName)||!pathName(w.targetId)||!pathName(w.targetLayout)||!int(w.targetIndex,0,254)||typeof w.targetIdentity!=='string'||w.targetIdentity.length>4096||!int(w.x,0,511)||!int(w.y,0,511)||typeof w.returns!=='boolean'||w.targetName===e.name&&w.targetIndex===w.index||(w.reciprocal!==undefined&&w.reciprocal!==true)||w.beforeMap===w.targetId&&warpIndex(w.beforeWarp)===w.targetIndex&&(!w.reciprocal||w.returns)))mapError('Invalid destination warp edit.');
   if(e.border!==undefined){
     const b=e.border;if(!b||!int(b.width,1,16)||!int(b.height,1,16)||!Array.isArray(b.owners)||!b.owners.includes(e.name)||b.owners.length>4096||b.owners.some(x=>!pathName(x))||new Set(b.owners).size!==b.owners.length||!Array.isArray(b.tilesets)||b.tilesets.length!==2||b.tilesets.some(x=>x!==null&&!pathName(x))||!Array.isArray(b.cells)||!b.cells.length||b.cells.length>b.width*b.height||(count+=b.cells.length)>EDITS_MAX)mapError('Invalid border binding.');
     layoutPath(b.path);const seen=new Set();for(const c of b.cells){if(!c||!int(c.at,0,b.width*b.height-1)||seen.has(c.at)||!int(c.before,0,65535)||!int(c.after,0,65535)||c.before===c.after)mapError('Invalid border cell.');seen.add(c.at);}
   }
   if(e.resize!==undefined){const r=e.resize;if(!r||!validResizeSize(r.width,r.height,e.width,e.height)||!int(r.fill,0,65535)||!int(r.layoutIndex,0,65535)||!['mapCrc','layoutCrc','blocksCrc','borderCrc'].every(k=>int(r[k],0,0xffffffff))||e.owners.length!==1||e.owners[0]!==e.name||e.cells.length||e.flags.length||e.events.length||connections.length||e.border||e.newConnection||e.removedConnection||e.warpDestinations?.length||e.objectDuplicate||a.some(x=>x.newConnection?.targetName===e.name))mapError('Invalid map expansion or conflicting map edits.');}
   if(!e.cells.length&&!e.flags.length&&!e.events.length&&!connections.length&&!e.border&&!e.newConnection&&!e.removedConnection&&!e.warpDestinations?.length&&!e.objectDuplicate&&!e.resize)mapError('Empty saved map edit.');
 }
}
export function snapshotSourceMapEdit(view,{blocks=view.blocks,header=view.header,events=view.events,connections=view.connections??[],newConnection,removeConnectionIndex,warpDestinations=[],objectDuplicate,borderBlocks=view.border?.blocks,allowSharedBorder=false,allowShared=false}={}){
 const e={name:view.name,id:view.id,layout:view.layout,width:view.width,height:view.height,blockdata:view.blockdata,owners:[...view.owners],cells:[],flags:[],events:[]};
 if(!Array.isArray(blocks)||blocks.length!==view.blocks.length||blocks.some(n=>!int(n,0,65535)))mapError('Invalid cell grid.');
 blocks.forEach((after,at)=>{const before=view.blocks[at];if(after!==before)e.cells.push({at,before,after});});
 if(e.cells.length&&view.owners.length>1&&!allowShared)mapError('This layout is shared. Confirm all listed map owners before editing.');
 for(const [key,before] of Object.entries(view.header)){const after=header[key];if(after!==before)e.flags.push({key,before,after});}
 const lookup=new Map(events.map(v=>[v.list+':'+v.index,v]));if(lookup.size!==view.events.length)mapError('Cannot add or remove events in this editor.');
 for(const v of view.events){const next=lookup.get(v.list+':'+v.index);if(!next)mapError('Event selection changed.');const fields=[];for(const [key,before] of Object.entries(v.properties??{})){const after=next.properties?.[key]??before;if(!validEventProperty(v.list,key,after)||typeof after!==typeof before||key==='item'&&!view.backgroundItemChoices?.some(c=>c.id===after))mapError('Invalid event property value.');if(after!==before)fields.push({key,before,after,...(v.defaulted?.includes(key)?{missing:true}:{})});}if(Object.keys(next.properties??{}).some(k=>!own(v.properties??{},k)))mapError('Cannot add event property.');if(next.x!==v.x||next.y!==v.y||fields.length)e.events.push({list:v.list,index:v.index,identity:v.identity,beforeX:v.x,beforeY:v.y,afterX:next.x,afterY:next.y,...(fields.length?{fields}:{})});}
 const current=view.connections??[],nextConnections=new Map(connections.map(c=>[c.index,c]));
 if(connections.length!==current.length||nextConnections.size!==current.length)mapError('Cannot add or remove connections in this editor.');
 for(const c of current){const n=nextConnections.get(c.index);if(!n)mapError('Connection selection changed.');if(n.offset!==c.offset){const {offset,...binding}=c;(e.connections??=[]).push({...binding,before:offset,after:n.offset});}}
 if(newConnection!==undefined)e.newConnection=newConnection;
 if(objectDuplicate!==undefined)e.objectDuplicate={...objectDuplicate};
 if(warpDestinations.length)e.warpDestinations=warpDestinations.map(w=>({...w}));
 if(removeConnectionIndex!==undefined){const r=current.find(c=>c.index===removeConnectionIndex);if(!r)mapError('Select a verified reciprocal connection.');e.removedConnection={...r};}
 if(view.border){const {blocks:original,...binding}=view.border;
   if(!Array.isArray(borderBlocks)||borderBlocks.length!==original.length||borderBlocks.some(n=>!int(n,0,65535)))mapError('Invalid border grid.');
   const cells=original.flatMap((before,at)=>before===borderBlocks[at]?[]:[{at,before,after:borderBlocks[at]}]);
   if(cells.length){if(binding.owners.length>1&&!allowSharedBorder)mapError('Confirm all shared border owners before editing.');e.border={...binding,cells};}
 }
 if(!e.cells.length&&!e.flags.length&&!e.events.length&&!e.connections?.length&&!e.border&&!e.newConnection&&!e.removedConnection&&!e.warpDestinations?.length&&!e.objectDuplicate)return null;validateSourceMapEdits({mapEdits:[e]});return e;
}
const independentLayoutReport=r=>({name:r.name,layout:r.layout,affectedLayoutOwners:[r.name],cells:0,flags:0,events:0,independentLayout:{previousLayout:r.baseLayout,previousOwners:[...r.owners],newLayout:r.layout}});
export function applySourceMapEdits(files,settings){
 validateSourceMapEdits(settings);files=applySourceIndependentLayouts(files,settings);for(const e of settings.sourceLayerClones||[])if(e.crossBank&&!settings.sourceDoorwayRuleEdits?.some(r=>r.kind===(e.sharedOwners?'south-exit-shared-cross':'south-exit-cross')&&r.name===e.name&&r.at===e.warpAt&&r.newId===e.newId&&r.warpIdentity===e.warpIdentity&&r.sharedOwners===e.sharedOwners))mapError('A cross-bank South exit needs its original queued selected cell. Remove or reapply that rule before exporting.');files=applySourceLayerClones(files,settings);if(settings.sourceDoorwayRuleEdits?.length&&(settings.mapCreate||!settings.mapEdits?.length))mapError('A doorway rule needs its queued selected cell.');if(settings.mapCreate)return applySourceMapCreate(files,settings.mapCreate);if(!settings.mapEdits?.length)return {files,changedMaps:(settings.sourceIndependentLayouts||[]).map(independentLayoutReport)};
 const index=sourceMapIndex(files),planned=new Map(),changedMaps=[],seenBlocks=new Set(),jsonPlanned=new Map(),newSeams=new Map(),objectAdds=new Map();
 // A queued event move or destination edit cannot invalidate a just-authored
 // warp variant. Review that warp separately before changing endpoints.
 const reviewedWarps=[];
 for(const c of settings.sourceLayerClones||[])if(c.behaviorKind==='south-exit'&&!c.crossBank)reviewedWarps.push([c.name,sourceSouthExitBinding(files,c.name,c.warpAt,index)]);
 const doorwayKeys=new Set(),sharedDoorwayKeys=new Set();
 for(const r of settings.sourceDoorwayRuleEdits||[]){
  const c=r.kind==='south-exit-shared-cross'?sourceSharedSouthExitCloneCandidate(files,r.name,r.at):r.kind==='south-exit-cross'?sourceSouthExitCloneCandidate(files,r.name,r.at):sourceNonAnimatedDoorwayCloneCandidate(files,r.name,r.at);
  if(c.edit||!c.rule||Object.keys(r).some(k=>r[k]!==c.rule[k]))mapError('Original doorway cell, native variant or source/return identity changed. Reattach and review.');
  const e=settings.mapEdits.find(e=>e.name===r.name),cell=e?.cells.find(c=>c.at===r.at);
  if(!cell||cell.before!==r.block||cell.after!==((r.block&0xfc00)|r.newId))mapError('A doorway rule requires its exact selected map cell with collision and elevation retained.');
  doorwayKeys.add(r.name+':'+r.at);
  if(r.kind==='south-exit-shared-cross'){
   sharedDoorwayKeys.add(r.name+':'+r.at);
   // No simultaneous map header/event/border/ordinary grid edit on a
   // shared source layout or any return layout; only individually bound
   // shared South exit cells queued through one canonical owner.
   const owners=new Set(r.sharedOwners.split(',')),returnPaths=new Set(c.crossBindings.map(x=>x.targetBlockdata));
   for(const q of settings.mapEdits){
    if(returnPaths.has(q.blockdata)||q.name!==r.name&&(owners.has(q.name)||q.blockdata===c.blockdata))mapError('A queued edit conflicts with a shared South exit owner or its return layout. Export separately.');
    if(q.name===r.name&&(q.flags.length||q.events.length||q.connections?.length||q.border||q.resize||q.newConnection||q.removedConnection||q.objectDuplicate||q.warpDestinations?.length||q.cells.some(v=>!settings.sourceDoorwayRuleEdits.some(x=>x.kind==='south-exit-shared-cross'&&x.name===q.name&&x.at===v.at&&x.sharedOwners===r.sharedOwners))))mapError('Shared South exit cells must be queued separately from other map edits.');
   }
   for(const row of c.crossBindings)reviewedWarps.push([row.name,row.binding]);
  }else reviewedWarps.push([r.name,c.crossBinding??sourceWarpThresholdBinding(files,r.name,r.at,index,'nonanimated-door')]);
 }
 for(const [name,v] of reviewedWarps){
  const endpoints=new Set([name+':'+v.warpIndex,v.targetName+':'+v.targetIndex,...(v.extraWarpIndex===undefined?[]:[name+':'+v.extraWarpIndex])]);
  for(const e of settings.mapEdits){
   if(e.events.some(w=>w.list==='warp_events'&&endpoints.has(e.name+':'+w.index))||(e.warpDestinations||[]).some(w=>endpoints.has(e.name+':'+w.index)||w.reciprocal&&endpoints.has(w.targetName+':'+w.targetIndex)))mapError('A queued move or destination edit affects a reviewed warp. Export or review the warp separately.');
   if(v.targetAt!==null&&(e.resize&&(e.name===name||e.name===v.targetName)||e.name===v.targetName&&e.cells.some(c=>c.at===v.targetAt)||e.name===name&&e.cells.some(c=>v.neighborAt.includes(c.at)&&(v.extraWarpIndex!==undefined||((c.before^c.after)&0xfc00)))))mapError('Queued terrain or resize affects a reviewed doorway approach or return cell. Export or review separately.');
  }
 }
 const warpWrites=new Map(),warpKey=(name,i)=>name+':'+i;
 for(const e of settings.mapEdits)for(const w of e.warpDestinations??[]){
   for(const key of [warpKey(e.name,w.index),...(w.reciprocal?[warpKey(w.targetName,w.targetIndex)]:[])]){
     if(warpWrites.has(key))mapError('Two queued warp edits write the same endpoint; review one pair at a time.');
     warpWrites.set(key,w);
   }
 }
 const warpTokens=(w)=>[{path:['warp_events',w.index,'dest_map'],before:w.beforeMap,after:w.targetId},{path:['warp_events',w.index,'dest_warp_id'],before:w.beforeWarp,after:typeof w.beforeWarp==='string'?String(w.targetIndex):w.targetIndex}];
 const bgFieldAdds=new Map();
 const stageJSON=(path,doc,changes)=>{if(!changes.length)return;const row=jsonPlanned.get(path)??{doc,changes:[],keys:new Set()};for(const c of changes){const key=JSON.stringify(c.path);if(c.before===c.after)continue;if(row.keys.has(key))mapError('Conflicting mirrored connection or JSON edits; edit each seam from one map only.');row.keys.add(key);row.changes.push(c);}jsonPlanned.set(path,row);};
 for(const e of settings.mapEdits){
   const m=readCanonicalMap(files,e.name,index);if(e.id!==m.id||e.layout!==m.layout||e.width!==m.width||e.height!==m.height||e.blockdata!==m.blockdata||JSON.stringify(e.owners)!==JSON.stringify(m.owners))mapError('Layout or ownership changed; reattach and review.');
   if(e.resize){const r=e.resize,actual=sourceMapResizeCandidate(files,e.name,index,m);if(Object.entries(actual).some(([k,v])=>r[k]!==v))mapError('Original map expansion binding changed; reattach and review.');const result=previewSourceMapResize(m,r.width,r.height,r.fill);if(seenBlocks.has(m.blockdata))mapError('Two queued edits write the same layout.');seenBlocks.add(m.blockdata);planned.set(m.blockdata,writeLayoutBlocks(files,{width:r.width,height:r.height,blockdata:m.blockdata},result.blocks).get(m.blockdata));const ld=strictJSON(files,index.paths.layouts);stageJSON(index.paths.layouts,ld,[{path:['layouts',r.layoutIndex,'width'],before:m.width,after:r.width},{path:['layouts',r.layoutIndex,'height'],before:m.height,after:r.height}]);changedMaps.push({name:e.name,layout:m.layout,affectedLayoutOwners:m.owners,cells:0,flags:0,events:0,resize:{before:[m.width,m.height],after:[r.width,r.height],added:result.added,fill:r.fill}});continue;}
   if(e.cells.length){
     if(seenBlocks.has(m.blockdata))mapError('Two queued edits write the same shared layout; combine them in a single map.');
     seenBlocks.add(m.blockdata);
     const allowed=new Set(mapMetatileChoices(files,m,index).ids);const blocks=[...m.blocks];
     for(const c of e.cells){if(blocks[c.at]!==c.before)mapError('Original map cell changed; reattach and review.');if(!allowed.has(blockMetatile(c.after)))mapError('Use only metatiles already present on this original layout or verified in the assigned source banks.');const warpCopy=settings.sourceLayerClones?.find(v=>v.behaviorKind==='south-exit'&&v.newId===blockMetatile(c.after)&&[m.primaryTileset,m.secondaryTileset].includes(v.label));if(warpCopy?.crossBank&&!doorwayKeys.has(e.name+':'+c.at))mapError('Use the South exit rule on every declared cross-bank warp cell.');if(warpCopy){const binding=sourceSouthExitBinding(files,e.name,c.at,index,sharedDoorwayKeys.has(e.name+':'+c.at));if((c.after^binding.block)&0xfc00)mapError('A South exit copy preserves collision and elevation.');}const doorCopy=settings.sourceLayerClones?.find(v=>v.behaviorKind==='nonanimated-door'&&v.newId===blockMetatile(c.after)&&[m.primaryTileset,m.secondaryTileset].includes(v.label));if(doorCopy&&!doorwayKeys.has(e.name+':'+c.at))mapError('Use the non-animated doorway rule on each declared warp cell; ordinary painting cannot bypass its endpoint review.');blocks[c.at]=c.after;}
     planned.set(m.blockdata,writeLayoutBlocks(files,{width:m.width,height:m.height,blockdata:m.blockdata},blocks).get(m.blockdata));
   }
   if(e.border){
     if(!m.border)mapError('Original border is unavailable.');
     const {blocks:original,...binding}=m.border,b=e.border;
     for(const [k,v] of Object.entries(binding))if(JSON.stringify(b[k])!==JSON.stringify(v))mapError('Border binding changed; reattach and review.');
     if(planned.has(b.path))mapError('Two queued edits write the same border.');
     const blocks=[...original],allowed=new Set(mapMetatileChoices(files,m,index).borderIds);
     for(const c of b.cells){if(settings.sourceLayerClones?.some(v=>v.crossBank&&v.newId===blockMetatile(c.after)&&m.secondaryTileset===v.label))mapError('Cross-bank South exit variants cannot be painted into borders.');if(blocks[c.at]!==c.before||!allowed.has(blockMetatile(c.after))||((c.before^c.after)&~1023))mapError('Original border changed, or unsupported metatile or flags.');blocks[c.at]=c.after;}
     planned.set(b.path,writeLayoutBlocks(files,{width:b.width,height:b.height,blockdata:b.path},blocks).get(b.path));
   }
   const changes=e.flags.map(f=>({path:[f.key],before:f.before,after:f.after}));
   for(const v of e.events){const event=m.events.find(x=>x.list===v.list&&x.index===v.index);if(!event||event.identity!==v.identity||event.x!==v.beforeX||event.y!==v.beforeY)mapError('Original event changed; reattach and review.');changes.push({path:[v.list,v.index,'x'],before:v.beforeX,after:v.afterX},{path:[v.list,v.index,'y'],before:v.beforeY,after:v.afterY});const missing={};for(const f of v.fields??[]){if(event.properties[f.key]!==f.before||!!event.defaulted?.includes(f.key)!==!!f.missing)mapError('Original event property changed; reattach and review.');if(f.key==='item'&&!m.backgroundItemChoices?.some(c=>c.id===f.after))mapError('Choose a verified ordinary item; no native item offsets or flags are guessed.');if(f.missing)missing[f.key]=f.after;else changes.push({path:[v.list,v.index,f.key],before:f.before,after:f.after});}if(Object.keys(missing).length){const row=bgFieldAdds.get(m.path)??{doc:m.doc,edits:[]};row.edits.push(appendBackgroundDefaults(m.doc,v.index,missing));bgFieldAdds.set(m.path,row);}}
   for(const w of e.warpDestinations??[]){
     const actual=sourceMapWarpTargets(files,e.name,w.index,w.targetName,index).find(v=>v.targetIndex===w.targetIndex);
     if(!actual||Object.entries(actual).some(([k,v])=>w[k]!==v))mapError('Original or destination warp changed; reattach and review.');
     const landing=settings.mapEdits.find(v=>v.name===w.targetName);
     if(landing?.events.some(v=>v.list==='warp_events'&&v.index===w.targetIndex)||(warpWrites.has(warpKey(w.targetName,w.targetIndex))&&warpWrites.get(warpKey(w.targetName,w.targetIndex))!==w))mapError('Destination warp also has queued edits; export and review that map first.');
     changes.push(...warpTokens(w));
     if(w.reciprocal){
       if(e.events.some(v=>v.list==='warp_events'&&v.index===w.index))mapError('Paired source landing also has queued edits; export and review that map first.');
       const reverse=sourceMapWarpTargets(files,w.targetName,w.targetIndex,e.name,index).find(v=>v.targetIndex===w.index);
       if(!reverse||reverse.sourceIdentity!==w.targetIdentity||reverse.targetIdentity!==w.sourceIdentity)mapError('Original return route changed; reattach and review.');
       const target=mapDocument(files,w.targetName,index);
       stageJSON(target.path,target.doc,warpTokens(reverse));
     }
   }
   for(const c of e.connections??[]){
     const actual=m.connections.find(v=>v.index===c.index);if(!actual)mapError('Original reciprocal connection changed; reattach and review.');
     const {offset,...binding}=actual;
     for(const [k,v] of Object.entries(binding))if(c[k]!==v)mapError('Original reciprocal connection changed; reattach and review.');
     if(c.before!==offset||!int(c.after,actual.min,actual.max))mapError('Connection offset is stale or breaks edge overlap.');
     changes.push({path:['connections',c.index,'offset'],before:offset,after:c.after});
     const target=mapDocument(files,c.targetName,index);
     stageJSON(target.path,target.doc,[{path:['connections',c.targetIndex,'offset'],before:-offset,after:-c.after}]);
   }
   if(e.newConnection){
     const n=e.newConnection,c=sourceMapConnectionCandidate(files,e.name,n.targetName,n.direction,n.offset,index);
     if(Object.entries(c).some(([k,v])=>v!==n[k]))mapError('Original connection layout changed; reattach and review.');
     const target=mapDocument(files,c.targetName,index);
     if(newSeams.has(m.path)||newSeams.has(target.path))mapError('Queue only one new reciprocal connection per map in each export.');
     newSeams.set(m.path,{doc:m.doc,edit:appendConnection(m.doc,{map:c.targetId,offset:c.offset,direction:c.direction})});
     newSeams.set(target.path,{doc:target.doc,edit:appendConnection(target.doc,{map:m.id,offset:-c.offset,direction:OPPOSITE[c.direction]})});
   }
   if(e.removedConnection){
     const r=e.removedConnection,c=m.connections.find(v=>v.index===r.index);
     if(!c||Object.entries(c).some(([k,v])=>v!==r[k]))mapError('Original reciprocal connection changed; reattach and review.');
     const target=mapDocument(files,c.targetName,index);
     if(newSeams.has(m.path)||newSeams.has(target.path))mapError('Queue only one structural connection change per map in each export.');
     newSeams.set(m.path,{doc:m.doc,edit:removeConnection(m.doc,c.index)});
     newSeams.set(target.path,{doc:target.doc,edit:removeConnection(target.doc,c.targetIndex)});
   }
   if(e.objectDuplicate){
     if(settings.mapEdits.some(v=>v.blockdata===m.blockdata&&v.cells.length))mapError('The destination layout has queued cell changes; export and review that layout first.');
     const d=e.objectDuplicate,actual=sourceMapObjectDuplicate(files,e.name,d.sourceIndex,d.x,d.y,index);
     if(Object.entries(actual).some(([k,v])=>d[k]!==v))mapError('Original object, capacity, script or destination changed; reattach and review.');
     objectAdds.set(m.path,{doc:m.doc,edit:appendObject(m.doc,actual.objectRow)});
   }
   stageJSON(m.path,m.doc,changes);
   changedMaps.push({name:e.name,layout:m.layout,affectedLayoutOwners:e.cells.length?m.owners:[],cells:e.cells.length,...(e.border?{borderCells:e.border.cells.length,borderOwners:e.border.owners}:{}),flags:e.flags.length,events:e.events.length+(e.warpDestinations?.length??0)+(e.objectDuplicate?1:0),...(e.objectDuplicate?{objectDuplicate:e.objectDuplicate.localId}:{}),...(e.warpDestinations?.length?{warpDestinations:e.warpDestinations.length,reciprocalWarps:e.warpDestinations.filter(w=>w.reciprocal).map(w=>({sourceIndex:w.index,targetName:w.targetName,targetIndex:w.targetIndex}))}:{}),...(e.connections?.length||e.newConnection||e.removedConnection?{connections:(e.connections?.length??0)+(e.newConnection?1:0)+(e.removedConnection?1:0),mirroredMaps:[...new Set([...(e.connections??[]).map(c=>c.targetName),...(e.newConnection?[e.newConnection.targetName]:[]),...(e.removedConnection?[e.removedConnection.targetName]:[])])]}:{})});
 }
 // Only publish after all rows pass; inputs are never mutated.
 const jsonPaths=new Set([...jsonPlanned.keys(),...newSeams.keys(),...objectAdds.keys(),...bgFieldAdds.keys()]);
 for(const path of jsonPaths){const rows=[jsonPlanned.get(path),newSeams.get(path),objectAdds.get(path),bgFieldAdds.get(path)].filter(Boolean);planned.set(path,editJSON(rows[0].doc,jsonPlanned.get(path)?.changes??[],rows.flatMap(r=>r.edit?[r.edit]:r.edits??[])));}
 const next=new Map(files);for(const [p,b] of planned)next.set(p,b);for(const r of settings.sourceIndependentLayouts||[]){const prior=changedMaps.find(v=>v.name===r.name),report=independentLayoutReport(r);if(prior)prior.independentLayout=report.independentLayout;else changedMaps.push(report);}
 return {files:next,changedMaps};
}


// Porymap 6.3.1 writes a line-oriented key=value project config, and a
// top-level array of sparse prefab metatile selections. Accept the generated
// formats as data only; no scripts, external references, or code execute.
export function parsePorymapConfig(input){
 const src=typeof input==='string'?input:strictDec.decode(input);if(src.length>256*1024)mapError('Porymap config exceeds 256 KiB.');const vals=new Map();
 for(const [i,line] of src.split(/\r?\n/).entries()){const s=line.split('#',1)[0].trim();if(!s)continue;const match=/^([^=]+)=(.*)$/.exec(s);if(!match)mapError('Invalid Porymap config line '+(i+1)+'.');const k=match[1].trim(),v=match[2].trim();if(!k||k.length>256||v.length>8192||vals.has(k))mapError('Invalid or duplicate Porymap config key: '+k);vals.set(k,v);}
 return vals;
}
function safeRelative(p){if(typeof p!=='string'||!p||p.length>512||p.includes('\\')||p.includes('\0')||p.startsWith('/')||/^[a-z]:/i.test(p)||p.split('/').some(x=>!x||x==='.'||x==='..'))mapError('Use a safe relative project path.');return p;}
function porymapPaths(files){
 const cfg=files.has('porymap.project.cfg')?parsePorymapConfig(files.get('porymap.project.cfg')):new Map();
 const entry=(k,d,folder=false)=>{const p=cfg.get('path/'+k)||d;return safeRelative(folder?p.replace(/\/+$/,''):p);};
 const maps=entry('data_map_folders','data/maps',true),groups=entry('json_map_groups','data/maps/map_groups.json'),layouts=entry('json_layouts','data/layouts/layouts.json'),fieldmap=entry('global_fieldmap','include/global.fieldmap.h'),layoutFolder=entry('data_layouts_folders','data/layouts',true),constants=entry('constants_fieldmap','include/fieldmap.h');
 return {cfg,maps,groups,layouts,fieldmap,layoutFolder,constants};
}
export function porymapLayoutEntry(files){return porymapPaths(files).layouts;}
function configInt(v){if(typeof v==='number')return v;if(typeof v==='string'&&/^(?:0[xX][0-9a-fA-F]+|\d+)$/.test(v))return Number(v);return NaN;}
function directDefine(s,key){if(!pathName(key))return null;const found=[...s.matchAll(new RegExp('^\\s*#\\s*define\\s+'+key+'\\b([^\\n]*)$','gm'))];if(found.length!==1)return null;const x=configInt(found[0][1].trim());return Number.isInteger(x)?x:null;}
function porymapSplit(files,paths){const b=files.get(paths.constants);if(!(b instanceof Uint8Array))return null;const s=strictDec.decode(b).replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g,'');const key=paths.cfg.get('ident/define_metatiles_primary')||'NUM_METATILES_IN_PRIMARY',split=directDefine(s,key);if(!int(split,1,1023))return null;const override=paths.cfg.get('global_constant/'+key);if(override!==undefined&&configInt(override)!==split)return null;return split;}
export function porymapPrefabSource(files){
 const cfg=porymapPaths(files).cfg;const path=safeRelative(cfg.get('prefabs_filepath')||'prefabs.json');if(!/\.json$/i.test(path))mapError('Prefab path must be JSON.');
 const bytes=files.get(path);return bytes?{path,text:strictDec.decode(bytes)}:null;
}
export function parsePorymapPrefabs(input){
 const src=typeof input==='string'?input:strictDec.decode(input);if(src.length>1024*1024)mapError('Prefab library exceeds 1 MiB.');
 const doc=strictJSON(new Map([['prefabs.json',enc.encode(src)]]),'prefabs.json').parsed;
 if(!Array.isArray(doc)||doc.length>256)mapError('Use a Porymap prefab array with 0–256 selections.');
 let total=0;return doc.map((p,i)=>{if(!p||typeof p.name!=='string'||p.name.length>200||typeof p.primary_tileset!=='string'||typeof p.secondary_tileset!=='string'||(p.primary_tileset&&!pathName(p.primary_tileset))||(p.secondary_tileset&&!pathName(p.secondary_tileset)))mapError('Invalid prefab '+(i+1)+' tileset/name.');
   const width=configInt(p.width),height=configInt(p.height);if(!int(width,1,128)||!int(height,1,128)||width*height>4096||!Array.isArray(p.metatiles)||!p.metatiles.length||(total+=p.metatiles.length)>32768)mapError('Invalid prefab size.');
   const seen=new Set(),cells=p.metatiles.map(c=>{if(!c)mapError('Invalid prefab cell.');const x=configInt(c.x),y=configInt(c.y),id=configInt(c.metatile_id),collision=configInt(c.collision),elevation=configInt(c.elevation),key=y*width+x;if(!int(x,0,width-1)||!int(y,0,height-1)||!int(id,0,1023)||!int(collision,0,3)||!int(elevation,0,15)||seen.has(key))mapError('Invalid or duplicate prefab cell.');seen.add(key);return{x,y,id,collision,elevation};});
   return{name:p.name,width,height,primaryTileset:p.primary_tileset,secondaryTileset:p.secondary_tileset,cells};
 });
}
// Capture a rectangular selection from the current source grid in Porymap's
// data-only prefab format; the source map and all existing library rows remain unchanged.
export function capturePorymapPrefab(view,blocks,{name,x,y,width,height},existing=null){
 if(typeof name!=='string'||!name.trim()||name.length>200||!pathName(view.primaryTileset)||!pathName(view.secondaryTileset)||
    !int(x,0,view.width-1)||!int(y,0,view.height-1)||!int(width,1,128)||!int(height,1,128)||width*height>4096||
    x+width>view.width||y+height>view.height||!Array.isArray(blocks)||blocks.length!==view.blocks.length)mapError('Choose an in-bounds prefab rectangle and name with verified tilesets.');
 const allowed=new Set(allowedMapIds(view)),metatiles=[];
 for(let dy=0;dy<height;dy++)for(let dx=0;dx<width;dx++){
  const value=blocks[(y+dy)*view.width+x+dx];
  if(!int(value,0,65535)||!allowed.has(blockMetatile(value)))mapError('Prefab contains a cell not verified on the original layout or in assigned source banks.');
  metatiles.push({x:dx,y:dy,metatile_id:blockMetatile(value),collision:blockCollision(value),elevation:blockElevation(value)});
 }
 const row={name:name.trim(),width,height,primary_tileset:view.primaryTileset,secondary_tileset:view.secondaryTileset,metatiles};
 const encoded=JSON.stringify(row);
 // Append before the final array bracket after strict validation. Preserve all
 // original rows verbatim, including unknown fields, escapes and formatting.
 let next;
 if(existing===null)next='['+encoded+']\n';
 else {
  if(typeof existing!=='string')mapError('Invalid existing prefab library.');
  const parsed=parsePorymapPrefabs(existing);
  if(parsed.some(p=>p.name===row.name))mapError('A prefab with this name already exists.');
  const close=existing.lastIndexOf(']');
  next=existing.slice(0,close)+(parsed.length?',':'')+encoded+existing.slice(close);
 }
 parsePorymapPrefabs(next);
 return next;
}
export function stampPorymapPrefab(view,blocks,prefab,x,y){
 if(!prefab||!int(prefab.width,1,128)||!int(prefab.height,1,128)||prefab.width*prefab.height>4096||!Array.isArray(prefab.cells)||!prefab.cells.length||prefab.cells.length>prefab.width*prefab.height||!int(x,0,view.width-1)||!int(y,0,view.height-1)||x+prefab.width>view.width||y+prefab.height>view.height||!Array.isArray(blocks)||blocks.length!==view.blocks.length)mapError('Prefab must fit completely inside the selected layout.');
 if(!view.primaryTileset||!view.secondaryTileset||(prefab.primaryTileset&&prefab.primaryTileset!==view.primaryTileset)||(prefab.secondaryTileset&&prefab.secondaryTileset!==view.secondaryTileset))mapError('Prefab tilesets do not match the selected layout.');
 const next=[...blocks],allowed=new Set(allowedMapIds(view)),seen=new Set();
 for(const c of prefab.cells){
   if(!c||!int(c.x,0,prefab.width-1)||!int(c.y,0,prefab.height-1)||!int(c.id,0,1023)||!int(c.collision,0,3)||!int(c.elevation,0,15)||seen.has(c.y*prefab.width+c.x))mapError('Invalid prefab cell.');seen.add(c.y*prefab.width+c.x);
   if(!allowed.has(c.id))mapError('Prefab uses a tile not yet verified on this original layout or in assigned source banks.');
   if(!prefab.primaryTileset||!prefab.secondaryTileset){
     if(!int(view.primarySplit,1,1023))mapError('Cannot verify wildcard prefab tilesets without the original bank split.');
     if(c.id<view.primarySplit&&!prefab.primaryTileset||c.id>=view.primarySplit&&!prefab.secondaryTileset)mapError('Prefab omits the tileset identity of an occupied cell.');
   }
   next[(y+c.y)*view.width+x+c.x]=c.id|(c.collision<<10)|(c.elevation<<12);
 }
 return next;
}
export function validatePorymapFormats(s){
 if(s?.porymapConfigText!==undefined){if(typeof s.porymapConfigText!=='string')mapError('Invalid Porymap project configuration.');parsePorymapConfig(s.porymapConfigText);}
 if(s?.porymapPrefabsText!==undefined){if(typeof s.porymapPrefabsText!=='string')mapError('Invalid Porymap prefab library.');parsePorymapPrefabs(s.porymapPrefabsText);}
}
export function applyPorymapConfig(files,s){
 if(s?.porymapConfigText===undefined)return files;
 validatePorymapFormats(s);const next=new Map(files);next.set('porymap.project.cfg',enc.encode(s.porymapConfigText));
 // Standalone config import is only applied if the project paths and masks
 // can actually be read. No host path resolution, fallback, or script loading.
 const index=sourceMapIndex(next);for(const name of index.names)mapDocument(next,name,index);for(const l of index.layouts.values()){const path=layoutPath(l.blockdata_filepath);if(!path.startsWith(index.paths.layoutFolder+'/')||!next.has(path))mapError('Configured layout binary is missing or outside the layout folder.');}return next;
}


// Porymap 6.3.1 palette interchange. Source RGB triplets remain intact;
// the GBA display/compiler performs its normal 5-bit conversion.
function paletteError(msg){mapError('Palette: '+msg);}
function rgb(v){return Array.isArray(v)&&v.length===3&&v.every(n=>int(n,0,255));}
function jascSource(text){
 const rows=text.split(/\r?\n/),eol=text.includes('\r\n')?'\r\n':'\n';
 if(rows[rows.length-1]==='')rows.pop();
 if(rows[0]!=='JASC-PAL'||rows[1]!=='0100'||!/^\d+$/.test(rows[2]||''))paletteError('Invalid JASC header.');
 const n=Number(rows[2]);if(!int(n,16,256)||n%16!==0||rows.length!==n+3)paletteError('Expected a complete palette with 16–256 colors, in 16-color banks.');
 const colors=rows.slice(3).map(line=>{const m=/^(\s*)(\d+)([ \t]+)(\d+)([ \t]+)(\d+)(\s*)$/.exec(line);if(!m)paletteError('Invalid JASC color row.');const c=[+m[2],+m[4],+m[6]];if(!rgb(c))paletteError('Color outside RGB range.');return c;});
 return {colors,rows,eol,final:text.endsWith('\n')};
}
export function parsePorymapPalette(name,bytes){
 if(!(bytes instanceof Uint8Array)||bytes.length>16384)paletteError('Invalid or oversized palette input.');
 const ext=String(name).split('.').pop().toLowerCase();let colors=[],format;
 if(ext==='pal'&&new TextDecoder().decode(bytes.subarray(0,8))==='JASC-PAL'){colors=jascSource(strictDec.decode(bytes)).colors;format='JASC-PAL';}
 else if(ext==='pal'){if(bytes.length%4)paletteError('Invalid Advance Map RGBx palette size.');for(let i=0;i<bytes.length;i+=4)colors.push([...bytes.subarray(i,i+3)]);format='Advance Map RGBx';}
 else if(ext==='act'||ext==='tpl'){const start=ext==='tpl'?4:0;if(bytes.length!==768+start||start&&!(bytes[0]===84&&bytes[1]===76&&bytes[2]===80&&bytes[3]===0))paletteError('Invalid ACT/TLP header or exact size.');for(let i=start;i<bytes.length;i+=3)colors.push([...bytes.subarray(i,i+3)]);format=ext==='act'?'Adobe ACT':'Tile Layer Pro';}
 else if(ext==='gpl'){const rows=strictDec.decode(bytes).split(/\r?\n/);if(rows.shift()!=='[APE Palette]')paletteError('Expected Advance Palette Editor header. GNU GPL files are not accepted.');for(const line of rows){if(!line.trim())continue;if(!/^\d+$/.test(line.trim())||!int(Number(line.trim()),0,65535))paletteError('Invalid APE word.');const raw=Number(line.trim()),word=((raw&255)<<8)|(raw>>>8);if(word&0x8000)paletteError('Invalid BGR555 high bit.');colors.push([(word&31)*8,((word>>>5)&31)*8,((word>>>10)&31)*8]);}format='Advance Palette Editor';}
 else paletteError('Choose .pal, .act, .tpl or APE .gpl.');
 if(!int(colors.length,16,256)||colors.length%16||colors.some(c=>!rgb(c)))paletteError('Expected complete 16-color banks, up to 256 colors.');
 return {format,colors,banks:colors.length/16};
}
export function encodePorymapJasc(colors){if(!Array.isArray(colors)||colors.length!==16||colors.some(c=>!rgb(c)))paletteError('Choose exactly one 16-color bank.');return enc.encode('JASC-PAL\r\n0100\r\n16\r\n'+colors.map(c=>c.join(' ')).join('\r\n')+'\r\n');}
function updateJasc(before,colors){
 const data=jascSource(before);if(data.colors.length!==16)paletteError('Source target must be exactly one 16-color JASC file.');
 const parts=before.split(/(\r?\n)/);colors.forEach((c,i)=>{if(c.every((v,j)=>v===data.colors[i][j]))return;const at=(i+3)*2;parts[at]=parts[at].replace(/^(\s*)\d+([ \t]+)\d+([ \t]+)\d+(\s*)$/,(_,a,b,d,e)=>a+c[0]+b+c[1]+d+c[2]+e);});
 return enc.encode(parts.join(''));
}
function palettePath(paths,key,def,folder=false){const p=paths.cfg.get('path/'+key)||def;return safeRelative(folder?p.replace(/\/+$/,''):p);}
function definePaletteCount(files,paths,key,def){
 const src=fileText(files,paths.constants).replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g,'');const sym=paths.cfg.get('ident/'+key)||def,n=directDefine(src,sym),over=paths.cfg.get('global_constant/'+sym);
 if(!int(n,1,16)||over!==undefined&&configInt(over)!==n)paletteError('Unsupported or ambiguous palette bank limits.');return n;
}
function tilesetHeaders(text){
 const map=new Map();for(const m of text.matchAll(/\bconst\s+struct\s+Tileset\s+([A-Za-z_]\w*)\s*=\s*\{([^{}]*)\}\s*;/g)){
  const p=[...m[2].matchAll(/\.palettes\s*=\s*([A-Za-z_]\w*)\s*,/g)],sec=[...m[2].matchAll(/\.isSecondary\s*=\s*(TRUE|FALSE)\s*,/g)];
  if(p.length!==1||sec.length!==1)continue;if(map.has(m[1]))map.set(m[1],null);else map.set(m[1],{symbol:p[0][1],secondary:sec[0][1]==='TRUE'});
 }return map;
}
function paletteArray(graphics,symbol){
 if(!pathName(symbol))paletteError('Unsupported palette symbol.');
 const candidates=[...graphics.matchAll(new RegExp('\\bconst\\s+u16\\s+(?:(?:ALIGNED\\(4\\))\\s+)?'+symbol+'\\s*\\[\\s*(?:\\d+)?\\s*\\]\\s*\\[\\s*16\\s*\\]\\s*=\\s*\\{([^{}]*)\\}\\s*;','g'))];
 if(candidates.length!==1)paletteError('Palette declaration is not a unique direct source bank.');
 const body=candidates[0][1],parts=[];let rest=body;
 const token=/^\s*(?:INCGFX_U16\(\s*"([^"]+\.pal)"\s*,\s*"\.gbapal"\s*\)|INCBIN_U16\(\s*"([^"]+\.gbapal)"\s*\))\s*,?/;
 while(rest.trim()){const m=token.exec(rest);if(!m)paletteError('Palette bank includes unsupported macros or conditional entries.');parts.push({source:m[1]||m[2].replace(/\.gbapal$/,'.pal'),compiled:m[2]||null,reference:m[1]||m[2]});rest=rest.slice(m[0].length);}
 if(!int(parts.length,1,16))paletteError('Invalid direct palette bank count.');return parts;
}
// Stock pokeemerald declares its General bank in src/graphics.c, not
// the tileset header. Opt in only for the read-only artwork preview.
function sourceArtworkGraphics(files,graphicPath,primaryLabel){
 const graphics=fileText(files,graphicPath);
 if(primaryLabel!=='gTileset_General'||!files.has('src/graphics.c')||graphicPath!=='src/data/tilesets/graphics.h')return graphics;
 const core=fileText(files,'src/graphics.c');
 const decls=[...core.matchAll(/\bconst\s+u(?:16|32)\s+(?:ALIGNED\(4\)\s+)?gTileset(?:Tiles|Palettes)_General\s*\[[^;{}]*?=[^;]+;/g)].map(m=>m[0]);
 return decls.length?graphics+'\n'+decls.join('\n'):graphics;
}
export function sourceTilesetPalettes(files,name,preview=false){
 const index=sourceMapIndex(files),view=readCanonicalMap(files,name,index,false),paths=index.paths;
 if(mixedBankVariant(fileText(files,paths.constants).replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g,''))==='upc-frlg'&&index.layouts.get(view.layout).layout_version!=='emerald')paletteError('Converted FRLG palette writing needs separate review; native artwork preview is available.');
 const primary=definePaletteCount(files,paths,'define_pals_primary','NUM_PALS_IN_PRIMARY'),total=definePaletteCount(files,paths,'define_pals_total','NUM_PALS_TOTAL');
 if(primary>=total)paletteError('Palette bank split is not valid.');
 const hp=palettePath(paths,'tilesets_headers','src/data/tilesets/headers.h'),gp=palettePath(paths,'tilesets_graphics','src/data/tilesets/graphics.h'),header=fileText(files,hp),graphics=preview?sourceArtworkGraphics(files,gp,view.primaryTileset):fileText(files,gp),headers=tilesetHeaders(header),slots=[],problems=[];
 for(const bank of [{label:view.primaryTileset,secondary:false,min:0,max:primary},{label:view.secondaryTileset,secondary:true,min:primary,max:total}]){
  try{
   const h=headers.get(bank.label);if(!h||h.secondary!==bank.secondary)paletteError('No unique direct declaration for '+bank.label+'.');
   const array=paletteArray(graphics,h.symbol),aliases=[...headers].filter(([,v])=>v&&v.symbol===h.symbol).map(([k])=>k);
   if([...headers.values()].some(v=>v===null))paletteError('Ambiguous tileset declarations; review source.');
   if(aliases.some(label=>headers.get(label).secondary!==bank.secondary))paletteError('Palette bank is shared across incompatible primary/secondary declarations.');
   const owners=[];for(const n of index.names){const m=mapDocument(files,n,index).j,l=index.layouts.get(m.layout);if(aliases.includes(bank.secondary?l.secondary_tileset:l.primary_tileset))owners.push(n);}
   if(!owners.includes(name))paletteError('Palette ownership unresolved.');
   const folder=palettePath(paths,bank.secondary?'data_secondary_tilesets_folders':'data_primary_tilesets_folders',bank.secondary?'data/tilesets/secondary':'data/tilesets/primary',true);
   for(let slot=bank.min;slot<bank.max;slot++){
    const part=array[slot];if(!part)continue;const p=safeRelative(part.source);if(!p.startsWith(folder+'/')||!p.endsWith('.pal')||graphics.split('"'+part.reference+'"').length!==2)continue;
    // Don't pretend a compiled palette is the editable source. If a generated
    // .gbapal is already attached, reject the ambiguous cached target.
    if(part.compiled&&files.has(part.compiled))continue;
    if(part.compiled){const mk=files.get('graphics_file_rules.mk')||files.get('Makefile');if(!mk||!/\.\w*gbapal\s*:\s*[^\n]*\.pal\b/.test(strictDec.decode(mk)))continue;}
    const b=files.get(p);if(!(b instanceof Uint8Array))continue;let prior;try{prior=strictDec.decode(b);const d=jascSource(prior);if(d.colors.length!==16)continue;
      slots.push({map:name,label:bank.label,slot,path:p,array:h.symbol,owners:[...owners],before:prior,colors:d.colors,graphicsPath:gp,reference:part.reference});
    }catch{}
   }
  }catch(e){problems.push(e.message);}
 }
 return{slots,problems};
}
export function validateSourcePaletteEdits(s){
 const a=s?.tilesetPaletteEdits;if(a===undefined)return;if(!Array.isArray(a)||a.length>128)paletteError('Too many queued palettes.');const seen=new Set();for(const e of a){
 if(!e||!pathName(e.map)||!pathName(e.label)||!pathName(e.array)||!int(e.slot,0,15)||!Array.isArray(e.owners)||!e.owners.length||e.owners.length>4096||e.owners.some(n=>!pathName(n))||new Set(e.owners).size!==e.owners.length||typeof e.before!=='string'||e.before.length>4096||!Array.isArray(e.colors)||e.colors.length!==16||e.colors.some(c=>!rgb(c)))paletteError('Invalid palette edit.');safeRelative(e.path);if(seen.has(e.path))paletteError('Two queued edits for one source palette.');seen.add(e.path);}
}
export function snapshotSourcePaletteEdit(slot,colors,confirmShared=false){
 if(!slot||!Array.isArray(colors)||colors.length!==16||colors.some(c=>!rgb(c)))paletteError('Choose one 16-color bank.');
 if(colors.every((c,i)=>c.every((n,j)=>n===slot.colors[i][j])))return null;
 if(slot.owners.length>1&&!confirmShared)paletteError('Confirm the listed shared map owners.');
 const {map,label,slot:id,path,array,owners,before}=slot,e={map,label,slot:id,path,array,owners:[...owners],before,colors:colors.map(c=>[...c])};validateSourcePaletteEdits({tilesetPaletteEdits:[e]});return e;
}
export function applySourcePaletteEdits(files,s){
 validateSourcePaletteEdits(s);if(!s.tilesetPaletteEdits?.length)return{files,palettes:[]};const planned=new Map(),palettes=[],cache=new Map(),refs=new Map();
 for(const e of s.tilesetPaletteEdits){if(!cache.has(e.map))cache.set(e.map,sourceTilesetPalettes(files,e.map).slots);const slot=cache.get(e.map).find(x=>x.slot===e.slot);
  if(!slot||slot.label!==e.label||slot.array!==e.array||slot.path!==e.path||slot.before!==e.before||JSON.stringify(slot.owners)!==JSON.stringify(e.owners))paletteError('Original palette binding, bytes or ownership changed; review again.');
  refs.set(slot.path,slot.graphicsPath);refs.set(slot.reference,slot.graphicsPath);
  planned.set(e.path,updateJasc(e.before,e.colors));palettes.push({map:e.map,tileSet:e.label,slot:e.slot,path:e.path,owners:e.owners});
 }
 // Verify all queued targets in one scan; known direct references outside their graphics declarations refuse.
 for(const [p,b] of files){if(!(/\.(?:c|h|s|inc|mk)$/i.test(p)||p==='Makefile')||!(b instanceof Uint8Array))continue;for(const m of new TextDecoder().decode(b).matchAll(/"([^"\r\n]+)"/g))if(refs.has(m[1])&&refs.get(m[1])!==p)paletteError('Additional direct reference to palette in '+p+'; review source.');}
 const next=new Map(files);for(const [p,b] of planned)next.set(p,b);return{files:next,palettes};
}

// Advance Map 1.92 .bvd interchange, independently implemented from Porymap
// 6.3.1 AdvanceMapParser::parseMetatiles. Only exact same-family, same-count
// source banks are writable; no resizing, triple-layer conversion or guessed pointers.
const bvdError=m=>{throw Error('Tileset metatiles: '+m);};
const bvdWidth=family=>family==='RSE '?2:family==='FRLG'?4:0;
export function parsePorymapBvd(bytes){
 if(!(bytes instanceof Uint8Array)||bytes.length<26||bytes.length>20488)bvdError('Invalid BVD size.');
 const family=String.fromCharCode(...bytes.slice(-4)),width=bvdWidth(family),v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),n=v.getUint32(0,true);
 if(!width||!int(n,1,1024)||bytes.length!==8+n*(16+width))bvdError('Invalid BVD header, family or exact length.');
 return {family,count:n,tiles:bytes.slice(4,4+n*16),attributes:bytes.slice(4+n*16,-4)};
}
export function encodePorymapBvd(family,tiles,attributes){
 const width=bvdWidth(family),count=tiles?.length/16;
 if(!width||!(tiles instanceof Uint8Array)||!(attributes instanceof Uint8Array)||!int(count,1,1024)||attributes.length!==count*width)bvdError('Invalid exact metatile/attribute pair.');
 const b=new Uint8Array(8+tiles.length+attributes.length);new DataView(b.buffer).setUint32(0,count,true);b.set(tiles,4);b.set(attributes,4+tiles.length);b.set(enc.encode(family),b.length-4);return b;
}
// Field editor over the same original-count BVD bank, not a replacement
// for the raw import. Unsigned masks preserve all reserved attribute bits.
const metatileFields=family=>family==='RSE '?[
 {key:'behavior',mask:0xff,shift:0,max:255},{key:'layer',mask:0xf000,shift:12,max:2}
]:family==='FRLG'?[
 {key:'behavior',mask:0x1ff,shift:0,max:511},{key:'terrain',mask:0x3e00,shift:9,max:3},
 {key:'encounter',mask:0x07000000,shift:24,max:2},{key:'layer',mask:0x60000000,shift:29,max:2}
]:[];
export function sourceMetatileAttributeFields(bytes,index){
 const d=parsePorymapBvd(bytes);if(!int(index,0,d.count-1))bvdError('Choose an existing metatile index.');
 const v=new DataView(d.attributes.buffer,d.attributes.byteOffset,d.attributes.byteLength),w=bvdWidth(d.family),raw=w===2?v.getUint16(index*w,true):v.getUint32(index*w,true);
 const fields=metatileFields(d.family).map(f=>({...f,value:(raw&f.mask)>>>f.shift}));
 return {family:d.family,index,raw,fields};
}
export function editSourceMetatileAttributes(bytes,index,changes){
 const d=parsePorymapBvd(bytes),current=sourceMetatileAttributeFields(bytes,index);
 if(!changes||typeof changes!=='object'||Array.isArray(changes)||Object.keys(changes).some(k=>!current.fields.some(f=>f.key===k)))bvdError('Unknown metatile attribute field.');
 let raw=current.raw;for(const f of current.fields){if(!own(changes,f.key))continue;const n=changes[f.key];if(n===f.value)continue;
  if(!int(n,0,f.max))bvdError('Invalid '+f.key+' value for native attribute packing.');
  raw=((raw&~f.mask)|(n<<f.shift))>>>0;
 }
 const w=bvdWidth(d.family),v=new DataView(d.attributes.buffer,d.attributes.byteOffset,d.attributes.byteLength);
 if(w===2)v.setUint16(index*w,raw,true);else v.setUint32(index*w,raw,true);
 return encodePorymapBvd(d.family,d.tiles,d.attributes);
}
function bvdHeader(src){
 const out=new Map();for(const m of src.matchAll(/\bconst\s+struct\s+Tileset\s+([A-Za-z_]\w*)\s*=\s*\{([^{}]*)\}\s*;/g)){
  const field=k=>[...m[2].matchAll(new RegExp('\\.'+k+'\\s*=\\s*([A-Za-z_]\\w*)\\s*,','g'))],tiles=field('metatiles'),attrs=field('metatileAttributes'),sec=field('isSecondary');
  if(tiles.length!==1||attrs.length!==1||sec.length!==1||!['TRUE','FALSE'].includes(sec[0][1]))continue;
  if(out.has(m[1]))bvdError('Duplicate tileset declaration.');
  out.set(m[1],{tiles:tiles[0][1],attrs:attrs[0][1],secondary:sec[0][1]==='TRUE'});
 }return out;
}
// shared: for reading only. pokeemerald-expansion names one file twice (gMetatiles_InsideBuilding, and gMetatiles_Building which nothing uses).
function bvdPath(src,sym,width,shared=false){
 if(!pathName(sym))bvdError('Invalid native symbol.');
 const match=[...src.matchAll(new RegExp('\\bconst\\s+u'+width+'\\s+'+sym+'\\s*\\[\\s*\\]\\s*=\\s*INCBIN_U'+width+'\\(\\s*"([^"\\r\\n]+)"\\s*\\)\\s*;','g'))];
 if(match.length!==1)bvdError('Unsupported or ambiguous direct '+sym+' binary declaration.');
 const p=safeRelative(match[0][1]);if(!p.endsWith('.bin')||!shared&&src.split('"'+p+'"').length!==2)bvdError('Ambiguous native binary path.');return p;
}
function bvdProfile(files,paths){
 const d=detectDecomp(files);if(!d)bvdError('Unsupported source engine.');
 const family=d.engine==='pokefirered'?'FRLG':'RSE ',w=bvdWidth(family);
 const defs=fileText(files,paths.constants).replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g,''),split=porymapSplit(files,paths);
 const totalKey=paths.cfg.get('ident/define_metatiles_total')||'NUM_METATILES_TOTAL',total=directDefine(defs,totalKey),n=directDefine(defs,'NUM_TILES_PER_METATILE');
 if(n!==8||!int(split,1,1023)||!int(total,split+1,1024)||paths.cfg.has('global_constant/'+totalKey)&&configInt(paths.cfg.get('global_constant/'+totalKey))!==total)bvdError('Unsupported source metatile layer count or bank limits.');
 // Verify actual source attribute packing, not only width or the game name.
 const defaults=family==='FRLG'?[0x1ff,0x3e00,0x07000000,0x60000000]:[0xff,0,0,0xf000];
 if(family==='RSE '){
  const attrs=fileText(files,paths.fieldmap).replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g,'');
  if(directDefine(attrs,paths.cfg.get('ident/define_mask_behavior')||'METATILE_ATTR_BEHAVIOR_MASK')!==defaults[0]||directDefine(attrs,paths.cfg.get('ident/define_mask_layer')||'METATILE_ATTR_LAYER_MASK')!==defaults[3])bvdError('Source attributes are not vanilla RSE packing.');
 }else{
  const body=fileText(files,'src/fieldmap.c').replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g,'');
  const sym=paths.cfg.get('ident/symbol_attribute_table')||'sMetatileAttrMasks';if(!pathName(sym))bvdError('Unsupported FRLG attribute symbol.');
  const tables=[...body.matchAll(new RegExp('\\b'+sym+'\\s*\\[\\s*METATILE_ATTRIBUTE_COUNT\\s*\\]\\s*=\\s*\\{([^{}]*)\\}','g'))];
  if(tables.length!==1)bvdError('Missing unique FRLG attribute table.');
  const rows=[...tables[0][1].matchAll(/\[METATILE_ATTRIBUTE_([A-Z0-9_]+)\]\s*=\s*(0x[0-9a-f]+|\d+)/gi)],expected={BEHAVIOR:0x1ff,TERRAIN:0x3e00,'2':0x3c000,'3':0xfc0000,ENCOUNTER_TYPE:0x07000000,'5':0x18000000,LAYER_TYPE:0x60000000,'7':0x80000000};
  if(rows.length!==8||new Set(rows.map(m=>m[1])).size!==8||rows.some(m=>Number(m[2])!==expected[m[1]]))bvdError('Source attributes are not vanilla FRLG packing.');
 }
 const cfgDefaults={metatile_attributes_size:w,metatile_behavior_mask:defaults[0],metatile_terrain_type_mask:defaults[1],metatile_encounter_type_mask:defaults[2],metatile_layer_type_mask:defaults[3],enable_triple_layer_metatiles:0};
 for(const [k,v] of paths.cfg)if(Object.hasOwn(cfgDefaults,k)&&configInt(v)!==cfgDefaults[k]&&!(k==='enable_triple_layer_metatiles'&&v==='false'))bvdError('Custom metatile attribute/layer configuration requires manual review.');
 const configured=paths.cfg.get('base_game_version');if(configured&&((family==='FRLG'&&!/firered/i.test(configured))||(family==='RSE '&&!/emerald|ruby/i.test(configured))))bvdError('Porymap base game conflicts with detected source.');
 return{family,width:w,split,total};
}
function nativeBehaviorLabels(files,paths,family){
 const max=family==='FRLG'?511:255,p=paths.cfg.get('filepath/metatile_behaviors')||'include/constants/metatile_behaviors.h';
 try{
  const src=fileText(files,safeRelative(p)).replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g,''),out=new Map();
  const enumMatches=[...src.matchAll(/\benum(?:\s+[A-Za-z_]\w*)?\s*\{([^{}]*)\}/g)].filter(m=>/\bMB_NORMAL\b/.test(m[1]));
  if(enumMatches.length===1){
   let value=0;for(const row of enumMatches[0][1].split(',')){
    if(!row.trim())continue;const m=/^\s*([A-Za-z_]\w*)(?:\s*=\s*(0x[0-9a-f]+|\d+))?\s*$/i.exec(row);
    if(!m)return[];if(m[2]!==undefined)value=Number(m[2]);
    if(m[1].startsWith('MB_')&&int(value,0,max)&&!out.has(value))out.set(value,m[1]);value++;
   }
  }else if(!enumMatches.length){
   for(const [,name,number] of src.matchAll(/^\s*#define\s+(MB_[A-Z0-9_]+)\s+(0x[0-9a-f]+|\d+)\s*$/gmi)){
    const value=Number(number);if(int(value,0,max)&&!out.has(value))out.set(value,name);
   }
  }
  return out.get(0)==='MB_NORMAL'?[...out].map(([value,name])=>({value,name})):[];
 }catch{return[];}
}
export function sourceTilesetMetatiles(files,name){
 const index=sourceMapIndex(files),m=readCanonicalMap(files,name,index,false),paths=index.paths;
 if(mixedBankVariant(fileText(files,paths.constants).replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g,''))==='upc-frlg'&&index.layouts.get(m.layout).layout_version!=='emerald')bvdError('Converted FRLG metatile bank writing needs separate review; native artwork preview is available.');
 const profile=bvdProfile(files,paths);
 const hp=palettePath(paths,'tilesets_headers','src/data/tilesets/headers.h'),mp=palettePath(paths,'tilesets_metatiles','src/data/tilesets/metatiles.h'),h=bvdHeader(fileText(files,hp)),src=fileText(files,mp),banks=[],problems=[],behaviorLabels=nativeBehaviorLabels(files,paths,profile.family);
 for(const [kind,label] of [['primary',m.primaryTileset],['secondary',m.secondaryTileset]]){
  try{
   const bank=h.get(label),secondary=kind==='secondary';
   if(!bank||bank.secondary!==secondary)bvdError('No direct '+kind+' tileset binding.');
   const aliases=[...h].filter(([,v])=>v.tiles===bank.tiles||v.attrs===bank.attrs);
   if(aliases.some(([,v])=>v.secondary!==secondary||v.tiles!==bank.tiles||v.attrs!==bank.attrs))bvdError('Partial or cross-bank metatile aliases require manual review.');
   const names=new Set(aliases.map(([n])=>n)),owners=[];
   for(const n of index.names){const doc=mapDocument(files,n,index),l=index.layouts.get(doc.j.layout);if(names.has(secondary?l.secondary_tileset:l.primary_tileset))owners.push(n);}
   if(!owners.includes(name))bvdError('Unresolved map owners.');
   const tilePath=bvdPath(src,bank.tiles,16),attrPath=bvdPath(src,bank.attrs,profile.width*8);
   const folder=palettePath(paths,secondary?'data_secondary_tilesets_folders':'data_primary_tilesets_folders',secondary?'data/tilesets/secondary':'data/tilesets/primary',true);
   if(!tilePath.startsWith(folder+'/')||!attrPath.startsWith(folder+'/')||tilePath===attrPath)bvdError('Source file outside its verified bank.');
   const tiles=files.get(tilePath),attributes=files.get(attrPath),data=encodePorymapBvd(profile.family,tiles,attributes),count=tiles.length/16;
   if(count>(secondary?profile.total-profile.split:profile.split))bvdError('Source bank exceeds native capacity.');
   banks.push({name,kind,label,owners,tilePath,attrPath,symbols:[bank.tiles,bank.attrs],declaration:mp,family:profile.family,count,behaviorLabels,aliases:[...names],idStart:secondary?profile.split:0,tiles:tiles.slice(),attributes:attributes.slice(),data});
  }catch(e){problems.push(e.message);}
 }
 return {banks,problems};
}
// Count native map and border cells using the verified bank's identity, not
// a globally ambiguous metatile number. Include standalone layouts and
// shared physical files once in totals, while listing each layout's owners.
// Safe source-bank append: duplicate the eight native graphic words, retaining
// every non-layer bit. Existing metatiles (and other maps) remain unchanged.
function sourceLayerBank(files,name,id,crossFrlg=false,sharedCross=false,readOnly=false){
 const index=sourceMapIndex(files),m=readCanonicalMap(files,name,index),choices=mapMetatileChoices(files,m,index),paths=index.paths;
 if(!choices.verified||!choices.ids.includes(id)||(!sharedCross&&(m.owners.length!==1||[...index.layouts.values()].filter(l=>l.blockdata_filepath===m.blockdata).length!==1)))mapError('Choose a verified metatile on an independent source map.');
 const defs=fileText(files,paths.constants).replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g,''),total=directDefine(defs,'NUM_METATILES_TOTAL'),base=directDefine(defs,'NUM_METATILES_IN_PRIMARY'),emerald=directDefine(defs,'NUM_METATILES_IN_PRIMARY_EMERALD');
 if(mixedBankVariant(defs)==='upc-frlg'&&index.layouts.get(m.layout).layout_version!=='emerald')mapError('Converted FRLG layer copies need separate review; native artwork and block painting are available.');
 const secondary=id>=choices.split,kind=secondary?'secondary':'primary',label=secondary?m.secondaryTileset:m.primaryTileset;
 const hp=palettePath(paths,'tilesets_headers','src/data/tilesets/headers.h'),mp=palettePath(paths,'tilesets_metatiles','src/data/tilesets/metatiles.h'),h=bvdHeader(fileText(files,hp)),decl=fileText(files,mp),bank=h.get(label);
 if(!bank||bank.secondary!==secondary||total!==1024)mapError('Unverified source bank capacity.');
 const aliases=[...h].filter(([,v])=>v.tiles===bank.tiles||v.attrs===bank.attrs);
 if(aliases.some(([,v])=>v.secondary!==secondary||v.tiles!==bank.tiles||v.attrs!==bank.attrs))mapError('Partial native bank alias requires manual review.');
 const names=new Set(aliases.map(([n])=>n)),tilePath=bvdPath(decl,bank.tiles,16),tiles=files.get(tilePath),count=tiles.length/16;
 let attrPath,width,attributes;
 for(const w of [16,32])try{const p=bvdPath(decl,bank.attrs,w),a=files.get(p);if(a instanceof Uint8Array&&(crossFrlg?a.length===count*4:a.length===count*(w/8))){if(attributes)mapError('Ambiguous native bank attributes.');attributes=a;attrPath=p;width=a.length/count;}}catch(e){if(e.message.includes('Ambiguous'))throw e;}
 if(!attributes||!int(count,1,1024)||!int(id-(secondary?choices.split:0),0,count-1))mapError('Unverified native bank geometry.');
 const mixed=int(emerald,1,1023)&&emerald!==base,offset=secondary?choices.split:0,capacity=secondary?total-choices.split:choices.split,layout=index.layouts.get(m.layout);
 const field=fileText(files,paths.fieldmap).replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g,''),runtime=fileText(files,'src/fieldmap.c');
 if(mixed){
  if(crossFrlg){
   const code=runtime.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g,'').replace(/\s+/g,'');
   const primaryRead='constu16*attributes=(constu16*)gMapHeader.mapLayout->primaryTileset->metatileAttributes;attribute=(u32)attributes[metatile*2]|((u32)attributes[metatile*2+1]<<16);';
   const secondaryRead='constu16*attributes=(constu16*)gMapHeader.mapLayout->secondaryTileset->metatileAttributes;metatile-=GetNumMetatilesInPrimary(gMapHeader.mapLayout);';
   const body='staticu32GetAttributeByMetatileIdAndMapLayoutFrlg(u16metatile,u8attributeType){u32attribute;if(metatile<GetNumMetatilesInPrimary(gMapHeader.mapLayout)){'+primaryRead+'}elseif(metatile<NUM_METATILES_TOTAL){'+secondaryRead;
   const tail='else{attribute=(u32)attributes[metatile*2]|((u32)attributes[metatile*2+1]<<16);}}else{returnMB_INVALID;}returnExtractMetatileAttribute(attribute,attributeType,LAYOUT_VERSION_FRLG);}';
   const compact='if(gMapHeader.mapLayout->secondaryTileset==&gTileset_Lab_Frlg){attribute=attributes[metatile];attribute=(attribute&METATILE_ATTR_BEHAVIOR_MASK)|((attribute&METATILE_ATTR_LAYER_MASK)<<(METATILE_ATTR_LAYER_SHIFT_FRLG-METATILE_ATTR_LAYER_SHIFT));}';
   if(mixedBankVariant(defs)!=='hns-emerald'||layout.layout_version!=='frlg'||width!==4||label==='gTileset_Lab_Frlg'||names.has('gTileset_Lab_Frlg')||directDefine(field,'METATILE_ATTR_LAYER_MASK_FRLG')!==0x60000000||directDefine(field,'METATILE_ATTR_BEHAVIOR_MASK_FRLG')!==0x1ff||directDefine(field,'METATILE_ATTR_BEHAVIOR_SHIFT_FRLG')!==0||directDefine(field,'METATILE_ATTR_LAYER_SHIFT_FRLG')!==29||!code.includes('if(layoutVersion==LAYOUT_VERSION_FRLG)return(attributes&sMetatileAttrMasks[attributeType])>>sMetatileAttrShifts[attributeType];')||!code.includes('[METATILE_ATTRIBUTE_BEHAVIOR]=METATILE_ATTR_BEHAVIOR_MASK_FRLG')||!code.includes('[METATILE_ATTRIBUTE_BEHAVIOR]=METATILE_ATTR_BEHAVIOR_SHIFT_FRLG')||!code.includes('[METATILE_ATTRIBUTE_LAYER_TYPE]=METATILE_ATTR_LAYER_MASK_FRLG')||!code.includes('[METATILE_ATTRIBUTE_LAYER_TYPE]=METATILE_ATTR_LAYER_SHIFT_FRLG')||!code.includes(body+compact+tail)||!code.includes('if(layoutVersion==LAYOUT_VERSION_FRLG)returnGetAttributeByMetatileIdAndMapLayoutFrlg(metatile,attributeType);'))mapError('Cross-bank South exit needs reviewed FRLG four-byte attribute decoding.');
  }else if(layout.layout_version!=='frlg'||width!==2||label!=='gTileset_Lab_Frlg'||!secondary||directDefine(field,'METATILE_ATTR_LAYER_MASK')!==0xf000||!runtime.includes('gMapHeader.mapLayout->secondaryTileset == &gTileset_Lab_Frlg')||!runtime.includes('attribute = attributes[metatile]')||!runtime.includes('METATILE_ATTR_LAYER_SHIFT_FRLG - METATILE_ATTR_LAYER_SHIFT'))mapError('This mixed-layout bank needs reviewed attribute decoding before layer copies can be made.');
 }else{const p=bvdProfile(files,paths);if(p.width!==width||p.split!==choices.split)mapError('Unverified native attribute packing.');}
 // No owner of this physical bank may assign new IDs to a different range, or
 // already refer to an out-of-range metatile. A missing/ambiguous layout fails closed.
 const ownerProof=[];
 for(const l of readOnly?[]:index.layouts.values()){
  if(crossFrlg&&names.has(secondary?l.primary_tileset:l.secondary_tileset))mapError('Cross-bank owner assigns the physical bank to the wrong role.');
  if(!names.has(secondary?l.secondary_tileset:l.primary_tileset))continue;
  const split=mixed?(l.layout_version==='emerald'?emerald:['hns','frlg'].includes(l.layout_version)?base:null):choices.split;
  if(split!==choices.split||crossFrlg&&l.layout_version!=='frlg')mapError('Bank owners disagree on metatile range or native layout.');
  if(crossFrlg&&(!int(l.width,1,512)||!int(l.height,1,512)||!int(l.border_width??2,1,16)||!int(l.border_height??2,1,16)))mapError('Unverified cross-bank owner geometry.');
  if(crossFrlg)ownerProof.push([l.id,l.primary_tileset,l.secondary_tileset,l.layout_version,l.blockdata_filepath,l.width,l.height,l.border_filepath,l.border_width??2,l.border_height??2]);
  for(const [p,n] of [[l.blockdata_filepath,l.width*l.height],[l.border_filepath,(l.border_width??2)*(l.border_height??2)]]){
   if(!p||!int(n,1,CELLS_MAX)||files.get(p)?.length!==n*2)mapError('Missing or ambiguous shared-bank map geometry.');
   const b=files.get(p);
   for(let i=0;i<b.length;i+=2){const id=blockMetatile(b[i]|b[i+1]<<8);if(id>=offset+count&&id<offset+capacity)mapError('Existing map refers beyond this source bank. Repair invalid IDs before appending.');}
  }
 }
 return {name,id,kind,label,tilePath,attrPath,tiles,attributes,width,count,offset,capacity,ownerIdentity:crc32(enc.encode(JSON.stringify(ownerProof)))};
}
function sourceVariantCandidate(files,name,id,change){
 const b=sourceLayerBank(files,name,id),i=id-b.offset,behavior=change.behaviorKind!==undefined,shift=behavior?0:b.width===4?29:12,mask=behavior?(b.width===4?0x1ff:0xff):(b.width===4?0x60000000:0xf000),value=behavior?sourceWarpRuleValue(change.behaviorKind):change.layer,a=new DataView(b.attributes.buffer,b.attributes.byteOffset,b.attributes.byteLength),raw=j=>b.width===4?a.getUint32(j*4,true):a.getUint16(j*2,true),before=raw(i),after=((before&~mask)|(value<<shift))>>>0,art=b.tiles.subarray(i*16,i*16+16);
 for(let j=0;j<b.count;j++)if(raw(j)===after&&sameArray(b.tiles.subarray(j*16,j*16+16),art))return {id:b.offset+j,edit:null};
 if(b.count>=b.capacity)mapError('No unused end-of-bank space for a new tile.');
 return {id:b.offset+b.count,edit:{name,id,...change,newId:b.offset+b.count,label:b.label,tilePath:b.tilePath,attrPath:b.attrPath,tilesCrc:crc32(b.tiles),attrsCrc:crc32(b.attributes)}};
}
// Paired horizontal native warp thresholds: binding and art without changing
// event IDs, routing, collision, elevation, border or existing bank records.
export function applySourceDirectionalWarpPair(files,pair){
 const index=sourceMapIndex(files),ends=[pair.east,pair.west],info=[];
 if(!ends.every(e=>e&&pathName(e.map)&&int(e.index,0,254))||ends[0].map===ends[1].map)mapError('Choose two existing directional warp events on different maps.');
 for(let i=0;i<2;i++){
  const e=ends[i],m=readCanonicalMap(files,e.map,index),w=m.doc.parsed.warp_events?.[e.index],cat=sourceMapWalkingCatalogue(files,e.map);
  if(!w||!int(w.x,0,m.width-1)||!int(w.y,0,m.height-1)||!int(w.elevation,0,15)||m.owners.length!==1||m.doc.parsed.shared_events_map||m.doc.parsed.shared_scripts_map)mapError('Choose an independently owned ordinary native warp.');
  const at=w.y*m.width+w.x,b=m.blocks[at],id=blockMetatile(b),r=cat.get(id),dir=i?-1:1,behavior=i?0x63:0x62;
  if(!r||r.behavior!==0||blockCollision(b)!==0||!(w.elevation===0||w.elevation===blockElevation(b)))mapError('Directional warp needs an ordinary walkable threshold at the event elevation.');
  const ahead=w.x+dir,behind=w.x-dir;
  if(ahead>=0&&ahead<m.width&&blockCollision(m.blocks[w.y*m.width+ahead])===0)mapError('Directional warp must face a blocked wall or its map edge.');
  if(behind<0||behind>=m.width||blockCollision(m.blocks[w.y*m.width+behind])!==0||blockElevation(m.blocks[w.y*m.width+behind])!==blockElevation(b))mapError('Directional warp requires an open same-elevation approach.');
  const events=m.doc.parsed;
  const close=q=>q.y===w.y&&(q.x===w.x||q.x===behind);
  if((events.warp_events||[]).filter(q=>close(q)).length!==1||['coord_events','object_events','bg_events'].some(k=>(events[k]||[]).some(close)))mapError('Another event occupies the selected warp or its approach.');
  if((events.object_events||[]).some(q=>typeof q.movement_type==='string'&&q.movement_type.includes('WANDER')&&Math.abs(w.y-q.y)<=Number(q.movement_range_y||0)&&[w.x,behind].some(x=>Math.abs(x-q.x)<=Number(q.movement_range_x||0))))mapError('A roaming NPC can occupy the directional warp or its approach.');
  for(const path of [index.paths.maps+'/'+e.map+'/scripts.inc','data/pikayellow/maps/'+e.map+'/scripts.inc']){
    const script=files.get(path);if(script&&new RegExp('^\\s*setmetatile\\s+'+w.x+'\\s*,\\s*'+w.y+'\\s*,','m').test(dec.decode(script)))mapError('A scripted tile mutation owns this threshold.');
  }
  const layout=index.layouts.get(m.layout),defs=fileText(files,index.paths.constants).replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g,''),mixed=mixedBankVariant(defs);
  const cross=mixed==='hns-emerald'&&layout.layout_version==='frlg'&&m.secondaryTileset!=='gTileset_Lab_Frlg';
  const bank=sourceLayerBank(files,e.map,id,cross),a=new DataView(bank.attributes.buffer,bank.attributes.byteOffset,bank.attributes.byteLength),local=id-bank.offset,raw=bank.width===4?a.getUint32(local*4,true):a.getUint16(local*2,true),mask=bank.width===4?0x1ff:0xff;
  const declared=bank.width===4?fileText(files,'include/constants/metatile_behaviors_frlg.h'):fileText(files,'include/constants/metatile_behaviors.h'),name=i?'WEST':'EAST';
  if(bank.width===4&&!new RegExp('^\\s*#define\\s+MB_FRLG_'+name+'_ARROW_WARP\\s+0x'+behavior.toString(16)+'\\b','im').test(declared)||bank.width===2&&!nativeBehaviorLabels(files,index.paths,'RSE ').some(v=>v.value===behavior&&v.name==='MB_'+name+'_ARROW_WARP'))mapError('Directional warp behavior is not declared for this native profile.');
  const art=bank.tiles.slice(local*16,local*16+16);let extra=null;
  if(e.matSpan!==undefined&&e.matSpan!==2||e.matSpan===2&&e.matCenter===undefined)mapError("Choose a matching center for a two-cell side mat.");
  if(e.matCap!==undefined){
   if(!int(e.matCap,bank.offset,bank.offset+bank.count-1)||cat.get(e.matCap)?.behavior!==0x65)mapError('Choose a native south mat cap from the same metatile bank.');
   const cap=new DataView(bank.tiles.buffer,bank.tiles.byteOffset+(e.matCap-bank.offset)*16,16),overlay=new DataView(art.buffer,art.byteOffset,16);
   if(cap.getUint16(8,true)!==0||cap.getUint16(12,true)!==0||!cap.getUint16(10,true)||!cap.getUint16(14,true)||[8,10,12,14].some(o=>overlay.getUint16(o,true)!==0))mapError('Choose a left mat cap and an undecorated ordinary floor.');
   if(e.matCenter!==undefined){
    if(!int(e.matCenter,bank.offset,bank.offset+bank.count-1)||cat.get(e.matCenter)?.behavior!==0x65)mapError('Choose a native south mat center from the same bank.');
    const center=new DataView(bank.tiles.buffer,bank.tiles.byteOffset+(e.matCenter-bank.offset)*16,16);
    const left=cap.getUint16(14,true),fill=center.getUint16(12,true),right=center.getUint16(14,true);
    if((left&0x3ff)===0||(fill&0x3ff)===0||(right&0x3ff)!==(fill&0x3ff)||(left&0xf000)!==(fill&0xf000))mapError('Choose a matching native mat cap and filled center.');
    // Use the original native vertical side edge and filled carpet rather than two corner fragments.
    const L=i?fill:left,R=i?left^0x400:fill;
    for(const o of [8,12]){overlay.setUint16(o,L,true);overlay.setUint16(o+2,R,true);}
    if(e.matSpan===2){
     const yy=w.y-1,aa=yy*m.width+w.x,bb=m.blocks[aa],head=cap.getUint16(10,true),band=center.getUint16(8,true);
     if(yy<0||events.warp_events.length>=254||bb!==b||m.blocks[yy*m.width+behind]!==m.blocks[w.y*m.width+behind]||(ahead>=0&&ahead<m.width&&blockCollision(m.blocks[yy*m.width+ahead])===0))mapError('Two-cell carpet needs matching ordinary floor and open approach above the original warp.');
     const occupied=q=>q.y===yy&&(q.x===w.x||q.x===behind);
     if(['warp_events','coord_events','object_events','bg_events'].some(k=>(events[k]||[]).some(occupied))||(events.object_events||[]).some(q=>typeof q.movement_type==='string'&&q.movement_type.includes('WANDER')&&Math.abs(yy-q.y)<=Number(q.movement_range_y||0)&&[w.x,behind].some(xx=>Math.abs(xx-q.x)<=Number(q.movement_range_x||0))))mapError('Another event occupies the upper mat or its approach.');
     for(const path of [index.paths.maps+'/'+e.map+'/scripts.inc','data/pikayellow/maps/'+e.map+'/scripts.inc']){const script=files.get(path);if(script&&new RegExp('^\\s*setmetatile\\s+'+w.x+'\\s*,\\s*'+yy+'\\s*,','m').test(dec.decode(script)))mapError('A scripted tile mutation owns the upper mat.');}
     if(!(band&0x3ff)||(band&0xf000)!==(fill&0xf000)||(head&0xf000)!==(fill&0xf000))mapError('The native carpet border and fill must share one palette.');
     const top=art.slice(),topView=new DataView(top.buffer),corner=i?head^0x400:head;
     topView.setUint16(8,i?band:corner,true);topView.setUint16(10,i?corner:band,true);
     overlay.setUint16(12,(i?band:corner)^0x800,true);overlay.setUint16(14,(i?corner:band)^0x800,true);
     extra={at:aa,b:bb,art:top,event:{...w,y:yy}};
    }
   }else{
    const top=cap.getUint16(10,true);overlay.setUint16(i?8:10,i?top^0x400:top,true);overlay.setUint16(i?12:14,(i?top^0x400:top)^0x800,true);
   }
  }
  // Mat is a floor decoration, not an occluding wall. Native covered layer puts its red overlay on BG2, below walking sprites.
  const layerMask=bank.width===4?0x60000000:0xf000,layerShift=bank.width===4?29:12;
  const after=((raw&~(mask|(e.matCap!==undefined?layerMask:0)))|behavior|(e.matCap!==undefined?1<<layerShift:0))>>>0;let slot=-1;
  for(let j=0;j<bank.count;j++)if((bank.width===4?a.getUint32(j*4,true):a.getUint16(j*2,true))===after&&sameArray(bank.tiles.subarray(j*16,j*16+16),art)){slot=j;break;}
  if(slot===-1&&bank.count>=bank.capacity)mapError('No unused end-of-bank space for a directional threshold.');
  info.push({e,m,w,at,b,bank,art,after,slot,extra});
 }
 const [x,y]=info;
 if(x.w.dest_map!==y.m.id||String(x.w.dest_warp_id)!==String(y.e.index)||y.w.dest_map!==x.m.id||String(y.w.dest_warp_id)!==String(x.e.index))mapError('Both selected native warp events must be exact reciprocal destinations.');
 if(x.bank.tilePath===y.bank.tilePath||x.bank.attrPath===y.bank.attrPath)mapError('Shared endpoint banks must be reviewed separately.');
 const next=new Map(files);
 for(const {m,at,b,bank,art,after,extra} of info){
  const blocks=m.blocks.slice();
  for(const entry of [{at,b,art},...(extra?[extra]:[])]){
   const prevTiles=next.get(bank.tilePath),prevAttrs=next.get(bank.attrPath),count=prevTiles.length/16,attrsView=new DataView(prevAttrs.buffer,prevAttrs.byteOffset,prevAttrs.byteLength);
   let slot=-1;for(let j=0;j<count;j++)if((bank.width===4?attrsView.getUint32(j*4,true):attrsView.getUint16(j*2,true))===after&&sameArray(prevTiles.subarray(j*16,j*16+16),entry.art)){slot=j;break;}
   if(slot<0){if(count>=bank.capacity)mapError('No unused end-of-bank space for a directional threshold.');slot=count;const tiles=new Uint8Array(prevTiles.length+16),attrs=new Uint8Array(prevAttrs.length+bank.width),v=new DataView(attrs.buffer);tiles.set(prevTiles);tiles.set(entry.art,prevTiles.length);attrs.set(prevAttrs);if(bank.width===4)v.setUint32(prevAttrs.length,after,true);else v.setUint16(prevAttrs.length,after,true);next.set(bank.tilePath,tiles);next.set(bank.attrPath,attrs);}
   blocks[entry.at]=(entry.b&0xfc00)|(bank.offset+slot);
  }
  if(extra)next.set(m.path,appendSourceArray(m.doc,'warp_events',extra.event));
  next.set(m.blockdata,writeLayoutBlocks(files,{width:m.width,height:m.height,blockdata:m.blockdata},blocks).get(m.blockdata));
 }
 return next;
}
// Compose a native existing ground base and a blocked decoration's upper art.
export function applySourceGroundDecoration(files,q){
 const index=sourceMapIndex(files),m=readCanonicalMap(files,q.map,index);
 if(!int(q.x,0,m.width-1)||!int(q.y,0,m.height-1)||!int(q.ground,0,1023))mapError('Choose a valid map cell and native ground.');
 const at=q.y*m.width+q.x,b=m.blocks[at],id=blockMetatile(b),layout=index.layouts.get(m.layout);
 if(layout.layout_version!=='frlg'||mixedBankVariant(fileText(files,index.paths.constants).replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g,''))!=='hns-emerald')mapError('Native ground composition is reviewed only for this FRLG source bank layout.');
 const ground=sourceLayerBank(files,q.map,q.ground,true),decor=sourceLayerBank(files,q.map,id,true,false,true);
 if(ground.kind!=='secondary'||ground.width!==4||decor.width!==4)mapError('Choose secondary native ground and matching four-byte decoration art.');
 const gv=new DataView(ground.attributes.buffer,ground.attributes.byteOffset,ground.attributes.byteLength),dv=new DataView(decor.attributes.buffer,decor.attributes.byteOffset,decor.attributes.byteLength),raw=gv.getUint32((q.ground-ground.offset)*4,true),attr=dv.getUint32((id-decor.offset)*4,true);
 if((raw&0x1ff)!==0||(attr&0x1ff)!==0||blockCollision(b)===0)mapError('Choose ordinary ground and a blocked native decoration, not a warp or encounter.');
 const art=ground.tiles.slice((q.ground-ground.offset)*16,(q.ground-ground.offset+1)*16),over=decor.tiles.subarray((id-decor.offset)*16,(id-decor.offset+1)*16),v=new DataView(art.buffer,art.byteOffset,art.byteLength),ov=new DataView(over.buffer,over.byteOffset,over.byteLength);
 if([8,10,12,14].some(o=>(v.getUint16(o,true)&0x3ff)!==0)||![8,10,12,14].some(o=>(ov.getUint16(o,true)&0x3ff)!==0))mapError('The ground must have no decoration; the selected tile must have one.');
 art.set(over.subarray(8),8);
 let slot=-1;for(let j=0;j<ground.count;j++)if(gv.getUint32(j*4,true)===attr&&sameArray(ground.tiles.subarray(j*16,j*16+16),art)){slot=j;break;}
 if(slot<0&&ground.count>=ground.capacity)mapError('No unused end-of-bank space for native ground art.');
 let next=new Map(files);
 if(slot<0){slot=ground.count;const tiles=new Uint8Array(ground.tiles.length+16),attrs=new Uint8Array(ground.attributes.length+4);tiles.set(ground.tiles);tiles.set(art,ground.tiles.length);attrs.set(ground.attributes);new DataView(attrs.buffer).setUint32(ground.attributes.length,attr,true);next.set(ground.tilePath,tiles);next.set(ground.attrPath,attrs);}
 const blocks=m.blocks.slice();blocks[at]=(b&0xfc00)|(ground.offset+slot);next.set(m.blockdata,writeLayoutBlocks(next,{width:m.width,height:m.height,blockdata:m.blockdata},blocks).get(m.blockdata));return next;
}
// Restyle an existing invisible native arrow warp with ordinary supplied-map
// ground artwork; keep the warp's event, behavior, elevation and collision.
export function applySourceInvisibleWarpGround(files,q){
 const index=sourceMapIndex(files),m=readCanonicalMap(files,q.map,index),w=m.doc.parsed.warp_events?.[q.index];
 if(!w||m.owners.length!==1||m.doc.parsed.shared_events_map||m.doc.parsed.shared_scripts_map||!int(w.x,0,m.width-1)||!int(w.y,0,m.height-1))mapError('Choose an existing independently owned directional warp.');
 const at=w.y*m.width+w.x,b=m.blocks[at],id=blockMetatile(b),cat=sourceMapWalkingCatalogue(files,q.map),behavior=cat.get(id)?.behavior,layout=index.layouts.get(m.layout);
 if(![0x62,0x63].includes(behavior)||blockCollision(b)!==0||!(w.elevation===0||w.elevation===blockElevation(b)))mapError('Choose an existing walkable east or west arrow warp.');
 if(layout.layout_version!=='frlg'||mixedBankVariant(fileText(files,index.paths.constants).replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g,''))!=='hns-emerald'||m.secondaryTileset==='gTileset_Lab_Frlg')mapError('This invisible arrow ground tool is reviewed for the FRLG outdoor source bank.');
 const targetNames=index.names.filter(n=>mapDocument(files,n,index).j.id===w.dest_map);
 if(targetNames.length!==1||targetNames[0]===q.map||!/^\d+$/.test(String(w.dest_warp_id)))mapError('The arrow destination is ambiguous.');
 const target=readCanonicalMap(files,targetNames[0],index),back=target.doc.parsed.warp_events?.[Number(w.dest_warp_id)];
 if(!back||back.dest_map!==m.id||String(back.dest_warp_id)!==String(q.index)||!int(back.x,0,target.width-1)||!int(back.y,0,target.height-1)||sourceMapWalkingCatalogue(files,target.name).get(blockMetatile(target.blocks[back.y*target.width+back.x]))?.behavior!==(behavior===0x62?0x63:0x62))mapError('The destination must retain the opposite reciprocal native arrow warp.');
 const dir=behavior===0x62?1:-1,ahead=w.x+dir,behind=w.x-dir;
 if(ahead>=0&&ahead<m.width&&blockCollision(m.blocks[w.y*m.width+ahead])===0||behind<0||behind>=m.width||blockCollision(m.blocks[w.y*m.width+behind])!==0||blockElevation(m.blocks[w.y*m.width+behind])!==blockElevation(b))mapError('The native arrow must keep its blocked exit and open approach.');
 if(!int(q.ground,0,1023)||cat.get(q.ground)?.behavior!==0||cat.get(q.ground)?.layer!==cat.get(id)?.layer)mapError('Choose ordinary ground with the same drawing layer.');
 const bank=sourceLayerBank(files,q.map,id,true),src=sourceLayerBank(files,q.map,q.ground,true,false,true);
 if(bank.kind!=='secondary'||bank.width!==4||src.width!==4)mapError('The arrow must have an independently appendable native secondary bank.');
 const old=bank.tiles.subarray((id-bank.offset)*16,(id-bank.offset+1)*16),art=src.tiles.slice((q.ground-src.offset)*16,(q.ground-src.offset+1)*16);
 const plain=v=>{const a=new DataView(v.buffer,v.byteOffset,v.byteLength);return [8,10,12,14].every(o=>(a.getUint16(o,true)&0x3ff)===0);};
 if(!plain(old)||!plain(art))mapError('This tool changes only undecorated invisible exits and ordinary ground.');
 const vals=new DataView(bank.attributes.buffer,bank.attributes.byteOffset,bank.attributes.byteLength),attr=vals.getUint32((id-bank.offset)*4,true);
 let slot=-1;for(let j=0;j<bank.count;j++)if(vals.getUint32(j*4,true)===attr&&sameArray(bank.tiles.subarray(j*16,j*16+16),art)){slot=j;break;}
 const next=new Map(files);
 if(slot<0){if(bank.count>=bank.capacity)mapError('No unused native metatile slot.');slot=bank.count;const tiles=new Uint8Array(bank.tiles.length+16),attrs=new Uint8Array(bank.attributes.length+4);tiles.set(bank.tiles);tiles.set(art,bank.tiles.length);attrs.set(bank.attributes);new DataView(attrs.buffer).setUint32(bank.attributes.length,attr,true);next.set(bank.tilePath,tiles);next.set(bank.attrPath,attrs);}
 const blocks=m.blocks.slice();blocks[at]=(b&0xfc00)|(bank.offset+slot);next.set(m.blockdata,writeLayoutBlocks(next,{width:m.width,height:m.height,blockdata:m.blockdata},blocks).get(m.blockdata));return next;
}
export function sourceLayerCloneCandidate(files,name,id,layer){
 if(!pathName(name)||!int(id,0,1023)||!int(layer,0,2))mapError('Choose a native tile and supported drawing layer.');
 return sourceVariantCandidate(files,name,id,{layer});
}

// Native soil art can be copied into unused bank space. No shared record is
// changed and only an ordinary independently owned outdoor cell is eligible.
export function sourceBerrySoilCandidate(files,name,at){
 const index=sourceMapIndex(files),m=readCanonicalMap(files,name,index),j=m.doc.parsed;
 if(!int(at,0,m.blocks.length-1)||m.owners.length!==1||!['MAP_TYPE_TOWN','MAP_TYPE_CITY','MAP_TYPE_ROUTE'].includes(j.map_type)||j.shared_events_map||j.shared_scripts_map)mapError('Choose independently owned outdoor source ground.');
 const x=at%m.width,y=Math.floor(at/m.width),block=m.blocks[at],r=sourceMapWalkingCatalogue(files,name).get(blockMetatile(block));
 if(!r?.berrySupported||![0,0xa0].includes(r.behavior)||r.encounter||blockElevation(block)!==3)mapError('Choose ordinary ground on a verified native berry-soil engine.');
 if(['warp_events','coord_events','bg_events'].some(k=>(j[k]||[]).some(e=>e.x===x&&e.y===y))||(j.object_events||[]).some(e=>e.x===x&&e.y===y&&e.movement_type!=='MOVEMENT_TYPE_BERRY_TREE_GROWTH'))mapError('An existing non-berry event owns this tile.');
 const v=sourceVariantCandidate(files,name,blockMetatile(block),{behaviorKind:'berry-soil',soilAt:at,soilBlock:block});
 return {...v,block};
}
// Local warp variants never add events, change destinations, or rewrite a
// shared bank. Both endpoint records are verified before a selected cell
// can be changed; the entrance variant additionally binds every cell even
// when it reuses one already allocated native metatile.
function sourceWarpRuleValue(kind){if(kind==='berry-soil')return 0xa0;if(kind==='south-exit')return 0x65;if(kind==='nonanimated-door')return 0x60;mapError('Unsupported native warp rule.');}
function sourceBankBehavior(files,name,id){
 const bank=sourceLayerBank(files,name,id),at=(id-bank.offset)*bank.width,v=new DataView(bank.attributes.buffer,bank.attributes.byteOffset,bank.attributes.byteLength);
 return bank.width===4?v.getUint32(at,true)&0x1ff:v.getUint16(at,true)&0xff;
}
function sourceWarpThresholdBinding(files,name,at,index=sourceMapIndex(files),kind='south-exit',sharedCross=false){
 const m=readCanonicalMap(files,name,index),j=m.doc.parsed,door=kind==='nonanimated-door',label=door?'A non-animated doorway':'A South exit';
 if(!int(at,0,m.blocks.length-1)||(!sharedCross&&m.owners.length!==1))mapError('Choose a position on an independent native source map.');
 const x=at%m.width,y=Math.floor(at/m.width),block=m.blocks[at],matches=(j.warp_events||[]).filter(w=>w.x===x&&w.y===y&&int(w.elevation,0,15)&&(w.elevation===0||w.elevation===blockElevation(block)));
 if(matches.length!==1||blockCollision(block)!==0)mapError(label+' needs exactly one existing walkable warp event at the selected cell and matching elevation.');
 if(door){
  const behavior=sourceBankBehavior(files,name,blockMetatile(block)),defs=nativeBehaviorLabels(files,index.paths,'RSE ');
  if(!defs.some(v=>v.value===0x60&&['MB_NON_ANIMATED_DOOR','MB_CAVE_DOOR'].includes(v.name)))mapError('This source does not declare a reviewed native non-animated doorway behavior.');
  if(![0,0x60].includes(behavior))mapError('Only an ordinary floor threshold or existing non-animated doorway can use this rule. Review scripted or other native warp tiles separately.');
  const open=[[x-1,y],[x+1,y],[x,y-1],[x,y+1]].filter(([xx,yy])=>xx>=0&&yy>=0&&xx<m.width&&yy<m.height).map(([xx,yy])=>m.blocks[xx+yy*m.width]).filter(v=>blockCollision(v)===0&&[0,blockElevation(block)].includes(blockElevation(v)));
  if(open.length!==1)mapError('Choose a doorway threshold with exactly one open approach at the same elevation.');
  if((j.coord_events||[]).some(e=>e.x===x&&e.y===y))mapError('A coordinate script already owns this doorway; review separately.');
  for(const path of [index.paths.maps+'/'+name+'/scripts.inc','data/pikayellow/maps/'+name+'/scripts.inc']){
   const raw=files.get(path);if(raw&&/^\s*(?:setmetatile|setwarp|warp|warpsilent|warpteleport|setdynamicwarp)\b/m.test(new TextDecoder().decode(raw)))mapError('This map has scripted warp or tile mutations; review the doorway separately.');
  }
 }else if(y+1<m.height&&blockCollision(m.blocks[at+m.width])===0)mapError('Choose a south-facing exit threshold with a blocked tile or map edge immediately below it.');
 const warp=matches[0],warpIndex=j.warp_events.indexOf(warp),targetIndex=typeof warp.dest_warp_id==='string'&&/^\d+$/.test(warp.dest_warp_id)?Number(warp.dest_warp_id):warp.dest_warp_id;
 if(!int(targetIndex,0,255)||!pathName(warp.dest_map))mapError('Choose an existing warp with a concrete native destination.');
 const targets=index.names.map(n=>mapDocument(files,n,index)).filter(d=>d.j.id===warp.dest_map);
 if(targets.length!==1)mapError(label+' destination is missing or ambiguous.');
 const target=targets[0],t=target.j.warp_events?.[targetIndex],tl=index.layouts.get(target.j.layout),returnIndex=typeof t?.dest_warp_id==='string'&&/^\d+$/.test(t.dest_warp_id)?Number(t.dest_warp_id):t?.dest_warp_id;
 if(!t||t.dest_map!==m.id||!int(returnIndex,0,(j.warp_events||[]).length-1)||door&&returnIndex!==warpIndex||!int(t.x,0,tl.width-1)||!int(t.y,0,tl.height-1)||!int(t.elevation,0,15))mapError(label+' destination does not contain a reviewed return warp.');
 const targetName=target.path.split('/').at(-2);
 let proof=[warp,t],targetAt=null,neighborAt=[];
 if(door){
  const dest=readCanonicalMap(files,targetName,index,false);targetAt=t.x+t.y*dest.width;neighborAt=[[x-1,y],[x+1,y],[x,y-1],[x,y+1]].filter(([xx,yy])=>xx>=0&&yy>=0&&xx<m.width&&yy<m.height).map(([xx,yy])=>xx+yy*m.width);const targetBlock=dest.blocks[targetAt],targetId=blockMetatile(targetBlock);let behavior;try{behavior=sourceMapWalkingCatalogue(files,targetName).get(targetId)?.behavior;}catch{}if(behavior===undefined)behavior=sourceBankBehavior(files,targetName,targetId);
  if(blockCollision(targetBlock)!==0||!(t.elevation===0||t.elevation===blockElevation(targetBlock))||![0x60,0x61,0x62,0x63,0x64,0x65,0x69,0x6a,0x6b].includes(behavior))mapError('The exact return cell must already be a reviewed walkable native warp at matching elevation.');
  proof=[warp,t,block,targetBlock,behavior];
 }
 return {block,warpIndex,targetName,targetIndex,targetAt,neighborAt,warpIdentity:crc32(enc.encode(JSON.stringify(proof)))};
}
function sourceSouthExitBinding(files,name,at,index=sourceMapIndex(files),sharedCross=false){return sourceWarpThresholdBinding(files,name,at,index,'south-exit',sharedCross);}
// A full primary bank cannot grow into the adjacent secondary range. For a
// reviewed FRLG mat with an actual adjacent south-arrow exit, duplicate its
// exact native eight tile words into its own map's compatible secondary bank.
function sourceCrossSouthExitCandidate(files,name,at,binding,index,sharedCross=false){
 const m=readCanonicalMap(files,name,index,false),choices=mapMetatileChoices(files,m,index),id=blockMetatile(binding.block);
 const defs=fileText(files,index.paths.constants).replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g,'');
 if(!choices.verified||mixedBankVariant(defs)!=='hns-emerald'||index.layouts.get(m.layout).layout_version!=='frlg')return null;
 if(id>=choices.split){try{if(sourceMapWalkingCatalogue(files,name).get(id)?.behavior===0x65)return {id,edit:null,block:binding.block};}catch{}return null;}
 const source=sourceLayerBank(files,name,id,true,sharedCross),a=new DataView(source.attributes.buffer,source.attributes.byteOffset,source.attributes.byteLength),before=a.getUint32(id*4,true);
 if((before&0x1ff)===0x65)return {id,edit:null,block:binding.block};
 if(source.kind!=='primary'||source.count!==source.capacity||(before&0x1ff)!==0)mapError('Cross-bank South exit requires a full primary bank and an ordinary floor threshold.');
 const target=sourceLayerBank(files,name,choices.split,true,sharedCross);
 if(target.kind!=='secondary'||target.width!==source.width||target.tiles===source.tiles||target.attributes===source.attributes)mapError('Cross-bank South exit requires independent four-byte assigned banks.');
 const w=m.doc.parsed.warp_events[binding.warpIndex],x=at%m.width,y=Math.floor(at/m.width),cat=sourceMapWalkingCatalogue(files,name),native=cat.get(id);
 const neighbor=m.doc.parsed.warp_events.flatMap((v,i)=>i!==binding.warpIndex&&v.y===y&&Math.abs(v.x-x)===1&&v.elevation===w.elevation&&v.dest_map===w.dest_map&&String(v.dest_warp_id)===String(w.dest_warp_id)?[{v,i,at:v.x+v.y*m.width}]:[]).filter(r=>{const b=m.blocks[r.at];return blockCollision(b)===0&&blockElevation(b)===blockElevation(binding.block)&&cat.get(blockMetatile(b))?.behavior===0x65&&cat.get(blockMetatile(b))?.label==='MB_FRLG_SOUTH_ARROW_WARP';});
 if(!native||native.label!=='MB_FRLG_NORMAL'||native.raw!==before||neighbor.length!==1)mapError('Cross-bank South exit needs exactly one adjacent existing native south-arrow warp to the same endpoint.');
 const other=neighbor[0],targetMap=readCanonicalMap(files,binding.targetName,index,false),returnWarp=targetMap.doc.parsed.warp_events[binding.targetIndex],targetAt=returnWarp.x+returnWarp.y*targetMap.width,returnBlock=targetMap.blocks[targetAt],returnRecord=sourceMapWalkingCatalogue(files,binding.targetName).get(blockMetatile(returnBlock));
 if(String(returnWarp.dest_warp_id)!==String(other.i)&&String(returnWarp.dest_warp_id)!==String(binding.warpIndex)||!returnRecord||![0x60,0x65,0x69].includes(returnRecord.behavior)||!(returnWarp.elevation===0||returnWarp.elevation===blockElevation(returnBlock))||returnRecord.behavior!==0x69&&blockCollision(returnBlock)!==0)mapError('Cross-bank South exit needs an exact native return threshold.');
 const approach=at-m.width;
 if(y===0||blockCollision(m.blocks[approach])!==0||blockElevation(m.blocks[approach])!==blockElevation(binding.block))mapError('Cross-bank South exit needs an open north approach at matching elevation.');
 if((m.doc.parsed.coord_events||[]).some(e=>[at,other.at,approach].includes(e.x+e.y*m.width)))mapError('A coordinate script owns this threshold; review separately.');
 for(const path of [index.paths.maps+'/'+name+'/scripts.inc','data/pikayellow/maps/'+name+'/scripts.inc']){const raw=files.get(path);if(raw&&/^\s*(?:setmetatile|setwarp|warp|warpsilent|warpteleport|setdynamicwarp)\b/m.test(dec.decode(raw)))mapError('This map has scripted warp or tile mutations; review separately.');}
 if((targetMap.doc.parsed.coord_events||[]).some(e=>e.x===returnWarp.x&&e.y===returnWarp.y))mapError('A coordinate script owns this return threshold; review separately.');
 for(const path of [index.paths.maps+'/'+binding.targetName+'/scripts.inc','data/pikayellow/maps/'+binding.targetName+'/scripts.inc']){const raw=files.get(path);if(raw&&new RegExp('^\\s*setmetatile\\s+'+returnWarp.x+'\\s*,\\s*'+returnWarp.y+'\\s*,','m').test(dec.decode(raw)))mapError('The return threshold has a scripted tile mutation; review separately.');}
 const warpIdentity=crc32(enc.encode(JSON.stringify([binding.warpIdentity,other.v,m.blocks[other.at],m.blocks[approach],returnBlock,returnRecord.raw])));
 const art=source.tiles.subarray(id*16,id*16+16),after=((before&~0x1ff)|0x65)>>>0,d=new DataView(target.attributes.buffer,target.attributes.byteOffset,target.attributes.byteLength);
 let local=-1;for(let j=0;j<target.count;j++)if(d.getUint32(j*4,true)===after&&sameArray(target.tiles.subarray(j*16,j*16+16),art)){local=j;break;}
 if(local<0&&target.count>=target.capacity)mapError('No unused end-of-bank space for a cross-bank South exit.');
 const newId=target.offset+(local<0?target.count:local),rule={name,at,block:binding.block,newId,warpIdentity,kind:'south-exit-cross'};
 const edit=local>=0?null:{name,id,behaviorKind:'south-exit',warpAt:at,warpIdentity,newId,label:target.label,tilePath:target.tilePath,attrPath:target.attrPath,tilesCrc:crc32(target.tiles),attrsCrc:crc32(target.attributes),crossBank:true,sourceTilePath:source.tilePath,sourceAttrPath:source.attrPath,sourceTilesCrc:crc32(source.tiles),sourceAttrsCrc:crc32(source.attributes),sourceOwnerIdentity:source.ownerIdentity,targetOwnerIdentity:target.ownerIdentity};
 return {id:newId,edit,rule,block:binding.block,crossBinding:{...binding,targetAt,neighborAt:[other.at,approach],extraWarpIndex:other.i}};
}
// Shared physical blockdata gets one edit only after EVERY owner proves the
// same coordinate, assigned bank pair, and independently safe warp endpoints.
function sharedSouthLayoutGroup(files,name,index){
 const m=readCanonicalMap(files,name,index);
 if(m.owners.length<2||m.owners.length>32||!m.owners.includes(name))mapError('Choose a shared layout with 2–32 registered owners.');
 const layouts=[...index.layouts.values()].filter(l=>l.blockdata_filepath===m.blockdata);
 const owners=m.owners.map(n=>readCanonicalMap(files,n,index,false));
 const layoutIds=new Set(owners.map(o=>o.layout)),reference=index.layouts.get(m.layout);
 if([...index.layouts.values()].some(l=>l.border_filepath===m.blockdata)||layouts.some(l=>!layoutIds.has(l.id)||l.width!==m.width||l.height!==m.height||l.layout_version!=='frlg'||l.game_version!=='frlg'||l.primary_tileset!==reference.primary_tileset||l.secondary_tileset!==reference.secondary_tileset))mapError('Shared layout has unregistered or incompatible geometry or assigned tileset owners.');
 if(new Set(owners.map(o=>o.id)).size!==owners.length||owners.some(o=>o.doc.parsed.shared_events_map||o.doc.parsed.shared_scripts_map||o.doc.parsed.warp_events_no_include||!Array.isArray(o.doc.parsed.warp_events)))mapError('Shared native event or script ownership is not reviewed.');
 // A duplicate map ID elsewhere would make exterior return ownership ambiguous.
 const allIds=index.names.map(n=>mapDocument(files,n,index).j.id);
 if(owners.some(o=>allIds.filter(id=>id===o.id).length!==1))mapError('Shared map ID is not unique.');
 return {m,owners};
}
export function sourceSharedSouthExitCloneCandidate(files,name,at){
 const index=sourceMapIndex(files),{m,owners}=sharedSouthLayoutGroup(files,name,index),rows=[];
 if(!int(at,0,m.blocks.length-1))mapError('Choose an in-bounds shared threshold.');
 for(const owner of owners){
  try{
   // This bounded shared repair handles ordinary interiors with empty
   // automatic map-script tables. Unknown event/script ownership is not proof.
   const scriptPaths=[index.paths.maps+'/'+owner.name+'/scripts.inc','data/pikayellow/maps/'+owner.name+'/scripts.inc'],scripts=scriptPaths.map(path=>files.get(path)).filter(b=>b instanceof Uint8Array).map(b=>dec.decode(b));
   const rootPattern=new RegExp('^'+owner.name+'_MapScripts::?\\s*\\n\\s*\\.byte\\s+0(?:\\s|$)','m');
   if(!scripts.length||scripts.some(text=>!rootPattern.test(text)||/^\s*\.(?:include|incbin)\b/m.test(text)))mapError('Shared owner has a missing or non-empty automatic map-script table.');
   const binding=sourceSouthExitBinding(files,owner.name,at,index,true),c=sourceCrossSouthExitCandidate(files,owner.name,at,binding,index,true);
   if(!c?.rule||c.rule.kind!=='south-exit-cross'||!c.crossBinding)mapError('Only reviewed ordinary floor-to-South-exit cross-bank variants may be shared.');
   const target=readCanonicalMap(files,c.crossBinding.targetName,index,false);
   if(target.blockdata===m.blockdata)mapError('A shared exit cannot return into the same physical layout.');
   if(![index.paths.maps+'/'+target.name+'/scripts.inc','data/pikayellow/maps/'+target.name+'/scripts.inc'].some(path=>files.get(path) instanceof Uint8Array)||target.doc.parsed.shared_scripts_map||target.doc.parsed.shared_events_map)mapError('Shared return event/script ownership is unreviewed.');
   const warp=owner.doc.parsed.warp_events[c.crossBinding.warpIndex],ret=target.doc.parsed.warp_events[c.crossBinding.targetIndex];
   rows.push({owner,c,target,warp,ret});
  }catch(e){mapError('Shared owner '+owner.name+' refused: '+e.message);}
 }
 const first=rows.find(r=>r.owner.name===name),c=first.c;
 // Same primary/secondary label guarantees identical physical art and attribute
 // bank readers. Require each owner's candidate allocation to agree as well.
 const editShape=e=>e?JSON.stringify(Object.fromEntries(Object.entries(e).filter(([k])=>!['name','warpIdentity'].includes(k)))):null;
 if(rows.some(r=>r.c.block!==c.block||r.c.id!==c.id||editShape(r.c.edit)!==editShape(c.edit)))mapError('Shared owners do not agree on the exact replacement bank or tile.');
 const sharedOwners=owners.map(o=>o.name).join(','),warpIdentity=crc32(enc.encode(JSON.stringify([m.blockdata,m.width,m.height,m.primaryTileset,m.secondaryTileset,rows.map(r=>[r.owner.name,r.owner.id,r.owner.layout,r.c.rule.warpIdentity,r.target.name,r.target.id,r.target.layout,r.target.blockdata])])));
 const rule={...c.rule,kind:'south-exit-shared-cross',warpIdentity,sharedOwners};
 const edit=c.edit?{...c.edit,warpIdentity,sharedOwners}:null;
 const crossBindings=rows.map(r=>({name:r.owner.name,binding:r.c.crossBinding,targetBlockdata:r.target.blockdata}));
 const ownerReview=rows.map(r=>({name:r.owner.name,x:r.warp.x,y:r.warp.y,warpIndex:r.c.crossBinding.warpIndex,siblingWarpIndex:r.c.crossBinding.extraWarpIndex,targetName:r.target.name,targetIndex:r.c.crossBinding.targetIndex,targetX:r.ret.x,targetY:r.ret.y}));
 return {id:c.id,edit,rule,block:c.block,crossBindings,ownerReview,blockdata:m.blockdata};
}
export function sourceSouthExitCloneCandidate(files,name,at){
 const index=sourceMapIndex(files),binding=sourceSouthExitBinding(files,name,at,index);
 return sourceCrossSouthExitCandidate(files,name,at,binding,index)??{...sourceVariantCandidate(files,name,blockMetatile(binding.block),{behaviorKind:'south-exit',warpAt:at,warpIdentity:binding.warpIdentity}),block:binding.block};
}
export function sourceNonAnimatedDoorwayCloneCandidate(files,name,at){
 const binding=sourceWarpThresholdBinding(files,name,at,sourceMapIndex(files),'nonanimated-door');
 const variant=sourceVariantCandidate(files,name,blockMetatile(binding.block),{behaviorKind:'nonanimated-door',warpAt:at,warpIdentity:binding.warpIdentity});
 return {...variant,block:binding.block,rule:{name,at,block:binding.block,newId:variant.id,warpIdentity:binding.warpIdentity}};
}
function validSharedSouthOwners(v,name){if(typeof v!=='string'||v.length>4096)return false;const rows=v.split(',');return rows.length>=2&&rows.length<=32&&rows.every(pathName)&&new Set(rows).size===rows.length&&rows.includes(name);}
export function validateSourceLayerClones(s){
 const rules=s?.sourceDoorwayRuleEdits;if(rules!==undefined){if(!Array.isArray(rules)||rules.length>128)mapError('Too many pending doorway bindings.');const seen=new Set();for(const r of rules){if(!r||!(Object.keys(r).sort().join(',')==='at,block,name,newId,warpIdentity'||r.kind==='south-exit-cross'&&Object.keys(r).sort().join(',')==='at,block,kind,name,newId,warpIdentity'||r.kind==='south-exit-shared-cross'&&Object.keys(r).sort().join(',')==='at,block,kind,name,newId,sharedOwners,warpIdentity'&&validSharedSouthOwners(r.sharedOwners,r.name))||!pathName(r.name)||!int(r.at,0,CELLS_MAX-1)||!int(r.block,0,65535)||!int(r.newId,0,1023)||!int(r.warpIdentity,0,0xffffffff)||seen.has(r.name+':'+r.at))mapError('Invalid saved non-animated doorway binding.');seen.add(r.name+':'+r.at);}}
 const edits=s?.sourceLayerClones;if(edits===undefined)return;
 if(!Array.isArray(edits)||edits.length>128)mapError('Too many pending safe layer copies; export this batch first.');
 for(const e of edits){if(!e||!pathName(e.name)||!pathName(e.label)||!int(e.id,0,1023)||!(int(e.layer,0,2)&&e.behaviorKind===undefined||e.behaviorKind==='berry-soil'&&e.layer===undefined&&int(e.soilAt,0,CELLS_MAX-1)&&int(e.soilBlock,0,65535)||['south-exit','nonanimated-door'].includes(e.behaviorKind)&&e.layer===undefined&&int(e.warpAt,0,CELLS_MAX-1)&&int(e.warpIdentity,0,0xffffffff))||!int(e.newId,0,1023)||!int(e.tilesCrc,0,0xffffffff)||!int(e.attrsCrc,0,0xffffffff))mapError('Invalid saved layer-copy binding.');safeRelative(e.tilePath);safeRelative(e.attrPath);if(e.sharedOwners!==undefined&&(!e.crossBank||!validSharedSouthOwners(e.sharedOwners,e.name)))mapError('Invalid shared South exit ownership binding.');if(e.crossBank){if(e.crossBank!==true||e.behaviorKind!=='south-exit'||!['sourceTilesCrc','sourceAttrsCrc','sourceOwnerIdentity','targetOwnerIdentity'].every(k=>int(e[k],0,0xffffffff)))mapError('Invalid cross-bank source binding.');safeRelative(e.sourceTilePath);safeRelative(e.sourceAttrPath);if(e.sourceTilePath===e.tilePath||e.sourceAttrPath===e.attrPath)mapError('Cross-bank source and destination must be separate.');}if(s.tilesetBvdEdits?.some(x=>x.tilePath===e.tilePath||x.attrPath===e.attrPath||e.crossBank&&(x.tilePath===e.sourceTilePath||x.attrPath===e.sourceAttrPath)))mapError('Export raw BVD replacements and safe layer copies separately.');}
}
export function applySourceLayerClones(files,s){
 validateSourceLayerClones(s);if(!s.sourceLayerClones?.length)return files;
 const next=new Map(files);
 for(const e of s.sourceLayerClones){
  const result=e.behaviorKind==='berry-soil'?sourceBerrySoilCandidate(next,e.name,e.soilAt):e.behaviorKind==='south-exit'?(e.sharedOwners?sourceSharedSouthExitCloneCandidate(next,e.name,e.warpAt):sourceSouthExitCloneCandidate(next,e.name,e.warpAt)):e.behaviorKind==='nonanimated-door'?sourceNonAnimatedDoorwayCloneCandidate(next,e.name,e.warpAt):sourceLayerCloneCandidate(next,e.name,e.id,e.layer);if(!result.edit||Object.keys(result.edit).some(k=>result.edit[k]!==e[k])||Object.keys(e).length!==Object.keys(result.edit).length)mapError('Original source bank or layer-copy identity changed. Reattach and review.');
  const original=sourceLayerBank(next,e.name,e.id,!!e.crossBank,!!e.sharedOwners),b=e.crossBank?sourceLayerBank(next,e.name,e.newId-1,true,!!e.sharedOwners):original,local=e.id-original.offset,tiles=new Uint8Array(b.tiles.length+16),attrs=new Uint8Array(b.attributes.length+b.width);tiles.set(b.tiles);tiles.set(original.tiles.subarray(local*16,local*16+16),b.tiles.length);attrs.set(b.attributes);
  const d=new DataView(original.attributes.buffer,original.attributes.byteOffset,original.attributes.byteLength),v=new DataView(attrs.buffer),behavior=e.behaviorKind!==undefined,shift=behavior?0:b.width===4?29:12,mask=behavior?(b.width===4?0x1ff:0xff):(b.width===4?0x60000000:0xf000),raw=b.width===4?d.getUint32(local*4,true):d.getUint16(local*2,true),after=((raw&~mask)|((behavior?sourceWarpRuleValue(e.behaviorKind):e.layer)<<shift))>>>0;
  if(b.width===4)v.setUint32(b.attributes.length,after,true);else v.setUint16(b.attributes.length,after,true);next.set(b.tilePath,tiles);next.set(b.attrPath,attrs);
 }
 return next;
}
export function sourceMetatileUsage(files,name,kind,localId){
 const index=sourceMapIndex(files),bank=sourceTilesetMetatiles(files,name).banks.find(b=>b.kind===kind);
 if(!bank||!int(localId,0,bank.count-1))bvdError('Choose a verified bank and metatile index.');
 const owners=new Map();for(const n of index.names){const {j}=mapDocument(files,n,index);if(!owners.has(j.layout))owners.set(j.layout,[]);owners.get(j.layout).push(n);}
 const counts=new Uint32Array(bank.count),rows=[],problems=[],seen=new Set(),aliases=new Set(bank.aliases),target=bank.idStart+localId;
 let scannedLayouts=0,scannedFiles=0,scannedCells=0;
 function scan(p,n,width){
  if(typeof p!=='string'||!p.startsWith(index.paths.layoutFolder+'/'))mapError('Unverified layout binary path.');
  layoutPath(p);const b=files.get(p);if(!(b instanceof Uint8Array)||b.length!==n*2)mapError('Layout binary size differs from declared geometry.');
  const duplicate=seen.has(p),matches=[];let found=0;
  for(let i=0;i<n;i++){
   const id=blockMetatile(b[2*i]|b[2*i+1]<<8),slot=id-bank.idStart;
   if(!duplicate&&slot>=0&&slot<bank.count)counts[slot]++;
   if(id===target){found++;if(matches.length<32)matches.push(width?{x:i%width,y:Math.floor(i/width)}:{index:i});}
  }
  if(!duplicate){seen.add(p);scannedFiles++;scannedCells+=n;}
  return {found,matches,path:p,shared:duplicate};
 }
 for(const l of index.layouts.values()){
  if(!aliases.has(kind==='primary'?l.primary_tileset:l.secondary_tileset))continue;
  scannedLayouts++;const mapNames=owners.get(l.id)||[],r={layout:l.id,maps:mapNames,map:null,border:null};
  try{
   if(!int(l.width,1,512)||!int(l.height,1,512)||l.width*l.height>CELLS_MAX)mapError('Unsupported layout dimensions.');
   r.map=scan(l.blockdata_filepath,l.width*l.height,l.width);
  }catch(e){problems.push({layout:l.id,part:'map',message:e.message});}
  try{
   if(l.border_filepath!==undefined){
    if(l.border_width===undefined&&l.border_height===undefined){
     // Some fixed classic projects omit geometry. The verified four-word
     // border can still be counted without inventing x/y coordinates.
     r.border=scan(l.border_filepath,4,null);
    }else{
     if(!int(l.border_width,1,16)||!int(l.border_height,1,16))mapError('Unsupported border dimensions.');
     r.border=scan(l.border_filepath,l.border_width*l.border_height,l.border_width);
    }
   }
  }catch(e){problems.push({layout:l.id,part:'border',message:e.message});}
  if(r.map?.found||r.border?.found)rows.push(r);
 }
 // A zero in an incomplete scan is not evidence of non-use. Script-created
 // tiles and runtime edits are not part of the static report either way.
 return {label:bank.label,kind,localId,globalId:target,aliases:bank.aliases.slice(),scannedLayouts,scannedFiles,scannedCells,
  count:counts[localId],used:Array.from(counts,(_,i)=>i).filter(i=>counts[i]>0),
  unused:problems.length?null:Array.from(counts,(_,i)=>i).filter(i=>counts[i]===0),rows,problems};
}
const sameArray=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
export function validateSourceBvdEdits(s){
 const edits=s?.tilesetBvdEdits;if(edits===undefined)return;
 if(!Array.isArray(edits)||edits.length>16)bvdError('Too many pending metatile banks; export this batch first.');
 const paths=new Set();
 for(const e of edits){
  if(!e||!pathName(e.name)||!pathName(e.label)||!['primary','secondary'].includes(e.kind)||!int(e.count,1,1024)||!bvdWidth(e.family)||!Array.isArray(e.owners)||!e.owners.length||e.owners.length>4096||e.owners.some(x=>!pathName(x))||new Set(e.owners).size!==e.owners.length||!Array.isArray(e.symbols)||e.symbols.length!==2||e.symbols.some(x=>!pathName(x)))bvdError('Invalid saved bank binding.');
  for(const p of [e.tilePath,e.attrPath]){safeRelative(p);if(paths.has(p))bvdError('Duplicate native metatile target.');paths.add(p);}
  for(const key of ['before','after']){const b=e[key];if(!Array.isArray(b)||b.length!==8+e.count*(16+bvdWidth(e.family))||b.some(x=>!int(x,0,255)))bvdError('Invalid saved BVD bytes.');const d=parsePorymapBvd(Uint8Array.from(b));if(d.count!==e.count||d.family!==e.family)bvdError('Saved BVD provenance mismatch.');}
 }
}
export function snapshotSourceBvdEdit(bank,bytes,confirm=false){
 const d=parsePorymapBvd(bytes);if(d.family!==bank.family||d.count!==bank.count)bvdError('Choose BVD from the same game family with the exact original bank count. Resize and conversion are not supported.');
 if(sameArray(bytes,bank.data))return null;if(!confirm)bvdError('Confirm raw tile/attribute replacement for all listed owners.');
 const {name,kind,label,owners,tilePath,attrPath,symbols,count,family}=bank,e={name,kind,label,owners:[...owners],tilePath,attrPath,symbols:[...symbols],count,family,before:Array.from(bank.data),after:Array.from(bytes)};
 validateSourceBvdEdits({tilesetBvdEdits:[e]});return e;
}
export function applySourceBvdEdits(files,s){
 validateSourceBvdEdits(s);if(!s.tilesetBvdEdits?.length)return {files,metatiles:[]};
 const planned=new Map(),metatiles=[],refs=new Map(),cache=new Map();
 for(const e of s.tilesetBvdEdits){
  if(!cache.has(e.name))cache.set(e.name,sourceTilesetMetatiles(files,e.name).banks);
  const b=cache.get(e.name).find(x=>x.kind===e.kind);
  if(!b||b.label!==e.label||b.family!==e.family||b.count!==e.count||b.tilePath!==e.tilePath||b.attrPath!==e.attrPath||!sameArray(b.symbols,e.symbols)||!sameArray(b.owners,e.owners)||!sameArray(b.data,e.before))bvdError('Original bank binding, bytes or ownership changed; review again.');
  const d=parsePorymapBvd(Uint8Array.from(e.after));for(const [p,data,old] of [[b.tilePath,d.tiles,b.tiles],[b.attrPath,d.attributes,b.attributes]]){refs.set(p,b.declaration);if(!sameArray(data,old))planned.set(p,data);}
  metatiles.push({map:e.name,kind:e.kind,label:e.label,owners:e.owners,count:e.count,tilePath:e.tilePath,attrPath:e.attrPath});
 }
 for(const [p,b] of files){if(!(/\.(?:c|h|s|inc|mk)$/i.test(p)||p==='Makefile')||!(b instanceof Uint8Array))continue;for(const m of dec.decode(b).matchAll(/"([^"\r\n]+)"/g))if(refs.has(m[1])&&refs.get(m[1])!==p)bvdError('Additional direct reference in '+p+'; review source.');}
 const next=new Map(files);for(const [p,b] of planned)next.set(p,b);return {files:next,metatiles};
}

// Read-only flattened lower/upper metatile preview. Palette index zero is
// transparent on the upper layer; the backdrop uses the lower tile's bank.
class SourceTileUnavailable extends Error {}
// blanks: a block may use tiles past the end of its tileset. The game has whatever lies in video memory there, mostly nothing, so those
// eighths stay empty and the rest is drawn. A block made only of such tiles is still unavailable.
export function renderSourceMetatile(words,sheets,palettes,tileSplit,{blanks=false}={}){
 if(words.length!==8)throw Error('Expected eight native tile words.');
 const rgba=new Uint8ClampedArray(16*16*4);
 if(blanks){
  // 0: to draw, 1: past the end of the sheet, 2: nothing in it and in one of the palettes maps don't load (13 to 15 are the menus'). A palette the map should have stays missing.
  const kinds=words.map(v=>{
   const id=v&1023,s=sheets[id>=tileSplit?1:0],local=id-(id>=tileSplit?tileSplit:0),cols=s.width/8;
   if(local>=(s.count??s.width*s.height/64))return 1;
   if(palettes.get(v>>>12)||v>>>12<13)return 0;
   for(let y=0;y<8;y++)for(let x=0;x<8;x++)if(s.pixels[(Math.floor(local/cols)*8+y)*s.width+(local%cols)*8+x])return 0;
   return 2;
  });
  if(kinds.some(Boolean)&&kinds.some(k=>k!==1)){
   const back=[...(palettes.get(0)?.[0]??[0,0,0]).map(c=>((c>>3)<<3)|(c>>5)),255];
   for(let at=0;at<rgba.length;at+=4)rgba.set(back,at);
   words=words.map((v,i)=>kinds[i]?null:v);
  }
 }
 for(let i=0;i<8;i++){
  if(words[i]===null)continue;
  const v=words[i],id=v&1023,bank=id>=tileSplit?1:0,s= sheets[bank],local=id-(bank?tileSplit:0),cols=s.width/8,colors=palettes.get(v>>>12);
  if(!colors||local>=(s.count??s.width*s.height/64))throw new SourceTileUnavailable('Metatile references missing source graphics or palette.');
  for(let y=0;y<8;y++)for(let x=0;x<8;x++){
   const sx=(local%cols)*8+(v&1024?7-x:x),sy=Math.floor(local/cols)*8+(v&2048?7-y:y),n=s.pixels[sy*s.width+sx];
   if(n>15)throw Error('Source tiles must use 4-bit indices.');
   if(i>=4&&!n)continue;
   const at=(((i%4>>1)*8+y)*16+(i%2)*8+x)*4;
   rgba.set([...colors[n].map(c=>((c>>3)<<3)|(c>>5)),255],at);
  }
 }
 return rgba;
}

// There are two incompatible native mixed-bank ABIs. Heart & Soul has a
// 640/7 base and an _EMERALD override; the Upgrade Project's pinned Expansion
// has a 512/6 base and a _FRLG override selected by MapLayout::isFrlg.
// A suffix is only a signal to verify the exact runtime, never proof by itself.
function mixedBankVariant(defs){
 const hns=/^\s*#\s*define\s+NUM_(?:METATILES|TILES|PALS)_IN_PRIMARY_EMERALD\b/m.test(defs),upc=/^\s*#\s*define\s+NUM_(?:METATILES|TILES|PALS)_IN_PRIMARY_FRLG\b/m.test(defs);
 if(hns&&upc)mapError('Conflicting mixed-engine bank selectors.');
 return hns?'hns-emerald':upc?'upc-frlg':null;
}
function mixedBankBoundary(files,paths,defs,kind,total,variant){
 const keys={Metatiles:['define_metatiles_primary','NUM_METATILES_IN_PRIMARY'],Tiles:['define_tiles_primary','NUM_TILES_IN_PRIMARY'],Pals:['define_pals_primary','NUM_PALS_IN_PRIMARY']},[config,key]=keys[kind],sym=paths.cfg.get('ident/'+config)||key,normal=directDefine(defs,sym),suffix=variant==='upc-frlg'?'_FRLG':'_EMERALD',other=directDefine(defs,key+suffix);
 if(sym!==key||!int(normal,1,total-1)||!int(other,1,total-1)||normal===other||paths.cfg.has('global_constant/'+sym)&&configInt(paths.cfg.get('global_constant/'+sym))!==normal||paths.cfg.has('global_constant/'+key+suffix)&&configInt(paths.cfg.get('global_constant/'+key+suffix))!==other)mapError('Unsupported mixed '+kind.toLowerCase()+' capacity.');
 const body=fileText(files,'src/fieldmap.c').replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g,''),name='GetNum'+kind+'InPrimary';
 if(variant==='upc-frlg'){
  // Expansion c9a7ce3: mapjson's explicit layout_version writes the isFrlg
  // byte. Require the same concrete selector and compiler mapping; no build-
  // target, game-directory or filename inference for an absent layout version.
  if(normal!==(kind==='Pals'?6:512)||other!==(kind==='Pals'?7:640)||total!==(kind==='Pals'?13:1024))mapError('Unsupported Upgrade Project mixed '+kind.toLowerCase()+' capacity.');
  const selector=new RegExp('\\bu32\\s+'+name+'\\s*\\(\\s*struct\\s+MapLayout\\s+const\\s*\\*\\s*mapLayout\\s*\\)\\s*\\{\\s*return\\s+mapLayout->isFrlg\\s*\\?\\s*'+key+'_FRLG\\s*:\\s*'+key+'\\s*;\\s*\\}','g');
  const signatures=new RegExp('\\b'+name+'\\s*\\([^)]*\\)\\s*\\{','g');
  if([...body.matchAll(selector)].length!==1||[...body.matchAll(signatures)].length!==1)mapError('Unverified mixed-engine '+kind.toLowerCase()+' runtime split.');
  const field=fileText(files,paths.fieldmap).replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g,''),layouts=[...field.matchAll(/\bstruct\s+MapLayout\s*\{([^{}]*)\}/g)];
  if(layouts.length!==1||!(/\bbool8\s+isFrlg\s*;/.test(layouts[0][1])))mapError('Unverified Upgrade Project layout selector field.');
  const compiler=fileText(files,'tools/mapjson/mapjson.cpp');
  if(!/\bstring\s+layout_version\s*=\s*json_to_string\(\s*layout\s*,\s*"layout_version"\s*,\s*true\s*\)\s*;/.test(compiler)||[...compiler.matchAll(/if\s*\(\s*layout_version\s*==\s*"frlg"\s*\)\s*text\s*<<\s*"\\t\.byte TRUE\\n"\s*;\s*else\s*text\s*<<\s*"\\t\.byte FALSE\\n"\s*;/g)].length!==1)mapError('Unverified Upgrade Project layout compiler mapping.');
  return l=>l?.layout_version==='frlg'?other:l?.layout_version==='emerald'?normal:null;
 }
 const switchBody=new RegExp(name+'\\s*\\([^)]*\\)\\s*\\{\\s*switch\\s*\\([^)]*layoutVersion\\s*\\)\\s*\\{\\s*case\\s+LAYOUT_VERSION_FRLG\\s*:\\s*(?:return\\s+'+key+'\\s*;\\s*)?case\\s+LAYOUT_VERSION_HNS\\s*:\\s*return\\s+'+key+'\\s*;\\s*default\\s*:\\s*return\\s+'+key+'_EMERALD\\s*;');
 if(!switchBody.test(body))mapError('Unverified mixed-engine '+kind.toLowerCase()+' runtime split.');
 return l=>l?.layout_version==='emerald'?other:['frlg','hns'].includes(l?.layout_version)?normal:null;
}
function mixedArtworkSplit(files,paths,view,defs,kind,total,variant){
 const l=sourceMapIndex(files).layouts.get(view.layout),boundary=mixedBankBoundary(files,paths,defs,kind,total,variant)(l);
 if(!int(boundary,1,total-1))mapError('Unsupported mixed-engine artwork layout version.');
 return boundary;
}
function mixedArtworkBanks(files,paths,view,choices){
 const headers=bvdHeader(fileText(files,palettePath(paths,'tilesets_headers','src/data/tilesets/headers.h'))),source=fileText(files,palettePath(paths,'tilesets_metatiles','src/data/tilesets/metatiles.h'));
 return [view.primaryTileset,view.secondaryTileset].map((label,i)=>{
  const h=headers.get(label);if(!h||h.secondary!==!!i)mapError('Unverified mixed tileset binding.');
  const path=bvdPath(source,h.tiles,16,true),tiles=files.get(path),count=tiles?.length/16;
  if(!int(count,1,i?1024-choices.split:choices.split))mapError('Unsupported mixed metatile geometry.');
  return{kind:i?'secondary':'primary',tiles,count};
 });
}
// Read-only palette slots follow the native global array index, not the
// position within the secondary slot range. H&S secondary slot 7 loads
// palette 07, not palette 00. Do not relax palette-writing restrictions.
function mixedArtworkPalettes(files,paths,view,header,graphics,paletteSplit,total){
 const headers=tilesetHeaders(header),slots=[];
 for(const [i,label] of [view.primaryTileset,view.secondaryTileset].entries()){
  const h=headers.get(label);if(!h||h.secondary!==!!i)mapError('Unverified mixed palette declaration.');
  const entries=paletteArray(graphics,h.symbol),folder=palettePath(paths,i?'data_secondary_tilesets_folders':'data_primary_tilesets_folders',i?'data/tilesets/secondary':'data/tilesets/primary',true);
  for(let slot=i?paletteSplit:0;slot<(i?total:paletteSplit);slot++){
   const p=entries[slot];if(!p)continue;
   const source=safeRelative(p.source);
   if(!source.startsWith(folder+'/')||!source.endsWith('.pal')||p.compiled&&files.has(p.compiled))continue; // the same file under a second name is no matter for reading
   const b=files.get(source);if(!(b instanceof Uint8Array))continue;
   try{const d=jascSource(strictDec.decode(b));if(d.colors.length===16)slots.push({slot,colors:d.colors});}catch{}
  }
 }
 return {slots};
}

export async function sourceMapArtwork(files,name,ids,{allowUnavailable=false}={}){
 const {readIndexedPNG}=await import('./ui-game-assets.js'),idx=sourceMapIndex(files),view=readCanonicalMap(files,name,idx,false),paths=idx.paths;
 const defs=fileText(files,paths.constants).replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g,'');
 const choices=mapMetatileChoices(files,view,idx),variant=mixedBankVariant(defs);
 const tileTotal=directDefine(defs,'NUM_TILES_TOTAL');
 const header=fileText(files,palettePath(paths,'tilesets_headers','src/data/tilesets/headers.h')),graphics=sourceArtworkGraphics(files,palettePath(paths,'tilesets_graphics','src/data/tilesets/graphics.h'),view.primaryTileset);
 let profile,meta,pal,tileSplit;
 if(variant){
  if(!choices.verified||tileTotal!==1024)mapError('Mixed-layout metatile or graphics assignment is not verified.');
  profile={split:choices.split,total:1024};
  meta={banks:mixedArtworkBanks(files,paths,view,choices)};
  tileSplit=mixedArtworkSplit(files,paths,view,defs,'Tiles',tileTotal,variant);
  const paletteTotal=definePaletteCount(files,paths,'define_pals_total','NUM_PALS_TOTAL'),paletteSplit=mixedArtworkSplit(files,paths,view,defs,'Pals',paletteTotal,variant);
  pal=mixedArtworkPalettes(files,paths,view,header,graphics,paletteSplit,paletteTotal);
 }else {
  profile=bvdProfile(files,paths);meta=sourceTilesetMetatiles(files,name);pal=sourceTilesetPalettes(files,name,true);
  tileSplit=directDefine(defs,'NUM_TILES_IN_PRIMARY');
 }
 if(!int(tileSplit,1,1023)||tileTotal!==1024||meta.banks.length!==2)mapError('Unsupported native graphic or metatile bank split.');
 const sheets=[];
 for(const [i,label] of [view.primaryTileset,view.secondaryTileset].entries()){
   if(!pathName(label))mapError('Invalid native tileset symbol.');
   const h=[...header.matchAll(/\bconst\s+struct\s+Tileset\s+([A-Za-z_]\w*)\s*=\s*\{([^{}]*)\}\s*;/g)].filter(x=>x[1]===label),m=h.length===1?[...h[0][2].matchAll(/\.tiles\s*=\s*([A-Za-z_]\w*)\s*,/g)]:[];
   if(m.length!==1)mapError('Missing unique source tile graphics symbol.');
   const decl=[...graphics.matchAll(/\bconst\s+u32\s+([A-Za-z_]\w*)\s*\[\s*\]\s*=\s*(?:INCGFX_U32\(\s*"([^"\r\n]+\.png)"\s*,\s*"(\.4bpp(?:\.lz|\.smol|\.fastSmol)?)"\s*(?:,\s*"-num_tiles (\d+) -Wnum_tiles"\s*)?\)|INCBIN_U32\(\s*"([^"\r\n]+\.4bpp(?:\.lz|\.smol|\.fastSmol)?)"\s*\))\s*;/g)].filter(x=>x[1]===m[0][1]);
   if(decl.length!==1)mapError('Unsupported native source graphic declaration.');
   const png=safeRelative(decl[0][2]||decl[0][5].replace(/\.4bpp(?:\.lz|\.smol|\.fastSmol)?$/,'.png')),compiled=decl[0][5]||png.replace(/\.png$/,decl[0][3]),folder=palettePath(paths,i?'data_secondary_tilesets_folders':'data_primary_tilesets_folders',i?'data/tilesets/secondary':'data/tilesets/primary',true);
   if(!png.startsWith(folder+'/')||files.has(compiled))mapError('Ambiguous compiled/source tile graphics.');
   const s=await readIndexedPNG(files.get(png));
   if(s.width%8||s.height%8||s.width*s.height/64>(i?tileTotal-tileSplit:tileSplit)||s.pixels.some(p=>p>15))mapError('Unsupported 4bpp source tile sheet.');
   s.count=decl[0][4]?Number(decl[0][4]):s.width*s.height/64;if(!int(s.count,1,s.width*s.height/64))mapError('Invalid source tile count.');sheets.push(s);
 }
 const palettes=new Map(pal.slots.map(s=>[s.slot,s.colors])),out=new Map(),requested=[...new Set(ids)];
 for(const id of requested){
  const bank=meta.banks.find(b=>b.kind===(id>=profile.split?'secondary':'primary')),local=id-(id>=profile.split?profile.split:0);
  if(!int(id,0,profile.total-1)||!bank||local>=bank.count)mapError('Metatile is outside the verified original source bank.');
  const words=Array.from({length:8},(_,j)=>bank.tiles[local*16+j*2]|bank.tiles[local*16+j*2+1]<<8);
  try{out.set(id,renderSourceMetatile(words,sheets,palettes,tileSplit,{blanks:allowUnavailable}));}
  catch(e){if(!allowUnavailable||!(e instanceof SourceTileUnavailable))throw e;}
 }
 return out;
}
// Share the existing strict token-preserving JSON reader/writer with reviewed
// source authoring adapters. Never rewrite unrelated JSON fields or whitespace.
export {strictJSON as readSourceJSONTokens,editJSON as editSourceJSONTokens};
