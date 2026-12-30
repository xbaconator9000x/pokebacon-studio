// Reviewed map-identity popup labels, deliberately separate from region-section,
// capture provenance, save, navigation and Fly identities.
import{sha256Small}from'./sha256.js';
const enc=s=>new TextEncoder().encode(s),dec=b=>new TextDecoder('utf-8',{fatal:true}).decode(b);
const PATH='src/map_name_popup.c';
const REVIEWED_PROFILE=Object.freeze({
 id:'pikayellow-alias-popup-c18',shape:'dd2f5ad9576b277cb9f88147b7ac195225d29a99e473000eeb4d1908f59236e5',groups:54,maps:238,limit:80,
 files:Object.freeze({
  'src/overworld.c':'d17e2ea7e2c18a0a54f1bbeb4a36e41d56e94b96cb9a71dda6839eec1bf641db',
  'include/map_name_popup.h':'3ad361e7017eb42aeee490019796dfb2f0ebf8b62a94342a5cf932909acd9c6e',
  'include/constants/region_map_sections.h':'56a5331e2408dbe0203c1bead1fa5424b5d70e0fe895e41dd14cb99a114f32a3',
  'src/data/region_map/region_map_sections.json':'686dd40c71eff91df2be4c543f12bcc6a27fe81d5df8e4a1680d81fa3c40b20c',
  'src/data/region_map/region_map_sections.constants.json.txt':'fa0ba55cfe61f51255db02673449ce550d289643c65edb76a495356a771bdc3e',
  'src/fonts.c':'d5fd835b3665fc2f49b027bdda866e6a2a79a794dd21bf411432f8c06aac0aa9',
  'src/text.c':'003164e11e5a244990dfaf865541390f5be06cc8fa3eee300d3a13fb41dfbe62',
  'charmap.txt':'7441c52cad738c3d1ed27a38ca80e766e709da3f9e3a06b8d4397dcfae432f9a',
  'include/config/overworld.h':'e863dee6213da5d761bb6fb7b613ddfe277df38e8840929e1e9e11e2b689e661'
 })
});
const labelPattern=/^([ \t]*static const u8 (sPikaYellowPopup\d+)\[\] = _\(")([^"\\\r\n]+)("\);[ \t]*)$/gm;
const hash=b=>b instanceof Uint8Array&&b.length<=2*1024*1024?sha256Small(b):null;
const fail=s=>{throw Error('Location popup: '+s);};
const safeName=s=>typeof s==='string'&&s===s.trim()&&s.length>=1&&s.length<=20&&/^[A-Za-z0-9À-ÖØ-öø-ÿ .,'!?-]+$/.test(s);
const symbol=s=>typeof s==='string'&&/^sPikaYellowPopup\d{1,3}$/.test(s);
const digest=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const identity=s=>s.normalize('NFC').toUpperCase();
function read(f,p){const b=f.get(p);if(!(b instanceof Uint8Array)||!b.length||b.length>2*1024*1024)return null;try{return dec(b);}catch{return null;}}
function json(f,p){try{return JSON.parse(read(f,p));}catch{return null;}}
const same=(a,b)=>a instanceof Uint8Array&&b instanceof Uint8Array&&a.length===b.length&&a.every((x,i)=>x===b[i]);
function parse(f,profile){
 const s=read(f,PATH);if(s===null)return null;const records=[...s.matchAll(labelPattern)].map(m=>({symbol:m[2],name:m[3],at:m.index+m[1].length,end:m.index+m[1].length+m[3].length,maps:[]}));
 const normalized=s.replace(labelPattern,'$1__STUDIO_POPUP_LABEL__$4');
 if(records.length!==profile.groups||new Set(records.map(r=>r.symbol)).size!==records.length||hash(enc(normalized))!==profile.shape||records.some(r=>!safeName(r.name)))return null;
 const call=s.match(/const u8 \*PikaYellowAliasedMapPopupName\(u16 mapId\)\s*\{\s*switch \(mapId\)\s*\{([\s\S]+?)\n    default:\s*\n        return NULL;\s*\n    \}\s*\n\}/);
 if(!call)return null;
 const ids=new Set(),bySymbol=new Map(records.map(r=>[r.symbol,r])),lines=call[1].split('\n');let pending=[];
 for(const line of lines){if(!line.trim())continue;const c=line.match(/^    case (MAP_[A-Z0-9_]+):[ \t]*$/),r=line.match(/^        return (sPikaYellowPopup\d+);[ \t]*$/);
  if(c&&!ids.has(c[1])){ids.add(c[1]);pending.push(c[1]);}
  else if(r&&pending.length&&bySymbol.has(r[1])&&!bySymbol.get(r[1]).maps.length){bySymbol.get(r[1]).maps=pending;pending=[];}
  else return null;
 }
 if(pending.length||ids.size!==profile.maps||records.some(r=>!r.maps.length))return null;return{records,digest:hash(f.get(PATH))};
}
function widths(f){
 const font=read(f,'src/fonts.c'),charmap=read(f,'charmap.txt'),text=read(f,'src/text.c'),config=read(f,'include/config/overworld.h');
 if(!font||!charmap||!text||!config||!/#define[ \t]+OW_POPUP_GENERATION[ \t]+GEN_3\b/.test(config)||!/\[FONT_NARROW\]\s*=\s*\{[^}]*\.letterSpacing\s*=\s*0\b/.test(text))return null;
 const w=font.match(/gFontNarrowLatinGlyphWidths\[\]\s*=\s*\{([^}]+)\}/)?.[1].match(/\d+/g)?.map(Number);
 if(!w||w.length<256||w.some(n=>n>16))return null;
 const glyphs=new Map();for(const line of charmap.split(/\r?\n/)){const m=line.match(/^'((?:\\.|[^'])+)'\s*=\s*([\dA-Fa-f]{2})(?:\s*$|\s+@)/);if(m){const c=m[1]==="\\'"?"'":m[1],n=w[parseInt(m[2],16)];if([...c].length===1&&Number.isInteger(n)&&n>0)glyphs.set(c,n);}}
 if([...(' AaZz09.')].some(c=>!glyphs.has(c)))return null;return glyphs;
}
export function popupNameWidth(name,glyphs){if(!safeName(name)||!(glyphs instanceof Map))return null;let width=0;for(const c of name){const n=glyphs.get(c);if(!Number.isInteger(n))return null;width+=n;}return width;}
function mapRecords(f){
 const groups=json(f,'data/maps/map_groups.json'),header=read(f,'include/constants/region_map_sections.h'),out=new Map();
 if(!Array.isArray(groups?.group_order)||groups.group_order.length>256||new Set(groups.group_order).size!==groups.group_order.length||!header)return out;
 // The exact reviewed generated header and its generating inputs are both checked.
 const part=header.match(/#if IS_HNS\s*\n\s*enum\s*\{([\s\S]+?)\n\};/)?.[1];
 if(!part)return out;
 const alias=new Set([...part.matchAll(/^[ \t]*(MAPSEC_[A-Z0-9_]+)[ \t]*=[ \t]*0,[ \t]*$/gm)].map(m=>m[1]));
 for(const [bank,g]of groups.group_order.entries()){const names=groups[g];if(!Array.isArray(names)||names.length>256)continue;for(const [index,name]of names.entries()){
  if(typeof name!=='string'||!/^[A-Za-z0-9_]+$/.test(name))continue;const m=json(f,'data/maps/'+name+'/map.json');
  if(!m||typeof m.id!=='string'||!/^MAP_[A-Z0-9_]+$/.test(m.id))continue;
  const candidate=alias.has(m.region_map_section)&&typeof m.show_map_name==='boolean'?{id:m.id,name,bank,index,section:m.region_map_section,showPopup:m.show_map_name}:null;
  out.set(m.id,out.has(m.id)?null:candidate);
 }}
 return out;
}
function ownership(owners){return hash(enc(JSON.stringify(owners.map(o=>[o.id,o.name,o.bank,o.index,o.section,o.showPopup]))));}
export function popupNameTools(profile){
 function supported(f,engine){return engine==='pokeemerald'&&f instanceof Map&&Object.entries(profile.files).every(([p,h])=>hash(f.get(p))===h)&&!!parse(f,profile);}
 function inspect(f,engine){
  if(!supported(f,engine))return null;const parsed=parse(f,profile),glyphs=widths(f),mapIds=mapRecords(f);if(!glyphs)return null;
  const rows=[];for(const r of parsed.records){const owners=r.maps.map(m=>mapIds.get(m));if(owners.some(o=>!o))return null;const width=popupNameWidth(r.name,glyphs);if(width===null)return null;rows.push({symbol:r.symbol,name:r.name,width,digest:parsed.digest,owners,ownerDigest:ownership(owners)});}
  return {profile:profile.id,limit:profile.limit,groups:rows,maps:rows.reduce((total,g)=>total+g.owners.length,0),popupEnabled:rows.reduce((total,g)=>total+g.owners.filter(o=>o.showPopup).length,0),glyphs};
 }
 function validate(s){const q=s?.sourcePopupNameEdits;if(q===undefined)return;
  if(!q||q.version!==1||q.profile!==profile.id||Object.keys(q).length!==3||!Array.isArray(q.edits)||!q.edits.length||q.edits.length>profile.groups)fail('Invalid reviewed name edits.');
  const seen=new Set();for(const e of q.edits){if(!e||Object.keys(e).length!==5||!symbol(e.symbol)||!digest(e.digest)||!digest(e.ownerDigest)||!safeName(e.before)||!safeName(e.after)||e.before===e.after||seen.has(e.symbol))fail('Invalid or duplicate popup name edit.');seen.add(e.symbol);}
 }
 function finalNames(p,edits){const changes=new Map(edits.map(e=>[e.symbol,e.after])),names=new Set();for(const r of p.groups){const name=changes.get(r.symbol)||r.name,w=popupNameWidth(name,p.glyphs);if(w===null||w>p.limit)fail('Use supported plain text within '+p.limit+' native pixels and 20 characters: '+name);const id=identity(name);if(names.has(id))fail('Different map groups need distinct popup names to preserve the repeat-popup identity.');names.add(id);}}
 function queue(s,f,engine,key,newName){
  validate(s);const p=inspect(f,engine),r=p?.groups.find(g=>g.symbol===key);if(!r)fail('The exact popup source, registered map identities and native font are not available.');
  if(!safeName(newName))fail('Use 1–20 plain characters, without control codes or leading/trailing spaces.');
  const edits=(s?.sourcePopupNameEdits?.edits||[]).filter(e=>e.symbol!==key);
  if(r.name!==newName)edits.push({symbol:r.symbol,digest:r.digest,ownerDigest:r.ownerDigest,before:r.name,after:newName});
  if(!edits.length)return null;finalNames(p,edits);const q={version:1,profile:profile.id,edits};validate({sourcePopupNameEdits:q});return q;
 }
 function apply(original,files,engine,s){
  validate(s);const q=s?.sourcePopupNameEdits;if(!q)return files;
  const before=inspect(original,engine),current=inspect(files,engine);
  if(!before||!current||!same(original.get(PATH),files.get(PATH)))fail('The reviewed popup runtime, map identity, font or source changed. Export conflicting edits separately.');
  finalNames(current,q.edits);const parsed=parse(files,profile),replacements=[];
  for(const e of q.edits){const a=before.groups.find(g=>g.symbol===e.symbol),b=current.groups.find(g=>g.symbol===e.symbol),row=parsed.records.find(r=>r.symbol===e.symbol);
   if(!a||!b||!row||a.digest!==e.digest||a.name!==e.before||b.name!==e.before||a.ownerDigest!==e.ownerDigest||b.ownerDigest!==e.ownerDigest)fail('The original label or map group changed: '+e.symbol);
   replacements.push({...row,replacement:e.after});
  }
  let text=read(files,PATH);for(const r of replacements.sort((a,b)=>b.at-a.at))text=text.slice(0,r.at)+r.replacement+text.slice(r.end);
  const out=new Map(files);out.set(PATH,enc(text));const check=inspect(out,engine);if(!check||q.edits.some(e=>check.groups.find(g=>g.symbol===e.symbol)?.name!==e.after))fail('Edited label structure did not match. Nothing was written.');return out;
 }
 return{supported,inspect,validate,queue,apply};
}
const reviewed=popupNameTools(REVIEWED_PROFILE);
export const sourcePopupNamesSupported=reviewed.supported,inspectSourcePopupNames=reviewed.inspect,validateSourcePopupNameEdits=reviewed.validate,queueSourcePopupNameEdit=reviewed.queue,applySourcePopupNameEdits=reviewed.apply;
