import {sourceText} from './source-archive.js';
import {readIndexedPNG} from './ui-game-assets.js';
import {decodeSpritePalette,encodeSpritePalette,readNativeSprite} from './native-sprites.js';
const indexes=new WeakMap(),icons=new WeakMap(),nativeIcons=new WeakMap();
export function readableEncounterName(name){const s=String(name||'Unknown').replaceAll('_',' ');return /[A-Z]/.test(s)&&!/[a-z]/.test(s)?s.toLowerCase().replace(/(^|[ \-])\p{L}/gu,x=>x.toUpperCase()):s;}
export function sourceEncounterRoute(id){return readableEncounterName(String(id).replace(/^MAP_/,'').replace(/([A-Za-z])([0-9])/g,'$1 $2'));}
// The stock Emerald section reader can expose generic Map 24.xx names for
// interiors. Only this reviewed exact ROM hash owns the following keys.
// Labels never change the map key or create a native encounter record.
export const STOCK_EMERALD_CAVE_NAMES_SHA='a9dec84dfe7f62ab2220bafaef7479da0929d066ece16a6885f6226db19085af';
const stockCaves=Object.freeze({
 '24.37':['Cave of Origin','Entrance'],'24.38':['Cave of Origin','1F'],
 '24.39':['Cave of Origin','Unused Ruby/Sapphire room 1'],'24.40':['Cave of Origin','Unused Ruby/Sapphire room 2'],'24.41':['Cave of Origin','Unused Ruby/Sapphire room 3'],'24.42':['Cave of Origin','B1F'],
 '24.77':['Sky Pillar','Entrance'],'24.78':['Sky Pillar','Outside'],'24.79':['Sky Pillar','1F'],'24.80':['Sky Pillar','2F'],'24.81':['Sky Pillar','3F'],'24.82':['Sky Pillar','4F'],'24.84':['Sky Pillar','5F'],'24.85':['Sky Pillar','Top'],
 '24.106':['Altering Cave','Cave']
});
export function nativeEncounterMapInfo(hash,map){
 const known=hash===STOCK_EMERALD_CAVE_NAMES_SHA?stockCaves[map.key]:null;
 return {key:map.key,name:known?known[0]+(known[1]==='Cave'?'':' · '+known[1]):readableEncounterName(map.label),area:known?.[0]||null,subarea:known?.[1]||null,reviewed:!!known};
}
const searchKey=s=>String(s||'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]/g,'');
export function encounterMapMatches(row,query){
 const q=String(query||'').trim();if(!q)return true;
 const key=searchKey(q);if(!key)return false;
 return [row.name,row.area,row.subarea,row.key,"Map "+row.key].some(v=>searchKey(v).includes(key));
}
function index(files){if(indexes.has(files))return indexes.get(files);const r=new Map();for(const [path,bytes] of files){if(!/^src\/data\/pokemon\/species_info\/gen_\d+_families\.h$/.test(path))continue;const pieces=sourceText(bytes).split(/\[SPECIES_([A-Z0-9_]+)\]\s*=\s*\{/g);for(let i=1;i<pieces.length;i+=2){const id='SPECIES_'+pieces[i],body=pieces[i+1].split(/^    \},/m)[0],name=/\.speciesName\s*=\s*_\("([^"\n]+)"\)/.exec(body)?.[1],dex=/\.natDexNum\s*=\s*NATIONAL_DEX_([A-Z0-9_]+)/.exec(body)?.[1],symbol=/\.iconSprite\s*=\s*(gMonIcon_[A-Za-z0-9_]+)/.exec(body)?.[1],palette=/\.iconPalIndex\s*=\s*([^,\n]+)\s*,/.exec(body)?.[1]?.trim();if(!name)continue;const v={name,dex,symbol,palette:palette??null};if(r.has(id)&&JSON.stringify(r.get(id))!==JSON.stringify(v))r.set(id,null);else r.set(id,v);}}indexes.set(files,r);return r;}
export function sourceEncounterSpecies(files,rows){const ix=index(files),out=rows.map(row=>{const v=ix.get(row.id),base=readableEncounterName(v?.name||row.name),raw=row.id.slice(8),suffix=v?.dex&&raw.startsWith(v.dex+'_')?readableEncounterName(raw.slice(v.dex.length+1)):'';return{...row,display:base+(suffix?' · '+suffix:'')};});const counts=new Map();for(const x of out)counts.set(x.display,(counts.get(x.display)||0)+1);return out.map(x=>counts.get(x.display)>1?{...x,display:x.display+' · '+readableEncounterName(x.id.slice(8))}:x);}

// Native source projects use either the newer INCGFX source declaration or the
// older H&S INCBIN declaration. Resolve only explicitly declared files; the
// generated .4bpp/.gbapal names point to their actual source PNG/JASC inputs.
const safePokemonAsset=(p,ext)=>typeof p==='string'&&p.startsWith('graphics/pokemon/')&&p.endsWith(ext)&&p.split('/').every(part=>/^[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)?$/.test(part));
const iconStyle=config=>/^#define P_GBA_STYLE_SPECIES_ICONS\s+(TRUE|FALSE)\b/m.exec(config)?.[1];
function iconPaletteIndex(expr,config){
 if(/^\d+$/.test(expr))return Number(expr);
 const pair=/^P_GBA_STYLE_SPECIES_ICONS\s*\?\s*(\d+)\s*:\s*(\d+)$/.exec(expr),style=iconStyle(config);
 return pair&&style?Number(pair[style==='TRUE'?1:2]):null;
}
function iconSourcePath(data,config,symbol){
 const style=iconStyle(config);
 const fresh=new RegExp('const u8 '+symbol+'\\[\\]\\s*=\\s*INCGFX_U8\\(\\s*"([^"]+)"\\s*,\\s*"\\.4bpp"\\s*\\)','g');
 const native=new RegExp('const u8 '+symbol+'\\[\\]\\s*=\\s*INCBIN_U8\\(\\s*"([^"]+\\.4bpp)"\\s*\\)\\s*;','g');
 const newer=[...new Set([...data.matchAll(fresh)].map(m=>m[1]))],older=[...data.matchAll(native)];
 if(newer.length&&older.length)return null;
 if(newer.length){
  const p=newer.length===1?newer[0]:newer.length===2&&style?newer.find(p=>style==='TRUE'?p.endsWith('_gba.png'):!p.endsWith('_gba.png')):null;
  return safePokemonAsset(p,'.png')?p:null;
 }
 if(!older.length||older.some(m=>!safePokemonAsset(m[1],'.4bpp')))return null;
 const distinct=[...new Set(older.map(m=>m[1]))];
 if(distinct.length===1)return distinct[0].replace(/\.4bpp$/,'.png');
 // The only supported old-style two-bank switch is an explicit config branch
 // around the two declarations, not a filename heuristic or guessed variant.
 if(distinct.length!==2||older.length!==2||!style)return null;
 const [a,b]=older,pre=data.slice(0,a.index),between=data.slice(a.index+a[0].length,b.index),post=data.slice(b.index+b[0].length);
 const condition=/(?:^|\n)\s*#if\s+(!P_GBA_STYLE_SPECIES_ICONS|P_GBA_STYLE_SPECIES_ICONS(?:\s*==\s*(?:TRUE|FALSE))?)\s*\r?\n[ \t]*$/.exec(pre)?.[1];
 if(!condition||!/^\s*#else(?:[ \t]*\/\/[^\n]*)?\s*$/.test(between)||!/^\s*#endif\b/.test(post))return null;
 const firstWhenTrue=condition==='P_GBA_STYLE_SPECIES_ICONS'||condition.replace(/\s/g,'')==='P_GBA_STYLE_SPECIES_ICONS==TRUE';
 return ((style==='TRUE')===firstWhenTrue?a[1]:b[1]).replace(/\.4bpp$/,'.png');
}
function iconSourcePalette(files,index){
 const declarations=sourceText(files.get('src/graphics.c')),palBlock=/gMonIconPalettes\[\]\[16\]\s*=\s*\{([^}]+)\}/s.exec(declarations)?.[1];
 if(!palBlock)return null;
 const entries=palBlock.split(',').map(s=>s.trim()).filter(Boolean);
 // A newer INCGFX entry has both a source path and an output format token,
 // so parse the complete declaration rather than the comma-separated tokens.
 const ppaths=[...palBlock.matchAll(/"([^"]+\.pal)"/g)].map(m=>m[1]);
 let paths=ppaths;
 if(paths.length&&/\bINCBIN_U16\s*\(/.test(palBlock))return null;
 if(!paths.length){
  paths=entries.map(s=>/^INCBIN_U16\(\s*"([^"]+\.gbapal)"\s*\)$/.exec(s)?.[1]);
  if(paths.some(p=>!safePokemonAsset(p,'.gbapal')))return null;
  paths=paths.map(p=>p.replace(/\.gbapal$/,'.pal'));
 }
 if(paths.length!==6||new Set(paths).size!==6||paths.some(p=>!safePokemonAsset(p,'.pal'))||!files.has(paths[index]))return null;
 const lines=sourceText(files.get(paths[index])).trim().split(/\r?\n/);
 if(lines.length!==19||lines[0]!=='JASC-PAL'||lines[1]!=='0100'||lines[2]!=='16')return null;
 const rgb=lines.slice(3).map(l=>l.trim().split(/\s+/));
 if(rgb.some(row=>row.length!==3||row.some(n=>!/^\d{1,3}$/.test(n)||Number(n)>255)))return null;
 const palette=rgb.map(row=>'#'+row.map(n=>Number(n).toString(16).padStart(2,'0')).join(''));
 return decodeSpritePalette(encodeSpritePalette(palette));
}
export async function sourceEncounterAvatar(files,id){
 let memo=icons.get(files);if(!memo)icons.set(files,memo=new Map());if(memo.has(id))return memo.get(id);
 const promise=(async()=>{try{
  const v=index(files).get(id);if(!v?.symbol)return null;
  const data=sourceText(files.get('src/data/graphics/pokemon.h')),config=sourceText(files.get('include/config/pokemon.h')),path=iconSourcePath(data,config,v.symbol),paletteId=iconPaletteIndex(v.palette,config);
  if(!Number.isInteger(paletteId)||paletteId<0||paletteId>5)return null;
  if(!path||!files.has(path))return null;
  const palette=iconSourcePalette(files,paletteId);if(!palette)return null;
  const im=await readIndexedPNG(files.get(path));
  if(im.width!==32||![32,64].includes(im.height)||im.pixels.some(n=>n>=16))return null;
  return{width:32,height:32,pixels:im.pixels.slice(0,1024),palette};
 }catch{return null;}})();memo.set(id,promise);return promise;
}
export function nativeEncounterAvatar(context,id){let memo=nativeIcons.get(context);if(!memo)nativeIcons.set(context,memo=new Map());if(memo.has(id))return memo.get(id);try{const icon=readNativeSprite(context.reader.bytes,context.sprites,{kind:'icon',id});if(icon.width!==32||icon.height!==32)return null;const result={width:32,height:32,pixels:icon.frames[0],palette:icon.palettes[0]};memo.set(id,result);return result;}catch{memo.set(id,null);return null;}}
export function paintEncounterAvatar(canvas,icon,name){if(!canvas)return;const ctx=canvas.getContext('2d');canvas.width=canvas.height=32;ctx.clearRect(0,0,32,32);canvas.title=name+(icon?' — game party icon':' — artwork unavailable');canvas.setAttribute('aria-label',canvas.title);canvas.dataset.art=icon?'native':'missing';if(!icon){ctx.font='bold 21px sans-serif';ctx.textAlign='center';ctx.fillStyle='#9299a9';ctx.fillText('?',16,24);return;}for(let y=0;y<32;y++)for(let x=0;x<32;x++){const n=icon.pixels[y*32+x];if(n&&icon.palette[n]){ctx.fillStyle=icon.palette[n];ctx.fillRect(x,y,1,1);}}}
