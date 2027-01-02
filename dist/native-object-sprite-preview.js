// Resolve actual native object sprite pixels through source graphics identity.
// Only exact, unambiguous metadata chains are accepted; no guessed art paths.
import {readIndexedPNG} from './ui-game-assets.js';
const symbol=s=>typeof s==='string'&&/^[A-Za-z_]\w*$/.test(s);
const text=(files,p)=>new TextDecoder().decode(files.get(p)||new Uint8Array());
const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const one=(s,re)=>{const a=[...s.matchAll(re)];return a.length===1?a[0]:null;};
const metadataCache=new WeakMap();
export function resolveNativeObjectSprite(files,gfx){
 if(!symbol(gfx)||!gfx.startsWith('OBJ_EVENT_GFX_'))return null;
 let tables=metadataCache.get(files);if(tables===undefined){tables=[...files].filter(([p])=>/^src\/data\/object_events\/.+\.(?:c|h)$/.test(p)).map(([p,b])=>new TextDecoder().decode(b)).join('\n').replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');metadataCache.set(files,tables);}
 const map=one(tables,new RegExp('\\[\\s*'+esc(gfx)+'\\s*\\]\\s*=\\s*&\\s*([A-Za-z_]\\w*)\\s*,','g'));if(!map)return null;
 const info=one(tables,new RegExp('\\b'+esc(map[1])+'\\s*=\\s*\\{([^{}]*)\\}\\s*;','g'));if(!info)return null;
 const w=one(info[1],/\.width\s*=\s*(\d+)\s*,/g),h=one(info[1],/\.height\s*=\s*(\d+)\s*,/g),images=one(info[1],/\.images\s*=\s*([A-Za-z_]\w*)\s*,/g);
 if(!w||!h||!images||![8,16,32,64].includes(+w[1])||![8,16,32,64].includes(+h[1]))return null;
 const frame=one(tables,new RegExp('\\b'+esc(images[1])+'\\s*\\[\\s*\\]\\s*=\\s*\\{\\s*overworld_frame\\s*\\(\\s*([A-Za-z_]\\w*)\\s*,\\s*(\\d+)\\s*,\\s*(\\d+)\\s*,\\s*0\\s*\\)','g'));
 if(!frame||+frame[2]*8!==+w[1]||+frame[3]*8!==+h[1])return null;
 const art=one(tables,new RegExp('\\b'+esc(frame[1])+'\\s*\\[\\s*\\]\\s*=\\s*(?:INCBIN_U32|INCGFX_U32)\\s*\\(\\s*"(graphics/object_events/pics/[A-Za-z0-9_/-]+\\.(?:png|4bpp))"','g'));if(!art)return null;
 const path=art[1].replace(/\.4bpp$/,'.png');if(!files.has(path))return null;return {gfx,source:path,width:+w[1],height:+h[1],frame:0};
}
export function nativeObjectFrameRGBA(sheet,width,height){
 if(!sheet||sheet.height!==height||sheet.width%width!==0||sheet.width<width||sheet.palette.length>16)return null;
 const out=new Uint8ClampedArray(width*height*4);for(let y=0;y<height;y++)for(let x=0;x<width;x++){const id=sheet.pixels[y*sheet.width+x];if(!id)continue;const rgb=sheet.palette[id];if(!/^#[a-f0-9]{6}$/i.test(rgb||''))return null;const i=(y*width+x)*4;out[i]=parseInt(rgb.slice(1,3),16);out[i+1]=parseInt(rgb.slice(3,5),16);out[i+2]=parseInt(rgb.slice(5,7),16);out[i+3]=255;}return out;
}
export async function loadNativeObjectSprite(files,gfx){const found=resolveNativeObjectSprite(files,gfx);if(!found)return null;try{const sheet=await readIndexedPNG(files.get(found.source)),pixels=nativeObjectFrameRGBA(sheet,found.width,found.height);return pixels?{...found,pixels}:null;}catch{return null;}}
export function nativeObjectLabel(files,gfx){const token=String(gfx||'').replace(/^OBJ_EVENT_GFX_/,'').replace(/_(?:FRLG|HNS|RSE)$/,'').replace(/^POKEMON_/,'');const human=token.toLowerCase().replaceAll('_',' ').replace(/\b\w/g,c=>c.toUpperCase());const species=text(files,'include/constants/species.h');return {name:human||'NPC',species:!!token&&new RegExp('(?:^|\\n)\\s*#define\\s+SPECIES_'+esc(token)+'\\s+','m').test(species)};}
