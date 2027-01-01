import{definitionAssets,validateLibrary}from './shared-library.js';
import{makeZip,crc32}from './zip.js';
import{readSourceZip}from './source-archive.js';
export const SET_COLLECTIONS=['prefabs','terrainSets','roomStyles','wallStyles','gateStyles','buildingTemplates','interiorTemplates','romObjects'];
const safe=s=>String(s||'Asset').normalize('NFKD').replace(/[^a-z0-9_-]+/gi,'-').replace(/^-+|-+$/g,'').slice(0,85)||'Asset';
const png=b=>{if(b.length<33||[137,80,78,71,13,10,26,10].some((n,i)=>b[i]!==n)||String.fromCharCode(...b.slice(12,16))!=='IHDR')throw Error('Asset set requires lossless PNG images.');const v=new DataView(b.buffer,b.byteOffset,b.byteLength);return[v.getUint32(16),v.getUint32(20)];};
const dataURL=b=>{let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return'data:image/png;base64,'+btoa(s);};
export async function exportAssetSet({name,selection,lookup,readImage}){
 if(!Array.isArray(selection)||!selection.length||selection.length>2048)throw Error('Select 1–2048 asset templates.');
 const library={format:'pokebacon-library-1',version:1,assets:[],...Object.fromEntries(SET_COLLECTIONS.map(k=>[k,[]]))},images=[],seen=new Set(),entries=[];
 for(const {key,item}of selection){
  if(!SET_COLLECTIONS.includes(key)||!item||seen.has(key+':'+item.id))throw Error('Invalid asset selection.');
  seen.add(key+':'+item.id);library[key].push(structuredClone(item));
 }
 const ids=[...new Set(selection.flatMap(({key,item})=>definitionAssets(key,item)))];if(ids.length>4096)throw Error('Choose fewer than 4097 unique source images.');
 let total=0;
 for(const id of ids){
  const a=lookup(id);if(!a)throw Error('Missing source artwork: '+id);
  const data=await readImage(a),d=png(data);if(d[0]!==a.width||d[1]!==a.height)throw Error('Source image dimensions changed: '+a.name);
  total+=data.byteLength;if(total>70*1024*1024)throw Error('Asset set is over 70 MB. Choose fewer items.');
  const path='Images/'+safe(a.category)+'/'+String(images.length+1).padStart(3,'0')+'-'+safe(a.name)+'.png';
  const {data:ignored,src:source,...meta}=structuredClone(a);
  library.assets.push(meta);images.push({id,path,crc32:crc32(data),bytes:data.length});entries.push([path,data]);
 }
 const manifest={format:'pokebacon-asset-set-1',version:1,name:String(name||'My asset set').trim().slice(0,100),library,images};
 entries.unshift(['asset-set.json',JSON.stringify(manifest,null,2)]);
 const blob=makeZip(entries);if(blob.size>90*1024*1024)throw Error('Asset ZIP is over 90 MB. Choose fewer templates.');return blob;
}
export async function importAssetSet(bytes,catalog=[]){
 const entries=await readSourceZip(bytes);
 if(!entries.has('asset-set.json'))throw Error('This ZIP is not a PokéBacon asset set. Image-only collections must be imported as artwork.');
 const spec=JSON.parse(new TextDecoder().decode(entries.get('asset-set.json')));
 if(spec?.format!=='pokebacon-asset-set-1'||spec.version!==1||!Array.isArray(spec.images)||!Array.isArray(spec.library?.assets)||spec.images.length!==spec.library.assets.length||spec.images.length>4096)throw Error('Invalid asset set manifest.');
 const ids=new Set(),paths=new Set(),byId=new Map();for(const row of spec.images){if(!row||typeof row.id!=='string'||byId.has(row.id))throw Error('Duplicate asset records.');byId.set(row.id,row);}
 for(const asset of spec.library.assets){
  const r=byId.get(asset.id);if(!r||ids.has(asset.id))throw Error('Duplicate or missing asset records.');ids.add(asset.id);
  if(!/^Images\/[A-Za-z0-9_-]+\/[0-9]+-[A-Za-z0-9_-]+\.png$/.test(r.path)||paths.has(r.path))throw Error('Invalid asset image path.');
  paths.add(r.path);
  const data=entries.get(r.path);if(!data||data.length!==r.bytes||crc32(data)!==r.crc32)throw Error('Missing or changed asset image: '+asset.name);
  const d=png(data);if(d[0]!==asset.width||d[1]!==asset.height)throw Error('Asset image size does not match manifest.');
  asset.data=dataURL(data);
 }
 return validateLibrary(spec.library,catalog);
}
export async function assetPNG(asset){
 const source=asset.data||asset.src;if(!source)throw Error('Artwork data unavailable.');
 if(!source.startsWith('data:image/png;base64,')&&new URL(source,location.href).origin!==location.origin)throw Error('Attach the source PNG before exporting.');
 const response=await fetch(source);if(!response.ok)throw Error('Could not read source PNG.');
 return new Uint8Array(await response.arrayBuffer());
}

const RAW_LIMIT=2048,RAW_BYTES=70*1024*1024;
const basename=p=>p.split('/').pop().replace(/\.png$/i,'');
const archivePath=p=>typeof p==='string'&&p.length<=250&&p.split('/').every(v=>v&&v!=='.'&&v!=='..'&&!/[\\:\x00-\x1f]/.test(v))&&!p.startsWith('/');
function exactMetatileRefs(files){
 const out=new Map(),raw=files.get('Native-Metatiles/manifest.json');if(!raw||raw.length>2*1024*1024)return out;
 try{const d=JSON.parse(new TextDecoder().decode(raw));if(!Array.isArray(d.metatiles)||d.metatiles.length>1024)return out;for(const m of d.metatiles){if(/^0x[0-9a-f]{3}$/i.test(m?.id)&&/^0x[0-9a-f]{4,8}$/i.test(m.attribute)&&Array.isArray(m.refs)&&m.refs.length===8&&m.refs.every(r=>/^0x[0-9a-f]{4}$/i.test(r))){if(out.has(m.id))return new Map();out.set(m.id,{id:m.id,attribute:m.attribute,refs:[...m.refs]});}}}catch{}return out;
}
function safeNativeReference(r){
 if(!r||typeof r!=='object')return null;
 if(/^0x[0-9a-f]{3}$/i.test(r.id)&&/^0x[0-9a-f]{4,8}$/i.test(r.attribute)&&['Composite','Below-player','Above-player'].includes(r.plane)&&Array.isArray(r.refs)&&r.refs.length===8&&r.refs.every(v=>/^0x[0-9a-f]{4}$/i.test(v)))return{id:r.id,attribute:r.attribute,plane:r.plane,refs:[...r.refs]};
 if(/^\d{2}$/.test(r.palette)&&/^[0-9a-f]{3}$/i.test(r.graphicIndex)&&r.size===8)return{palette:r.palette,graphicIndex:r.graphicIndex,size:8};
 return null;
}
function retainedArtworkRefs(files){
 const raw=files.get('artwork-references.json'),out=new Map();if(!raw||raw.length>2*1024*1024)return out;
 try{const d=JSON.parse(new TextDecoder().decode(raw));if(d.format!=='pokebacon-png-references-1'||!Array.isArray(d.images)||d.images.length>4096)return out;for(const row of d.images){if(!archivePath(row?.path)||!Number.isInteger(row.crc32)||out.has(row.path))return new Map();const r=safeNativeReference(row.nativeReference);if(r)out.set(row.path,{crc32:row.crc32,nativeReference:r});}}catch{}return out;
}
export async function importRawArtwork(bytes,name='PNG artwork pack',catalog=[]){
 const files=await readSourceZip(bytes,{preservePaths:true,maxFiles:4096,maxTotal:90*1024*1024});if(files.has('asset-set.json'))throw Error('Use Import library for a typed PokéBacon asset set.');
 const records=[...files].filter(([p])=>/\.png$/i.test(p));if(!records.length||records.length>RAW_LIMIT)throw Error('Choose a PNG archive containing 1–2048 images.');
 const metatiles=exactMetatileRefs(files),retained=retainedArtworkRefs(files),library={format:'pokebacon-library-1',version:1,assets:[],...Object.fromEntries(SET_COLLECTIONS.map(k=>[k,[]]))},seen=new Set();let total=0,pixels=0;
 for(const [path,data] of records){
  if(!archivePath(path))throw Error('Unsafe artwork path.');
  const [w,h]=png(data);if(w<1||h<1||w>2048||h>2048||w*h>1048576)throw Error('PNG exceeds the native artwork limit: '+path);
  total+=data.length;if(total>RAW_BYTES)throw Error('PNG archive exceeds the 70 MB image limit.');pixels+=w*h;if(pixels>32*1024*1024)throw Error('PNG archive exceeds the 32 million pixel limit. Split the artwork into smaller packs.');
  const id='raw-png-'+crc32(new TextEncoder().encode(path)).toString(16)+'-'+crc32(data).toString(16);if(seen.has(id))throw Error('Duplicate PNG identity: '+path);seen.add(id);
  const category=path.includes('/')?path.split('/').slice(0,-1).join(' / '):'Artwork',label=basename(path).slice(0,100),provenance={kind:'raw-png-artwork',sourceArchive:String(name).slice(0,100),sourcePath:path,crc32:crc32(data)};
  const m=path.match(/^Native-Metatiles\/(Composite|Below-player|Above-player)\/(0x[0-9a-f]{3})\.png$/i),tile=path.match(/^Native-8px\/Palette-(\d{2})\/Tile-([0-9a-f]{3})\.png$/i);
  if(m&&metatiles.has(m[2]))provenance.nativeReference={...metatiles.get(m[2]),plane:m[1]};
  if(tile)provenance.nativeReference={palette:tile[1],graphicIndex:tile[2],size:8};
  const prior=retained.get(path);if(!provenance.nativeReference&&prior?.crc32===provenance.crc32)provenance.nativeReference=prior.nativeReference;
  library.assets.push({id,name:label,width:w,height:h,tileSize:w%16||h%16?8:16,category,data:dataURL(data),provenance});
  library.prefabs.push({id:'unassigned:'+id,name:label,category,assetId:id,sx:0,sy:0,sw:w,sh:h,w:w/16,h:h/16,sourceTileSize:16,artworkOnly:true,provenance});
 }
 return validateLibrary(library,catalog);
}
export async function exportRawArtwork({selection,lookup,readImage}){
 if(!Array.isArray(selection)||!selection.length||selection.length>RAW_LIMIT)throw Error('Select 1–2048 artwork templates.');
 const ids=[...new Set(selection.flatMap(({key,item})=>definitionAssets(key,item)))];if(!ids.length||ids.length>RAW_LIMIT)throw Error('Choose 1–2048 unique PNG images so this pack can be reimported.');
 const entries=[],used=new Set(),references=[];let total=0,pixels=0;
 for(const id of ids){
  const a=lookup(id);if(!a)throw Error('Missing source PNG: '+id);const bytes=await readImage(a),d=png(bytes);if(d[0]!==a.width||d[1]!==a.height)throw Error('Source image dimensions changed: '+a.name);
  if(d[0]<1||d[1]<1||d[0]>2048||d[1]>2048||d[0]*d[1]>1048576)throw Error('PNG exceeds the native artwork limit: '+a.name);pixels+=d[0]*d[1];if(pixels>32*1024*1024)throw Error('PNG export exceeds the 32 million pixel limit. Split the artwork into smaller packs.');total+=bytes.length;if(total>RAW_BYTES)throw Error('PNG export exceeds 70 MB.');
  let path=a.provenance?.sourcePath;if(!archivePath(path)||!/\.png$/i.test(path)||used.has(path))path='Images/'+safe(a.category)+'/'+String(entries.length+1).padStart(4,'0')+'-'+safe(a.name)+'.png';
  if(used.has(path))throw Error('Duplicate PNG export path.');used.add(path);entries.push([path,bytes]);const nativeReference=safeNativeReference(a.provenance?.nativeReference);if(nativeReference)references.push({path,crc32:crc32(bytes),nativeReference});
 }
 if(references.length)entries.unshift(['artwork-references.json',JSON.stringify({format:'pokebacon-png-references-1',images:references},null,2)]);const blob=makeZip(entries);if(blob.size>90*1024*1024)throw Error('PNG ZIP exceeds the permitted size.');return blob;
}
