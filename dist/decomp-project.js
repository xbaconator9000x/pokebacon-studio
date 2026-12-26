// Reads a pret-style decomp project (pokeemerald, pokeemerald-expansion, pokefirered,
// Heart & Soul) straight from its own files. Input is a Map of path -> Uint8Array, the
// same shape source-archive.js produces. Nothing here guesses at ROM offsets.
const dec = new TextDecoder();
const text = (files, path) => { const b = files.get(path); return b ? dec.decode(b) : null; };
const json = (files, path) => { const t = text(files, path); if (t == null) return null; try { return JSON.parse(t); } catch { return null; } };

export function detectDecomp(files) {
  if (!files.has('data/maps/map_groups.json') || !files.has('data/layouts/layouts.json')) return null;
  const make = text(files, 'Makefile') || '';
  const has = p => [...files.keys()].some(k => k.startsWith(p));
  let engine = 'pokeemerald';
  if (/pokefirered|firered/i.test(make) && !has('include/config/')) engine = 'pokefirered';
  else if (has('include/config/') || files.has('include/constants/expansion.h') || /expansion/i.test(make)) engine = 'pokeemerald-expansion';
  const build = /^\s*TITLE\s*[:?]?=\s*(.+)$/m.exec(make);
  return { engine, title: build ? build[1].trim() : null, hasSpeciesNames: files.has('src/data/text/species_names.h') };
}

export function readMapGroups(files) {
  const g = json(files, 'data/maps/map_groups.json'); if (!g) return [];
  const out = [];
  (g.group_order || []).forEach((label, group) => {
    (g[label] || []).forEach((name, index) => out.push({ group, index, groupLabel: label, name }));
  });
  return out;
}

export function readDecompMaps(files) {
  return readMapGroups(files).map(m => {
    const j = json(files, `data/maps/${m.name}/map.json`);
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
  const l = json(files, 'data/layouts/layouts.json'); if (!l) return [];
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
const CELLS_MAX=32768, EDITS_MAX=4096;
const enc=new TextEncoder(), strictDec=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true});
function mapError(msg){throw Error('Source maps: '+msg);}
function own(o,k){return Object.hasOwn(o,k);}
function int(n,min,max){return Number.isInteger(n)&&n>=min&&n<=max;}
function pathName(n){return typeof n==='string'&&/^[A-Za-z0-9_]+$/.test(n)&&n.length<=160;}
function layoutPath(p){if(typeof p!=='string'||p.length>512||p.includes('\\')||!/^data\/layouts\/[A-Za-z0-9_./-]+\.bin$/.test(p)||p.split('/').some(x=>x==='.'||x==='..'||x===''))mapError('Unsupported layout path.');return p;}
function fileText(files,p){const b=files.get(p);if(!(b instanceof Uint8Array))mapError('Missing '+p+'.');return strictDec.decode(b);}
function strictJSON(files,p){
  const src=fileText(files,p);if(src.length>4*1024*1024)mapError('JSON too large.');
  // Track just primitive token spans. Unlike JSON.stringify, replacing these
  // spans preserves unknown properties, whitespace, escaping and order.
  const spans=new Map(), values=new Map();let at=0;
  const ws=()=>{while(/[ \t\r\n]/.test(src[at]||''))at++;};
  const err=()=>mapError('Invalid or ambiguous JSON: '+p);
  const str=()=>{const a=at++;let c;while(at<src.length){c=src[at++];if(c==='\\'){at++;continue;}if(c==='"'){try{return JSON.parse(src.slice(a,at));}catch{err();}}}err();};
  function read(path,depth=0){
    if(depth>40)err();ws();const a=at,c=src[at],key=JSON.stringify(path);
    if(c==='{'){at++;ws();const seen=new Set();if(src[at]==='}'){at++;return;}
      while(true){ws();if(src[at]!=='"')err();const k=str();if(seen.has(k))err();seen.add(k);ws();if(src[at++]!==':')err();read([...path,k],depth+1);ws();if(src[at]==='}'){at++;return;}if(src[at++]!==',')err();}
    }
    if(c==='['){at++;ws();if(src[at]===']'){at++;return;}let i=0;while(true){read([...path,i++],depth+1);ws();if(src[at]===']'){at++;return;}if(src[at++]!==',')err();}}
    let v;if(c==='"')v=str();else{const m=/^(?:true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)/.exec(src.slice(at));if(!m)err();at+=m[0].length;v=JSON.parse(m[0]);}
    spans.set(key,[a,at]);values.set(key,v);
  }
  read([]);ws();if(at!==src.length)err();return {src,parsed:JSON.parse(src),spans,values};
}
function editJSON(doc,changes){let src=doc.src;const edits=[];for(const {path,before,after} of changes){const key=JSON.stringify(path),span=doc.spans.get(key);if(!span||doc.values.get(key)!==before)mapError('Map JSON field changed; review again.');if(before===after)continue;edits.push({span,after});}
  edits.sort((a,b)=>b.span[0]-a.span[0]);let end=src.length;for(const {span:[a,b],after} of edits){if(b>end)mapError('Conflicting JSON edits.');src=src.slice(0,a)+JSON.stringify(after)+src.slice(b);end=a;}return enc.encode(src);
}
function mapMasks(files){
  const p='include/global.fieldmap.h';const s=fileText(files,p).replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g,'');
  for(const [key,expected] of [['METATILE_ID',0x3ff],['COLLISION',0xc00],['ELEVATION',0xf000]]){
    const found=[...s.matchAll(new RegExp('^\\s*#\\s*define\\s+MAPGRID_'+key+'_MASK\\b([^\\n]*)$','gm'))];
    if(found.length!==1||!/^\s*(?:0[xX][0-9a-fA-F]+|\d+)\s*$/.test(found[0][1])||Number(found[0][1].trim())!==expected)mapError('Unsupported or ambiguous map masks; no writes attempted.');
  }
  return true;
}
function sourceMapIndex(files){
  mapMasks(files);
  const groups=strictJSON(files,'data/maps/map_groups.json').parsed;
  if(!Array.isArray(groups.group_order)||new Set(groups.group_order).size!==groups.group_order.length)mapError('Invalid map group table.');
  const names=[];for(const label of groups.group_order){if(!pathName(label)||!Array.isArray(groups[label]))mapError('Unknown map group.');for(const name of groups[label]){if(!pathName(name))mapError('Invalid map directory.');names.push(name);}}
  if(!names.length||names.length>4096||new Set(names).size!==names.length)mapError('Ambiguous map directories.');
  const layoutDoc=strictJSON(files,'data/layouts/layouts.json').parsed;if(!Array.isArray(layoutDoc.layouts))mapError('Missing layouts.');
  const layouts=new Map();for(const l of layoutDoc.layouts){if(!l||!pathName(l.id)||layouts.has(l.id))mapError('Ambiguous layout IDs.');layouts.set(l.id,l);}
  return {names,layouts};
}
export function sourceMapSupported(files){try{sourceMapIndex(files);return true;}catch{return false;}}
export function sourceMapNames(files){return sourceMapIndex(files).names;}
function mapDocument(files,name,index){if(!pathName(name)||!index.names.includes(name))mapError('Map not in the original source groups.');const path='data/maps/'+name+'/map.json',doc=strictJSON(files,path),j=doc.parsed;
 if(!j||!pathName(j.id)||!pathName(j.layout)||!index.layouts.has(j.layout))mapError('Unknown map or layout.');return {path,doc,j};}
function readCanonicalMap(files,name,index,checkOwners=true){
  const {path,doc,j}=mapDocument(files,name,index),l=index.layouts.get(j.layout),w=l.width,h=l.height,blockdata=layoutPath(l.blockdata_filepath);
  if(!int(w,1,512)||!int(h,1,512)||w*h>CELLS_MAX)mapError('Unsupported map size.');
  const bytes=files.get(blockdata);if(!(bytes instanceof Uint8Array)||bytes.length!==2*w*h)mapError('Map.bin size differs from the layout.');
  const blocks=Array.from(readLayoutBlocks(files,{width:w,height:h,blockdata}));
  const owners=[];
  if(checkOwners){
    // Also consider layouts reusing the same blockdata path, not only layout IDs.
    const ids=new Set([...index.layouts.values()].filter(x=>x.blockdata_filepath===blockdata).map(x=>x.id));
    for(const m of index.names){const other=mapDocument(files,m,index).j;if(ids.has(other.layout))owners.push(m);}
  }
  const header=Object.fromEntries(MAP_HEADER_FLAGS.filter(k=>typeof j[k]==='boolean').map(k=>[k,j[k]]));
  const events=[];for(const list of EVENT_LISTS){if(!Array.isArray(j[list]))continue;j[list].forEach((e,i)=>{if(e&&int(e.x,0,w-1)&&int(e.y,0,h-1)&&JSON.stringify(e).length<=4096)events.push({list,index:i,x:e.x,y:e.y,identity:JSON.stringify(e),label:String(e.local_id??e.script??e.dest_map??e.graphics_id??list).slice(0,100)});});}
  return {name,id:j.id,layout:j.layout,width:w,height:h,blockdata,blocks,owners,header,events,doc,path};
}
export function sourceMapView(files,name){
  const m=readCanonicalMap(files,name,sourceMapIndex(files));const {doc,path,...view}=m;return view;
}
export function validateSourceMapEdits(s){
 const a=s?.mapEdits;if(a===undefined)return;if(!Array.isArray(a)||a.length>128)mapError('Invalid saved source-map edits.');
 const names=new Set();let count=0;
 for(const e of a){
   if(!e||!pathName(e.name)||names.has(e.name)||!pathName(e.layout)||!pathName(e.id)||!Array.isArray(e.cells)||!Array.isArray(e.flags)||!Array.isArray(e.events)||!Array.isArray(e.owners)||e.owners.length>4096||e.owners.some(n=>!pathName(n))||new Set(e.owners).size!==e.owners.length||!int(e.width,1,512)||!int(e.height,1,512)||e.width*e.height>CELLS_MAX)mapError('Invalid saved map binding.');
   layoutPath(e.blockdata);names.add(e.name);if(e.flags.length>MAP_HEADER_FLAGS.length||e.events.length>256||(count+=e.cells.length+e.flags.length+e.events.length)>EDITS_MAX)mapError('Too many edits; export this batch first.');
   const cells=new Set(),flags=new Set(),events=new Set();
   for(const c of e.cells){if(!c||!int(c.at,0,e.width*e.height-1)||cells.has(c.at)||!int(c.before,0,65535)||!int(c.after,0,65535)||c.before===c.after)mapError('Invalid cell edit.');cells.add(c.at);}
   for(const f of e.flags){if(!f||!MAP_HEADER_FLAGS.includes(f.key)||flags.has(f.key)||typeof f.before!=='boolean'||typeof f.after!=='boolean'||f.before===f.after)mapError('Invalid header edit.');flags.add(f.key);}
   for(const v of e.events){const key=v?.list+':'+v?.index;if(!v||!EVENT_LISTS.includes(v.list)||!int(v.index,0,255)||events.has(key)||typeof v.identity!=='string'||v.identity.length>4096||![v.beforeX,v.afterX].every(n=>int(n,0,e.width-1))||![v.beforeY,v.afterY].every(n=>int(n,0,e.height-1))||(v.beforeX===v.afterX&&v.beforeY===v.afterY))mapError('Invalid event position edit.');events.add(key);}
   if(!e.cells.length&&!e.flags.length&&!e.events.length)mapError('Empty saved map edit.');
 }
}
export function snapshotSourceMapEdit(view,{blocks=view.blocks,header=view.header,events=view.events,allowShared=false}={}){
 const e={name:view.name,id:view.id,layout:view.layout,width:view.width,height:view.height,blockdata:view.blockdata,owners:[...view.owners],cells:[],flags:[],events:[]};
 if(!Array.isArray(blocks)||blocks.length!==view.blocks.length||blocks.some(n=>!int(n,0,65535)))mapError('Invalid cell grid.');
 blocks.forEach((after,at)=>{const before=view.blocks[at];if(after!==before)e.cells.push({at,before,after});});
 if(e.cells.length&&view.owners.length>1&&!allowShared)mapError('This layout is shared. Confirm all listed map owners before editing.');
 for(const [key,before] of Object.entries(view.header)){const after=header[key];if(after!==before)e.flags.push({key,before,after});}
 const lookup=new Map(events.map(v=>[v.list+':'+v.index,v]));if(lookup.size!==view.events.length)mapError('Cannot add or remove events in this editor.');
 for(const v of view.events){const next=lookup.get(v.list+':'+v.index);if(!next)mapError('Event selection changed.');if(next.x!==v.x||next.y!==v.y)e.events.push({list:v.list,index:v.index,identity:v.identity,beforeX:v.x,beforeY:v.y,afterX:next.x,afterY:next.y});}
 if(!e.cells.length&&!e.flags.length&&!e.events.length)return null;validateSourceMapEdits({mapEdits:[e]});return e;
}
export function applySourceMapEdits(files,settings){
 validateSourceMapEdits(settings);if(!settings.mapEdits?.length)return {files,changedMaps:[]};
 const index=sourceMapIndex(files),planned=new Map(),changedMaps=[],seenBlocks=new Set();
 for(const e of settings.mapEdits){
   const m=readCanonicalMap(files,e.name,index);if(e.id!==m.id||e.layout!==m.layout||e.width!==m.width||e.height!==m.height||e.blockdata!==m.blockdata||JSON.stringify(e.owners)!==JSON.stringify(m.owners))mapError('Layout or ownership changed; reattach and review.');
   if(e.cells.length){
     if(seenBlocks.has(m.blockdata))mapError('Two queued edits write the same shared layout; combine them in a single map.');
     seenBlocks.add(m.blockdata);
     const allowed=new Set(m.blocks.map(blockMetatile));const blocks=[...m.blocks];
     for(const c of e.cells){if(blocks[c.at]!==c.before)mapError('Original map cell changed; reattach and review.');if(!allowed.has(blockMetatile(c.after)))mapError('Use only metatiles already present on this original layout.');blocks[c.at]=c.after;}
     planned.set(m.blockdata,writeLayoutBlocks(files,{width:m.width,height:m.height,blockdata:m.blockdata},blocks).get(m.blockdata));
   }
   const changes=e.flags.map(f=>({path:[f.key],before:f.before,after:f.after}));
   for(const v of e.events){const event=m.events.find(x=>x.list===v.list&&x.index===v.index);if(!event||event.identity!==v.identity||event.x!==v.beforeX||event.y!==v.beforeY)mapError('Original event changed; reattach and review.');changes.push({path:[v.list,v.index,'x'],before:v.beforeX,after:v.afterX},{path:[v.list,v.index,'y'],before:v.beforeY,after:v.afterY});}
   if(changes.length)planned.set(m.path,editJSON(m.doc,changes));
   changedMaps.push({name:e.name,layout:m.layout,affectedLayoutOwners:e.cells.length?m.owners:[],cells:e.cells.length,flags:e.flags.length,events:e.events.length});
 }
 // Only publish after all rows pass; inputs are never mutated.
 const next=new Map(files);for(const [p,b] of planned)next.set(p,b);return {files:next,changedMaps};
}
