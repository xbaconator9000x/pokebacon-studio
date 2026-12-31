import {applySourceTrainerPlacements} from './source-trainer-placement.js';
import {trainerClassOwnedBase} from './source-trainer-class.js';
// Private source assets for a reviewed packed TrainerPicID enum.
import {sha256Small} from './sha256.js';
import {crc32} from './zip.js';

const H='include/constants/trainers.h',G='src/data/graphics/trainers.h',PROC='tools/trainerproc/main.c',R='data/pokebacon/trainer-artwork.json';
const stock={ [H]:'e3e7a3846e465f3ca00c615da44c8bd5590bba5be4fb1bdc70bffe1a1db3a615',[G]:'8f70123ed9fe44c03272e83f830d2734cb39c2726c0dd2facb4dbc4eabf2a574',[PROC]:'a39ad0602d193b98c9a0eb7b8c30945644792a4c9a92873120ffb8cb9c67fb04' };
const TARGET={front:{party:'src/data/trainers_pikayellow.party',header:'src/data/trainers_pikayellow.h',id:/^TRAINER_PB_CUSTOM_(?:85[5-9]|860)$/,label:'Pic',field:'trainerPic',prefix:'FRONT',frames:1},back:{party:'src/data/battle_partners.party',header:'src/data/battle_partners.h',id:/^PARTNER_(?:STEVEN|LANCE_HNS|SILVER_[A-Z0-9_]+)$/,label:'Back Pic',field:'trainerBackPic',prefix:'BACK',frames:4}};
const CAP=8,ENC=new TextEncoder(),DEC=new TextDecoder('utf-8',{fatal:true});
const read=(f,p)=>DEC.decode(f.get(p)||new Uint8Array()),hash=b=>b instanceof Uint8Array?sha256Small(b):'none';
const bad=s=>{throw Error('Trainer artwork: '+s);},own=(x,k)=>Object.hasOwn(x,k);
const unique=(text,a)=>a&&text.indexOf(a)>=0&&text.indexOf(a)===text.lastIndexOf(a);
function substitute(text,a,b){if(!unique(text,a))bad('The reviewed source location is missing or ambiguous.');return text.replace(a,b);}
const roleKey=r=>r.role+':'+r.target;
const placementDigest=s=>s?.sourceTrainerPlacements?hash(ENC.encode(JSON.stringify(s.sourceTrainerPlacements))):null;
const stem=r=>'pb_artwork_'+r.slot,constant=r=>'TRAINER_PIC_'+TARGET[r.role].prefix+'_PB_ARTWORK_'+r.slot,rawName=r=>'PB Artwork '+r.slot;
const pngPath=r=>'graphics/trainers/'+(r.role==='front'?'front_pics':'back_pics')+'/'+stem(r)+'.png';
const palPath=r=>r.role==='front'?'graphics/trainers/palettes/'+stem(r)+'.pal':null;
const sprite=r=>'gPBArtwork'+r.slot+'Tiles',palette=r=>'gPBArtwork'+r.slot+'Palette';
function tableH(r){return '    '+constant(r)+',\n';}
function declaration(r){const path=pngPath(r).slice(0,-4),pal=palPath(r)?.slice(0,-4)||path;return r.role==='front'
  ?'const u32 '+sprite(r)+'[] = INCBIN_U32("'+path+'.4bpp.smol");\nconst u16 '+palette(r)+'[] = INCBIN_U16("'+pal+'.gbapal");\n'
  :'const u8 '+sprite(r)+'[] = INCBIN_U8("'+path+'.4bpp");\nconst u16 '+palette(r)+'[] = INCBIN_U16("'+pal+'.gbapal");\n';}
function tableG(r){return r.role==='front'
  ?'    TRAINER_SPRITE('+constant(r)+', '+sprite(r)+', '+palette(r)+'),\n'
  :'    TRAINER_BACK_SPRITE('+constant(r)+', 4, '+sprite(r)+', '+palette(r)+', sBackAnims_Hoenn),\n';}
const rowsOf=(text,regex)=>[...text.matchAll(regex)];
function field(f,role,id){
 const p=TARGET[role];if(!p?.id.test(id))return null;
 const src=read(f,p.party),hdr=read(f,p.header);if(!hdr.startsWith('//\n// DO NOT MODIFY THIS FILE! It is auto-generated from '+p.party+'\n'))return null;
 const sourceKeys=rowsOf(src,/^=== ([A-Z0-9_]+) ===\n/gm),headerKeys=rowsOf(hdr,/^#line \d+\n    \[DIFFICULTY_([A-Z_]+)\]\[([A-Z0-9_]+)\] =\n/gm);
 const sn=sourceKeys.findIndex(x=>x[1]===id),hn=headerKeys.findIndex(x=>x[2]===id);if(sn<0||hn<0||sourceKeys.filter(x=>x[1]===id).length!==1||headerKeys.filter(x=>x[2]===id).length!==1||headerKeys[hn][1]!=='NORMAL')return null;
 const sAt=sourceKeys[sn].index,hAt=headerKeys[hn].index,source=src.slice(sAt,sourceKeys[sn+1]?.index),header=hdr.slice(hAt,headerKeys[hn+1]?.index);
 const pic=rowsOf(source.split('\n\n')[0],new RegExp('^'+p.label+': ([A-Za-z0-9_ ][A-Za-z0-9_ -]{0,50})$','gm'));if(pic.length!==1)return null;
 const original=pic[0][1],native='TRAINER_PIC_'+p.prefix+'_'+original.toUpperCase().replace(/[^A-Z0-9]/g,'_');
 const actual=rowsOf(header,new RegExp('^        \\.'+p.field+' = (TRAINER_PIC_'+p.prefix+'_[A-Z0-9_]+),$','gm'));if(actual.length!==1||actual[0][1]!==native)return null;
 const fallback=role==='front'&&!/^Back Pic: /m.test(source.split('\n\n')[0]);
 if(fallback&&!unique(header,'        .trainerBackPic = '+native+',\n'))return null;
 const name=source.match(/^Name: (.+)$/m)?.[1]||id;
 return {source,header,sAt,hAt,src,hdr,original,native,name,fallback};
}
function validRecord(r,asset){
 if(!r||!own(TARGET,r.role)||!TARGET[r.role].id.test(r.target)||!Number.isInteger(r.slot)||r.slot<0||r.slot>=CAP)bad('Invalid reviewed artwork identity.');
 const fields=asset?(r.placementDigest===undefined?['role','target','slot','image']:['role','target','slot','image','placementDigest']):['role','target','slot','pngHash','palHash'];if(Object.keys(r).length!==fields.length||fields.some(k=>!own(r,k)))bad('Unrecognised artwork settings.');
 if(asset){if(r.placementDigest!==undefined&&(r.role!=='front'||!/^[a-f0-9]{64}$/.test(r.placementDigest)))bad('Invalid queued trainer binding.');validateImage(r.image,TARGET[r.role].frames);}
 else if(!/^[a-f0-9]{64}$/.test(r.pngHash)||(r.role==='front'?!/^[a-f0-9]{64}$/.test(r.palHash):r.palHash!=='none'))bad('Invalid installed artwork content hash.');
}
function checkRows(rows,asset){
 if(!Array.isArray(rows)||rows.length>CAP)bad('Artwork slots are invalid.');
 for(const r of rows)validRecord(r,asset);
 if(new Set(rows.map(roleKey)).size!==rows.length||new Set(rows.map(r=>r.slot)).size!==rows.length)bad('Artwork slots are duplicated.');
}
function installed(f){
 if(!f.has(R))return [];
 const t=JSON.parse(read(f,R));if(!t||t.version!==1||Object.keys(t).length!==2)bad('Installed artwork registry is not a Studio file.');
 checkRows(t.rows,false);
 for(const r of t.rows)if(hash(f.get(pngPath(r)))!==r.pngHash||(palPath(r)&&hash(f.get(palPath(r)))!==r.palHash)||field(f,r.role,r.target)?.native!==constant(r))bad('An installed picture changed outside this source tool.');
 return t.rows;
}
const splice=(text,at,old,next)=>text.slice(0,at)+next+text.slice(at+old.length);
function link(f,role,target,r){
 const v=field(f,role,target);if(!v)bad('This exact Normal trainer or battle partner picture is not reviewed.');
 const p=TARGET[role],oldParty=p.label+': '+v.original+'\n',newParty=p.label+': '+rawName(r)+'\n';
 let newHeader=substitute(v.header,'        .'+p.field+' = '+v.native+',\n','        .'+p.field+' = '+constant(r)+',\n');
 if(v.fallback)newHeader=substitute(newHeader,'        .trainerBackPic = '+v.native+',\n','        .trainerBackPic = '+constant(r)+',\n');
 f.set(p.party,ENC.encode(splice(v.src,v.sAt,v.source,substitute(v.source,oldParty,newParty))));
 f.set(p.header,ENC.encode(splice(v.hdr,v.hAt,v.header,newHeader)));
}
export function artworkEnumBase(f,h){
 for(const r of installed(f))h=substitute(h,tableH(r),'');
 return h;
}
function tableBase(f,rows){
 let h=read(f,H),g=read(f,G);
 for(const r of rows){h=substitute(h,tableH(r),'');g=substitute(g,declaration(r),'');g=substitute(g,tableG(r),'');}
 if(hash(ENC.encode(trainerClassOwnedBase(f,h).enum))!==stock[H]||hash(ENC.encode(g))!==stock[G]||hash(f.get(PROC))!==stock[PROC])bad('Reviewed original picture tables do not match.');
 return {h,g};
}
export function inspectTrainerArtwork(f,engine){
 try{
  if(!(f instanceof Map)||engine!=='pokeemerald')return null;
  const rows=installed(f);tableBase(f,rows);
  const candidates=Object.entries(TARGET).flatMap(([role,p])=>rowsOf(read(f,p.party),/^=== ([A-Z0-9_]+) ===\n/gm)
   .filter(m=>p.id.test(m[1])).flatMap(m=>{const v=field(f,role,m[1]);return v?[{role,target:m[1],name:v.name,current:v.original}]:[];}));
  return {rows,candidates,profile:hash(f.get(R))};
 }catch{return null;}
}
export function validateTrainerArtwork(s){
 const q=s?.sourceTrainerArtwork;if(q===undefined)return;
 if(!q||Object.keys(q).length!==3||q.version!==1||typeof q.before!=='string'||!/^(?:none|[a-f0-9]{64})$/.test(q.before))bad('Invalid queued trainer art.');
 checkRows(q.rows,true);
}
export function projectedTrainerArtwork(f,engine,s){
 if(!s?.sourceTrainerPlacements)return f;
 return applySourceTrainerPlacements(f,f,engine,s);
}
export function queueTrainerArtwork(f,engine,prior,role,target,image,s){
 const attached=inspectTrainerArtwork(f,engine),existing=attached?.candidates.some(c=>c.role===role&&c.target===target);
 const projected=existing?f:projectedTrainerArtwork(f,engine,s),v=inspectTrainerArtwork(projected,engine);
 if(!v?.candidates.some(c=>c.role===role&&c.target===target))bad('Attach supported source with a reviewed battle trainer or partner.');
 const binding=existing?{}:{placementDigest:placementDigest(s)};
 validateTrainerArtwork({sourceTrainerArtwork:prior});if(prior&&prior.before!==v.profile)bad('The queued artwork belongs to a different source registry.');
 const key=roleKey({role,target}),queued=prior?.rows||[],current=[...v.rows,...queued].find(r=>roleKey(r)===key),used=new Set([...v.rows,...queued].map(r=>r.slot));
 const slot=current?.slot??Array.from({length:CAP},(_,i)=>i).find(i=>!used.has(i));
 if(slot===undefined)bad('All eight native project artwork slots are in use.');
 const q={version:1,before:v.profile,rows:[...queued.filter(r=>roleKey(r)!==key),{role,target,slot,image:structuredClone(image),...binding}].sort((a,b)=>a.slot-b.slot)};
 validateTrainerArtwork({sourceTrainerArtwork:q});return q;
}
export function applyTrainerArtwork(original,files,engine,s){
 validateTrainerArtwork(s);const q=s?.sourceTrainerArtwork;if(!q?.rows.length)return files;
 const v=inspectTrainerArtwork(original,engine),check=inspectTrainerArtwork(files,engine);
 if(!v||!check||q.before!==v.profile||q.before!==check.profile)bad('The attached picture table or registry changed; reattach reviewed source.');
 const out=new Map(files),records=new Map(v.rows.map(r=>[r.slot,r]));
 for(const r of q.rows){
  if(r.placementDigest!==undefined){if(r.placementDigest!==placementDigest(s)||v.candidates.some(c=>roleKey(c)===roleKey(r))||!check.candidates.some(c=>roleKey(c)===roleKey(r)))bad('The queued trainer placement changed. Re-select the artwork for its new binding.');}
  else if(!v.candidates.some(c=>roleKey(c)===roleKey(r)))bad('The selected trainer is not in the attached source.');
  const old=records.get(r.slot);
  if(old&&roleKey(old)!==roleKey(r)||!old&&(out.has(pngPath(r))||palPath(r)&&out.has(palPath(r))))bad('That picture slot already belongs to a different source asset.');
  const png=trainerArtworkPNG(r.image),pal=palPath(r)?palFile(r.image.rgb):null;
  out.set(pngPath(r),png);if(pal)out.set(palPath(r),pal);
  if(!old)link(out,r.role,r.target,r);
  records.set(r.slot,{role:r.role,target:r.target,slot:r.slot,pngHash:hash(png),palHash:hash(pal)});
 }
 const rows=[...records.values()].sort((a,b)=>a.slot-b.slot);checkRows(rows,false);
 if(new Set(rows.map(roleKey)).size!==rows.length)bad('A trainer cannot occupy two artwork slots.');
 const tables=tableBase(files,v.rows);
 let h=substitute(tables.h,'    TRAINER_PIC_COUNT,\n',rows.map(tableH).join('')+'    TRAINER_PIC_COUNT,\n');
 const g=rows.reduce((text,r)=>substitute(text,r.role==='front'?'const struct TrainerSprite gTrainerSprites[] =\n{\n':'const struct TrainerBacksprite gTrainerBacksprites[] =\n{\n',(r.role==='front'?'const struct TrainerSprite gTrainerSprites[] =\n{\n':'const struct TrainerBacksprite gTrainerBacksprites[] =\n{\n')+tableG(r)),tables.g);
 const painted=substitute(g,'const struct TrainerSprite gTrainerSprites[] =\n',rows.map(declaration).join('')+'const struct TrainerSprite gTrainerSprites[] =\n');
 out.set(H,ENC.encode(h));out.set(G,ENC.encode(painted));out.set(R,ENC.encode(JSON.stringify({version:1,rows})+'\n'));
 if(!inspectTrainerArtwork(out,engine))bad('Exported picture and trainer row failed a native-source round trip.');
 return out;
}

const byte=n=>Number.isInteger(n)&&n>=0&&n<=255;
const gba=(r,g,b)=>(r>>>3)|((g>>>3)<<5)|((b>>>3)<<10);
function validateImage(i,frames){
 if(!i||Object.keys(i).length!==3||i.frames!==frames||!Array.isArray(i.rgb)||i.rgb.length<2||i.rgb.length>16||i.rgb.some(c=>!Array.isArray(c)||c.length!==3||!c.every(byte))||!Array.isArray(i.indices)||i.indices.length!==frames*4096||i.indices.some(n=>!byte(n)||n>=i.rgb.length)||!i.indices.some(n=>n!==0)||!i.indices.includes(0))bad('Use 64 × 64 frames with transparent background and up to 15 opaque colours.');
 const opaque=i.rgb.slice(1).map(x=>gba(...x));if(new Set(opaque).size!==opaque.length)bad('Two opaque colours become identical on GBA; merge them in the palette editor first.');
}
export function packTrainerArtworkRGBA(width,height,bytes,role){
 const n=TARGET[role]?.frames;if(!n||!(bytes instanceof Uint8Array||bytes instanceof Uint8ClampedArray)||bytes.length!==width*height*4||!(width===64&&height===64*n||width===64*n&&height===64))bad('Use one 64 × 64 front PNG or four 64 × 64 back frames in a row or column.');
 const rgb=[[255,0,255]],indices=[],seen=new Map();
 for(let frame=0;frame<n;frame++)for(let y=0;y<64;y++)for(let x=0;x<64;x++){
  const p=((y+(width===64?frame*64:0))*width+x+(width===64?0:frame*64))*4,a=bytes[p+3];
  if(a===0){indices.push(0);continue;}if(a!==255)bad('Use fully opaque pixels or full transparency, not semi-transparent edges.');
  const key=bytes[p]+','+bytes[p+1]+','+bytes[p+2];if(!seen.has(key)){if(rgb.length===16)bad('Choose at most 15 opaque colours, plus transparency.');seen.set(key,rgb.length);rgb.push([bytes[p],bytes[p+1],bytes[p+2]]);}indices.push(seen.get(key));
 }
 const result={frames:n,rgb,indices};validateImage(result,n);return result;
}
const palFile=rgb=>ENC.encode('JASC-PAL\r\n0100\r\n16\r\n'+[...rgb,...Array.from({length:16-rgb.length},()=>[0,0,0])].map(c=>c.join(' ')).join('\r\n')+'\r\n');
const u32=(v,n)=>new DataView(v.buffer).setUint32(0,n);
function chunk(name,data){
 const o=new Uint8Array(data.length+12);u32(o,data.length);o.set(ENC.encode(name),4);o.set(data,8);new DataView(o.buffer).setUint32(o.length-4,crc32(o.subarray(4,o.length-4)));return o;
}
export function trainerArtworkPNG(i){
 validateImage(i,i?.frames);if(i.frames!==1&&i.frames!==4)bad('Unsupported frame count.');
 const rows=new Uint8Array(65*64*i.frames);for(let y=0;y<64*i.frames;y++)rows.set(i.indices.slice(y*64,y*64+64),y*65+1);
 const compressed=new Uint8Array(rows.length+11),d=new DataView(compressed.buffer);compressed.set([0x78,1,1]);d.setUint16(3,rows.length,true);d.setUint16(5,65535-rows.length,true);compressed.set(rows,7);
 let a=1,b=0;for(const v of rows){a=(a+v)%65521;b=(b+a)%65521;}d.setUint32(compressed.length-4,((b<<16)|a)>>>0);
 const head=new Uint8Array(13),h=new DataView(head.buffer);h.setUint32(0,64);h.setUint32(4,64*i.frames);head.set([8,3,0,0,0],8);
 const chunks=[Uint8Array.of(137,80,78,71,13,10,26,10),chunk('IHDR',head),chunk('PLTE',Uint8Array.from([...i.rgb.flat(),...Array(3*(16-i.rgb.length)).fill(0)])),chunk('tRNS',Uint8Array.of(0)),chunk('IDAT',compressed),chunk('IEND',new Uint8Array())],out=new Uint8Array(chunks.reduce((sum,c)=>sum+c.length,0));let p=0;for(const c of chunks){out.set(c,p);p+=c.length;}return out;
}
