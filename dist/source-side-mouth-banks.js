// Reviewed native FRLG-side warp artwork. The source project supplies all pixels;
// no external artwork is included. Only the exact verified native tile banks
// may be appended, and no previously referenced IDs may be repurposed.
import {sha256Small} from './sha256.js';
import {readIndexedPNG} from './ui-game-assets.js';
import {indexed4Stored} from './source-indexed-png.js';
const PRI='data/tilesets/primary/general_frlg',OUT='data/tilesets/secondary/lavender_town_frlg',IN='data/tilesets/secondary/rock_tunnel_frlg';
const F=(b,n)=>b+'/'+n;
export const WEST_MOUTH_ROUTE_TILE=858,WEST_MOUTH_CAVE_TILE=792;
const PNG=F(OUT,'tiles.png'),PINS=Object.freeze({
 [F(PRI,'metatiles.bin')]:'8d950c1a1f151f5e1bded1ecee165b815c3a4d62b69a4a9cec4f676283f9041e',
 [F(PRI,'metatile_attributes.bin')]:'ce2d5af25a5f0b6b0118eb329a6655ea2ccf9aacf109a8eee8d777a6c352e57a',
 [F(PRI,'tiles.png')]:'9ff889d1b9da5383a0cd0c85ac7b791812867804f3a38566b46172087419e0b9',
 [F(PRI,'palettes/01.pal')]:'e5fa084be81a8b081a33de05c13a799778899c4ef750bbb2185f997f9d41dea4',
 [F(PRI,'palettes/00.pal')]:'de073336bb3f0592b6075fb8e4497b8c2ecfdf86a9d29f8c88dbec8702ccc9fc',
 [F(PRI,'palettes/05.pal')]:'7ab8f3342c37f96f587bff026583e7a5431a10c9f590ac40705b9732a9348098',
 [F(IN,'tiles.png')]:'e52bc895dd203835c525f254939b4bdbd6a052eb3977ba67702c3c5c97842b9b',
 [F(IN,'palettes/08.pal')]:'a02fe5889aeda5efb3b6cceed7d815f284cd92463db6a8ec1eea4f84b13e2c30',
 'src/fieldmap.c':'94c48e50182be725af4d212bce7004b5558b32abb1bd1be74e13341a92363466',
 'src/metatile_behavior.c':'2991470fb459cf852c4ff36e80ccf13a051b7d2bda2d04453d2c48c56862e345',
 'src/overworld.c':'d17e2ea7e2c18a0a54f1bbeb4a36e41d56e94b96cb9a71dda6839eec1bf641db',
 'src/field_screen_effect.c':'69aa098fbba0c159ff8e48248551d6eebae4c55ae301ebd919f462a8bb6eee5e',
 'asm/macros/map.inc':'c3e31944f56f6e5d506e921050e20b52be32b7da9e92c3c414ddb87235a0dbdd',
 'tools/mapjson/mapjson.cpp':'64c42e5f941b4c3a5f80388898ba3343c4b65d62a6626a1c46ec03c71098b57b',
 'include/constants/metatile_behaviors_frlg.h':'30933c556f1f76dbe40589a89114571acc0e85291fa42c569a2a82cf720425ea',
 'include/global.fieldmap.h':'d29e7550fb84d6c197d359c799e35a55fd445d575a104386d099f703df1cb6a7',
 'src/data/tilesets/headers.h':'c998221cf23e5d8f8577ceebdef53dec8cefe1421d2045d893cceffabec850ad'
}),AVATAR_PINS=Object.freeze(['7b83a2300bc754865478c2ca3c95e5dc4f91ff1cd8c0e4c4d61de581b2b78263','0657499a6d884656f47cd5285faebb008efe5d21594ed94d1068009465566200']);
const ORIGINAL=Object.freeze({
 [F(OUT,'metatiles.bin')]:'eaec9c00fa8d207a89ac96d971cdfac824ee0c956132fc4a8f07025c83a1b86e',
 [F(OUT,'metatile_attributes.bin')]:'3a11624dd8f722ca09f312a2ff24d180144a0d5968d6f3aed96e9e47edfa0a28',
 [PNG]:'7e36fbc2b1d6b81ca87b22e3eeee5330d77c5569e7b90f7e3bff64a2c221cf63',
 [F(IN,'metatiles.bin')]:'0c2dc2c319362f7a270ce4452b1c4503616c2ca97567aa119955186b8055d926',
 [F(IN,'metatile_attributes.bin')]:'1ad9148a0fd4fc039d49163a7906e8679df73f02f6822663c9eaec33f6cc8772'
}),ADDED=Object.freeze({
 [F(OUT,'metatiles.bin')]:'961a8af6734a617e1f6a06b34c7a370880cfca09076a1d9bee09a8b9261ae760',
 [F(OUT,'metatile_attributes.bin')]:'b9fe7ce3fa3365c2ce148bcca11418484fbb224513cacbc21f958d10dba020fb',
 [PNG]:'23372f5353d547901c3f7b518af014d44850b9051c06c7cd1fbbd83aff0ee449',
 [F(IN,'metatiles.bin')]:'28781017226449cfead97ec7afbdf85061f98056964439dacddfcb791cfd2a27',
 [F(IN,'metatile_attributes.bin')]:'3023f1f8a5e3a329c80991c40ef7007cb0c44fd535e7f43774d80038eec20958'
}),STORED_SHA='134db687a71de02ef434704047cab6af6af158100053911f92ecdd36d0c79c62';
export const SIDE_BANK_PROFILE=Object.freeze({PINS,AVATAR_PINS,ORIGINAL,ADDED,STORED_SHA});
const fail=m=>{throw Error('Reviewed west cave mouth: '+m);},check=(ok,m)=>{if(!ok)fail(m);},hash=b=>b instanceof Uint8Array?sha256Small(b):null;
const word=(a,i)=>new DataView(a.buffer,a.byteOffset,a.byteLength).getUint16(i*2,true),attr=(a,i)=>new DataView(a.buffer,a.byteOffset,a.byteLength).getUint32(i*4,true),meta=(a,i)=>Array.from({length:8},(_,j)=>word(a,i*8+j));
const append=(a,b)=>{const o=new Uint8Array(a.length+b.length);o.set(a);o.set(b,a.length);return o;};
function words(v){const o=new Uint8Array(v.length*2),d=new DataView(o.buffer);v.forEach((x,i)=>d.setUint16(i*2,x,true));return o;}
function attrBytes(v){const o=new Uint8Array(4);new DataView(o.buffer).setUint32(0,v,true);return o;}
function same(a,b){return JSON.stringify(a)===JSON.stringify(b);}
function checkUnused(files){const layouts=JSON.parse(new TextDecoder().decode(files.get('data/layouts/layouts.json'))).layouts,all=new Set();let counts=[0,0];
 check(Array.isArray(layouts),'Missing native layout registry');
 for(const l of layouts){const i=l.secondary_tileset==='gTileset_LavenderTown'?0:l.secondary_tileset==='gTileset_RockTunnel'?1:-1;if(i<0)continue;check(l.layout_version==='frlg'&&l.primary_tileset==='gTileset_General_Frlg','Mixed bank ownership needs review');counts[i]++;for(const p of [l.blockdata_filepath,l.border_filepath]){check(typeof p==='string'&&/^data\/layouts\/[A-Za-z0-9_]+\/(map|border)\.bin$/.test(p),'Unsupported layout path');if(all.has(i+':'+p))continue;all.add(i+':'+p);const a=files.get(p),width=p===l.blockdata_filepath?l.width:l.border_width,height=p===l.blockdata_filepath?l.height:l.border_height;check(Number.isInteger(width)&&Number.isInteger(height)&&width>0&&height>0&&a instanceof Uint8Array&&a.length===width*height*2,'Missing or mismatched native map or border words');const desired=i?WEST_MOUTH_CAVE_TILE:WEST_MOUTH_ROUTE_TILE;for(let n=0;n<a.length/2;n++)check((word(a,n)&1023)!==desired,'A map already references the new metatile ID');}}
 check(counts.every(n=>n>0),'Missing shared bank layouts');
 for(const p of [F(PRI,'metatiles.bin'),F(OUT,'metatiles.bin')]){const a=files.get(p);for(let i=0;i<a.length/2;i++){const n=word(a,i)&1023;check(n<896||n>911,'Existing metatile uses the added graphics range');}}
 return counts;
}
export function westBankState(files){check(files instanceof Map,'Attach reviewed native source');for(const[p,h]of Object.entries(PINS))check(hash(files.get(p))===h,'Unreviewed source '+p);check(AVATAR_PINS.includes(hash(files.get('src/field_control_avatar.c'))),'Unreviewed arrow warp runtime');
 const h=Object.fromEntries(Object.keys(ORIGINAL).map(p=>[p,hash(files.get(p))])),isOriginal=Object.entries(ORIGINAL).every(([p,n])=>h[p]===n),isInstalled=Object.entries(ADDED).every(([p,n])=>h[p]===n||p===PNG&&h[p]===STORED_SHA);check(isOriginal||isInstalled,'Side-mouth bank was changed or only partially installed');if(isOriginal)checkUnused(files);return isOriginal?'append':'installed';}
export function reviewedWestBanksSupported(files){try{westBankState(files);return true;}catch{return false;}}
function tilePixels(sheet,t){const cols=sheet.width/8,b=new Uint8Array(64);for(let y=0;y<8;y++)for(let x=0;x<8;x++)b[y*8+x]=sheet.pixels[(Math.floor(t/cols)*8+y)*sheet.width+(t%cols)*8+x];return b;}
export async function deriveWestPng(files){check(westBankState(files)==='append','Side-mouth artwork already installed');const p=files.get(F(PRI,'metatiles.bin')),pa=files.get(F(PRI,'metatile_attributes.bin')),cliff=meta(p,0x8a),mouth=meta(p,0xa9);check(same(cliff.slice(4),[0x1084,0x1085,0x1094,0x1095])&&attr(pa,0x8a)===0x20000000&&attr(pa,0xa9)===0x20000060,'Native cliff or door donor changed');
 const sheet=await readIndexedPNG(files.get(F(PRI,'tiles.png'))),dest=await readIndexedPNG(files.get(PNG));check(sheet.width===128&&sheet.height===320&&dest.width===128&&dest.height===128&&dest.palette.length===16,'Unexpected native tile allocation');const pixels=new Uint8Array(256);
 for(let k=0;k<4;k++){const tile=tilePixels(sheet,cliff[k+4]&1023);for(let y=0;y<8;y++)for(let x=0;x<8;x++)pixels[(Math.floor(k/2)*8+y)*16+k%2*8+x]=tile[y*8+x];}
 const dark=5;check(mouth.slice(0,4).some(w=>tilePixels(sheet,w&1023).includes(dark)),'Door dark colour not present');for(const[j,x0]of[12,9,7,6,6,6,6,7,8,10,13].entries())for(let x=x0;x<16;x++)pixels[(j+3)*16+x]=dark;
 const grown=new Uint8Array(dest.width*(dest.height+8));grown.set(dest.pixels);for(let k=0;k<4;k++)for(let y=0;y<8;y++)for(let x=0;x<8;x++)grown[(dest.height+y)*dest.width+k*8+x]=pixels[(Math.floor(k/2)*8+y)*16+k%2*8+x];const png=indexed4Stored(grown,dest.width,dest.height+8,dest.palette);check(hash(png)===STORED_SHA,'Derived indexed art differs from the reviewed pixels');return png;
}
export function installWestBanks(files,png){const mode=westBankState(files);if(mode==='installed'){check(png==null,'Existing side-mouth art needs no appended PNG');return files;}check(hash(png)===STORED_SHA,'Queued indexed artwork does not match reviewed pixels');
 const next=new Map(files),p=files.get(F(PRI,'metatiles.bin')),om=files.get(F(OUT,'metatiles.bin')),oa=files.get(F(OUT,'metatile_attributes.bin')),im=files.get(F(IN,'metatiles.bin')),ia=files.get(F(IN,'metatile_attributes.bin')),cliff=meta(p,0x8a),arrow=meta(im,0x287-640);check(om.length===218*16&&oa.length===218*4&&im.length===152*16&&ia.length===152*4&&attr(ia,0x287-640)===0x1000065,'Native allocation changed');
 next.set(PNG,png);next.set(F(OUT,'metatiles.bin'),append(om,words([...cliff.slice(0,4),0x1380,0x1381,0x1382,0x1383])));next.set(F(OUT,'metatile_attributes.bin'),append(oa,attrBytes(0x20000063)));next.set(F(IN,'metatiles.bin'),append(im,words(arrow)));next.set(F(IN,'metatile_attributes.bin'),append(ia,attrBytes(0x1000063)));check(westBankState(next)==='installed','Failed post-append profile check');return next;
}
