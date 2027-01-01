import{definitionAssets,validateLibrary}from './shared-library.js';
import{makeZip,crc32}from './zip.js';
import{readSourceZip}from './source-archive.js';
export const SET_COLLECTIONS=['prefabs','terrainSets','roomStyles','wallStyles','gateStyles','buildingTemplates','interiorTemplates','romObjects'];
const safe=s=>String(s||'Asset').normalize('NFKD').replace(/[^a-z0-9_-]+/gi,'-').replace(/^-+|-+$/g,'').slice(0,85)||'Asset';
const png=b=>{if(b.length<33||[137,80,78,71,13,10,26,10].some((n,i)=>b[i]!==n)||String.fromCharCode(...b.slice(12,16))!=='IHDR')throw Error('Asset set requires lossless PNG images.');const v=new DataView(b.buffer,b.byteOffset,b.byteLength);return[v.getUint32(16),v.getUint32(20)];};
const dataURL=b=>{let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return'data:image/png;base64,'+btoa(s);};
export async function exportAssetSet({name,selection,lookup,readImage}){
 if(!Array.isArray(selection)||!selection.length||selection.length>256)throw Error('Select 1–256 asset templates.');
 const library={format:'pokebacon-library-1',version:1,assets:[],...Object.fromEntries(SET_COLLECTIONS.map(k=>[k,[]]))},images=[],seen=new Set(),entries=[];
 for(const {key,item}of selection){
  if(!SET_COLLECTIONS.includes(key)||!item||seen.has(key+':'+item.id))throw Error('Invalid asset selection.');
  seen.add(key+':'+item.id);library[key].push(structuredClone(item));
 }
 const ids=[...new Set(selection.flatMap(({key,item})=>definitionAssets(key,item)))];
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
 return makeZip(entries);
}
export async function importAssetSet(bytes,catalog=[]){
 const entries=await readSourceZip(bytes);
 if(!entries.has('asset-set.json'))throw Error('This ZIP is not a PokéBacon asset set. Image-only collections must be imported as artwork.');
 const spec=JSON.parse(new TextDecoder().decode(entries.get('asset-set.json')));
 if(spec?.format!=='pokebacon-asset-set-1'||spec.version!==1||!Array.isArray(spec.images)||!Array.isArray(spec.library?.assets)||spec.images.length!==spec.library.assets.length||spec.images.length>4096)throw Error('Invalid asset set manifest.');
 const ids=new Set(),paths=new Set();
 for(const asset of spec.library.assets){
  const rows=spec.images.filter(i=>i.id===asset.id);if(rows.length!==1||ids.has(asset.id))throw Error('Duplicate asset records.');
  const r=rows[0];ids.add(asset.id);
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
