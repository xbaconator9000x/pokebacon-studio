// Synthetic source/graphics only, independently generated practice banks.
import {hybridCaveFixture}from'./synthetic-hybrid-cave-source.mjs';
import{SIDE_BANK_PROFILE}from'../dist/source-side-mouth-banks.js';
import{indexed4Stored}from'../dist/source-indexed-png.js';
import{sha256Small}from'../dist/sha256.js';
const PRI='data/tilesets/primary/general_frlg',OUT='data/tilesets/secondary/lavender_town_frlg',IN='data/tilesets/secondary/rock_tunnel_frlg';
const enc=s=>new TextEncoder().encode(s),dec=b=>new TextDecoder().decode(b),bytes=a=>{const b=new Uint8Array(a.length*2),v=new DataView(b.buffer);a.forEach((w,i)=>v.setUint16(i*2,w,true));return b;},attrBytes=a=>{const b=new Uint8Array(a.length*4),v=new DataView(b.buffer);a.forEach((w,i)=>v.setUint32(i*4,w,true));return b;},append=(a,b)=>{const v=new Uint8Array(a.length+b.length);v.set(a);v.set(b,a.length);return v;};
export function sideMouthFixture(){const {files}=hybridCaveFixture(),put=(p,s)=>files.set(p,typeof s==='string'?enc(s):s),get=p=>dec(files.get(p)),json=(p,v)=>put(p,JSON.stringify(v,null,2)+'\n'),route='PracticeRoute',cave='PB_PracticeCave';
 const groups=JSON.parse(get('data/maps/map_groups.json'));groups.gMapGroup_Dungeons_Frlg=[cave];json('data/maps/map_groups.json',groups);
 const layouts=JSON.parse(get('data/layouts/layouts.json'));for(const l of layouts.layouts){l.primary_tileset='gTileset_General_Frlg';l.secondary_tileset=l.id==='LAYOUT_PRACTICEROUTE'?'gTileset_LavenderTown':'gTileset_RockTunnel';}json('data/layouts/layouts.json',layouts);
 const rd=JSON.parse(get('data/maps/PracticeRoute/map.json')),cd=JSON.parse(get('data/maps/PracticeCave/map.json'));rd.warp_events=[{x:1,y:4,elevation:3,dest_map:'MAP_PB_PRACTICE_CAVE',dest_warp_id:'0'}];cd.name=cave;cd.id='MAP_PB_PRACTICE_CAVE';cd.warp_events=[{x:8,y:15,elevation:3,dest_map:rd.id,dest_warp_id:'0'}];cd.bg_events=[{type:'sign',x:8,y:5,elevation:3,player_facing_dir:'BG_EVENT_PLAYER_FACING_ANY',script:'PracticeSign'}];json('data/maps/PracticeRoute/map.json',rd);json('data/maps/'+cave+'/map.json',cd);files.delete('data/maps/PracticeCave/map.json');
 const rg=Array(100).fill(0x30d9);for(let y=0;y<10;y++){rg[y*10]=0x0471;rg[y*10+1]=0x048a;}rg[4*10+1]=0x30a9;rg[5*10]=0x048a;rg[5*10+1]=0x30d9;put('data/layouts/PracticeRoute/map.bin',bytes(rg));put('data/layouts/PracticeRoute/border.bin',bytes([0x0471,0x0471,0x0471,0x0471]));
 const cg=Array(256).fill(0x0691);for(let y=1;y<15;y++){cg[y*16+1]=0x0692;cg[y*16+14]=0x0690;for(let x=2;x<14;x++)cg[y*16+x]=0x3281;}cg[15*16+8]=0x3287;put('data/layouts/PracticeCave/map.bin',bytes(cg));put('data/layouts/PracticeCave/border.bin',bytes([0x0691,0x0691,0x0691,0x0691]));
 const P='General_Frlg',O='LavenderTown',I='RockTunnel',palette=['#000000','#6688aa','#c2b68b','#85916e','#a8b8c4','#262536','#64506d','#9fa7c6','#f4ac88','#d9e5f4','#31807f','#796445','#706db5','#c4d8a6','#e1e3eb','#ffffff'],palText='JASC-PAL\r\n0100\r\n16\r\n'+palette.map(s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)).join(' ')).join('\r\n')+'\r\n';
 const primary=Array(640*8).fill(1),out=Array(218*8).fill(1),inside=Array(152*8).fill(1),pa=Array(640).fill(0),oa=Array(218).fill(0),ia=Array(152).fill(0);
 primary.splice(0x8a*8,8,1,1,1,1,0x1084,0x1085,0x1094,0x1095);primary.splice(0xa9*8,8,0,0,0,0,1,1,1,1);pa[0x8a]=0x20000000;pa[0xa9]=0x20000060;
 ia[0x287-640]=0x01000065;ia[0x281-640]=0x01000008;ia[0x291-640]=0x21000008;ia[0x292-640]=0x20000000;ia[0x290-640]=0x20000000;
 for(const [id,index]of [[0x281,2],[0x291,4],[0x292,3],[0x290,3]])inside.splice((id-640)*8,8,...Array(8).fill(index));
 const primaryPixels=new Uint8Array(128*320).fill(2);for(let y=0;y<8;y++)for(let x=0;x<8;x++)primaryPixels[y*128+x]=5;
 for(let k=1;k<=4;k++)for(let y=0;y<8;y++)for(let x=0;x<8;x++)primaryPixels[y*128+k*8+x]=k+1;
 const destPixels=new Uint8Array(128*128).fill(3);
 let hdr='',mt='',gfx='';for(const [root,label,m,a,px,h,secondary]of [[PRI,P,primary,pa,primaryPixels,320,false],[OUT,O,out,oa,destPixels,128,true],[IN,I,inside,ia,new Uint8Array(128*128).fill(4),128,true]]){
  put(root+'/metatiles.bin',bytes(m));put(root+'/metatile_attributes.bin',attrBytes(a));put(root+'/tiles.png',indexed4Stored(px,128,h,palette));
  hdr+='const struct Tileset gTileset_'+label+' = { .isSecondary = '+(secondary?'TRUE':'FALSE')+', .tiles = gTiles_'+label+', .palettes = gPals_'+label+', .metatiles = gMetatiles_'+label+', .metatileAttributes = gAttrs_'+label+', .callback = NULL, };\n';
  mt+='const u16 gMetatiles_'+label+'[] = INCBIN_U16("'+root+'/metatiles.bin");\nconst u32 gAttrs_'+label+'[] = INCBIN_U32("'+root+'/metatile_attributes.bin");\n';
  const pals=Array.from({length:16},(_,i)=>{const p=root+'/palettes/'+String(i).padStart(2,'0');put(p+'.pal',palText);return 'INCBIN_U16("'+p+'.gbapal")';}).join(',\n');
  gfx+='const u32 gTiles_'+label+'[] = INCBIN_U32("'+root+'/tiles.4bpp.fastSmol");\nconst u16 ALIGNED(4) gPals_'+label+'[][16] = {\n'+pals+',\n};\n';
 }
 put('src/data/tilesets/headers.h',hdr);put('src/data/tilesets/metatiles.h',mt);put('src/data/tilesets/graphics.h',gfx);put('include/constants/metatile_behaviors_frlg.h',get('include/constants/metatile_behaviors_frlg.h')+'\n#define MB_FRLG_WEST_ARROW_WARP 0x63\n');
 for(const p of [...Object.keys(SIDE_BANK_PROFILE.PINS),'src/field_control_avatar.c'])if(!files.has(p))put(p,'/* synthetic side mouth QA */\n');
 const expected=new Uint8Array(128*136);expected.set(destPixels);let mouth=Array(256).fill(2);for(const [j,x0]of[12,9,7,6,6,6,6,7,8,10,13].entries())for(let x=x0;x<16;x++)mouth[(j+3)*16+x]=5;for(let k=0;k<4;k++)for(let y=0;y<8;y++)for(let x=0;x<8;x++)expected[(128+y)*128+k*8+x]=mouth[(Math.floor(k/2)*8+y)*16+k%2*8+x];
 const stored=indexed4Stored(expected,128,136,palette),added=new Map(files);added.set(OUT+'/tiles.png',stored);added.set(OUT+'/metatiles.bin',append(files.get(OUT+'/metatiles.bin'),bytes([1,1,1,1,0x1380,0x1381,0x1382,0x1383])));added.set(OUT+'/metatile_attributes.bin',append(files.get(OUT+'/metatile_attributes.bin'),attrBytes([0x20000063])));added.set(IN+'/metatiles.bin',append(files.get(IN+'/metatiles.bin'),bytes(inside.slice((0x287-640)*8,(0x287-640+1)*8))));added.set(IN+'/metatile_attributes.bin',append(files.get(IN+'/metatile_attributes.bin'),attrBytes([0x1000063])));
 const bind=(keys,source)=>Object.fromEntries(keys.map(p=>[p,sha256Small(source.get(p))]));
 return{files,added,route,cave,routeWarp:0,caveWarp:0,profile:{PINS:bind(Object.keys(SIDE_BANK_PROFILE.PINS),files),AVATAR_PINS:[sha256Small(files.get('src/field_control_avatar.c'))],ORIGINAL:bind(Object.keys(SIDE_BANK_PROFILE.ORIGINAL),files),ADDED:bind(Object.keys(SIDE_BANK_PROFILE.ADDED),added),STORED_SHA:sha256Small(stored)}};
}
export function rewriteSideQaModule(name,src,f){if(name!=='source-side-mouth-banks.js')return src;
 const pins=/PINS=Object\.freeze\(\{[\s\S]*?\}\),AVATAR_PINS=Object\.freeze\(\[[\s\S]*?\]\)/,original=/ORIGINAL=Object\.freeze\(\{[\s\S]*?\}\),ADDED=Object\.freeze\(\{[\s\S]*?\}\),STORED_SHA='[a-f0-9]{64}'/;
 if(!pins.test(src)||!original.test(src))throw Error('Missing synthetic-only binding anchor');
 return src.replace(pins,'PINS=Object.freeze('+JSON.stringify(f.profile.PINS)+'),AVATAR_PINS=Object.freeze('+JSON.stringify(f.profile.AVATAR_PINS)+')').replace(original,'ORIGINAL=Object.freeze('+JSON.stringify(f.profile.ORIGINAL)+'),ADDED=Object.freeze('+JSON.stringify(f.profile.ADDED)+'),STORED_SHA='+JSON.stringify(f.profile.STORED_SHA));
}
