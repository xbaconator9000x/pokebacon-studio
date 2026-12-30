// Independently generated practice graphics; no native game asset bundled.
import{sideMouthFixture,rewriteSideQaModule}from'./synthetic-side-mouth-source.mjs';
import{indexed4Stored}from'../dist/source-indexed-png.js';
import{sha256Small}from'../dist/sha256.js';
import{PAIRED_THRESHOLD_PROFILE}from'../dist/source-paired-threshold-banks.js';
const OUT='data/tilesets/secondary/lavender_town_frlg',IN='data/tilesets/secondary/rock_tunnel_frlg',DON='data/tilesets/secondary/cave_frlg',PRI='data/tilesets/primary/general_frlg',enc=s=>new TextEncoder().encode(s),dec=b=>new TextDecoder().decode(b),bytes=(a,b)=>{const o=new Uint8Array(a.length+b.length);o.set(a);o.set(b,a.length);return o;},words=a=>{const b=new Uint8Array(a.length*2),v=new DataView(b.buffer);a.forEach((n,i)=>v.setUint16(i*2,n,true));return b;},attrs=a=>{const b=new Uint8Array(a.length*4),v=new DataView(b.buffer);a.forEach((n,i)=>v.setUint32(i*4,n,true));return b;},getWords=(b,i)=>Array.from({length:8},(_,j)=>new DataView(b.buffer,b.byteOffset,b.byteLength).getUint16((i*8+j)*2,true)),hash=b=>sha256Small(b);
export async function pairedThresholdFixture(){const f=sideMouthFixture(),files=new Map(f.added),routePath='data/maps/'+f.route+'/map.json',cavePath='data/maps/'+f.cave+'/map.json';
const {readIndexedPNG}=await import('../dist/ui-game-assets.js');const palette=(await readIndexedPNG(files.get(OUT+'/tiles.png'))).palette;
 const replaceCell=(path,w,edits)=>{const b=files.get(path).slice(),v=new DataView(b.buffer);for(const[x,y,n]of edits)v.setUint16((y*w+x)*2,n,true);files.set(path,b);};
 replaceCell('data/layouts/PracticeRoute/map.bin',10,[[1,4,0x335a],[1,5,0x048a],[0,5,0x0471]]);
 replaceCell('data/layouts/PracticeCave/map.bin',16,[[8,15,0x0691],[1,7,0x3318]]);
 const cd=JSON.parse(dec(files.get(cavePath)));cd.warp_events[0].x=1;cd.warp_events[0].y=7;files.set(cavePath,enc(JSON.stringify(cd,null,2)+'\n'));
 // Synthetic donor has exact directional record structure, but independently drawn practice pixel pattern.
 const d=Array(161*8).fill(1);d.splice((0x309-640)*8,8,0x8281,0x8282,0x8291,0x8292,0x8366,0x8367,0x8376,0x8377);const a=Array(161).fill(0);a[0x309-640]=0x20000000;files.set(DON+'/metatiles.bin',words(d));files.set(DON+'/metatile_attributes.bin',attrs(a));
 const px=new Uint8Array(128*128).fill(2),art=new Uint8Array(256);for(let y=0;y<16;y++)for(let x=0;x<16;x++)art[y*16+x]=x<2?0:x<11&&y>3&&y<13?5:[10,11,12,13,14,15][(x+y)%6];for(let k=0;k<4;k++){const n=[0xe6,0xe7,0xf6,0xf7][k];for(let y=0;y<8;y++)for(let x=0;x<8;x++)px[(Math.floor(n/16)*8+y)*128+n%16*8+x]=art[(Math.floor(k/2)*8+y)*16+k%2*8+x];}
 files.set(DON+'/tiles.png',indexed4Stored(px,128,128,palette));files.set(DON+'/palettes/08.pal',files.get(IN+'/palettes/08.pal'));
 const fixed=new Map(files);for(const[n,id,pal,base,raw,mirror,role]of[[OUT,858,1,getWords(files.get(PRI+'/metatiles.bin'),0xd9),0x63,true,{0:0,5:5,10:10,11:11,12:12,13:13,14:14,15:8}],[IN,792,8,getWords(files.get(IN+'/metatiles.bin'),0x281-640),0x1000062,false,{0:0,5:15,10:10,11:11,12:12,13:13,14:14,15:15}]]){
 const dest=await readIndexedPNG(files.get(n+'/tiles.png')),grown=new Uint8Array(128*136);grown.set(dest.pixels);for(let k=0;k<4;k++)for(let y=0;y<8;y++)for(let x=0;x<8;x++)grown[(128+y)*128+k*8+x]=role[art[(Math.floor(k/2)*8+y)*16+(mirror?15-(k%2*8+x):k%2*8+x)]];
 fixed.set(n+'/tiles.png',indexed4Stored(grown,128,136,palette));fixed.set(n+'/metatiles.bin',bytes(files.get(n+'/metatiles.bin').slice(0,(id-640)*16),words([...base.slice(0,4),...Array.from({length:4},(_,j)=>(pal<<12)|896+j),...base])));fixed.set(n+'/metatile_attributes.bin',bytes(files.get(n+'/metatile_attributes.bin').slice(0,(id-640)*4),attrs([0x20000000,raw])));
 }
 const profile={DONOR_PINS:Object.fromEntries(Object.keys(PAIRED_THRESHOLD_PROFILE.DONOR_PINS).map(p=>[p,hash(files.get(p))])),FIXED:Object.fromEntries(Object.keys(PAIRED_THRESHOLD_PROFILE.FIXED).map(p=>[p,hash(fixed.get(p))])),FIXED_IMAGE:Object.fromEntries(Object.keys(PAIRED_THRESHOLD_PROFILE.FIXED_IMAGE).map(p=>[p,[hash(fixed.get(p))]]))};
 return{...f,files,profile2:profile,fixed};
}
export function rewritePairedQaModule(n,s,f){if(n==='source-side-mouth-banks.js')return rewriteSideQaModule(n,s,f);if(n!=='source-paired-threshold-banks.js')return s;for(const k of ['DONOR_PINS','FIXED','FIXED_IMAGE']){const a=new RegExp(k+'=Object\\.freeze\\(\\{[\\s\\S]*?\\}\\)');if(!a.test(s))throw Error('Missing synthetic binding '+k);s=s.replace(a,k+'=Object.freeze('+JSON.stringify(f.profile2[k])+')');}return s;}
