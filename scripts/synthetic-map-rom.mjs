export function syntheticROM(){
  const b=new Uint8Array(0x20000),v=new DataView(b.buffer),u16=(o,n)=>v.setUint16(o,n,true),u32=(o,n)=>v.setUint32(o,n,true),ptr=(o,n)=>u32(o,0x8000000+n);
  b.set(new TextEncoder().encode('CUSTOM HACK'),0xa0);b.set(new TextEncoder().encode('TEST'),0xac);
  u32(0x1000,4);u32(0x1004,4);ptr(0x1008,0x1150);ptr(0x100c,0x1100);ptr(0x1010,0x1200);ptr(0x1014,0x1218);b[0x1018]=2;b[0x1019]=2;
  ptr(0x1204,0x4000);ptr(0x1208,0x2000);ptr(0x120c,0xc000);ptr(0x1214,0xe800);
  b[0x1219]=1;ptr(0x121c,0x9000);ptr(0x1220,0x2200);ptr(0x1224,0xf400);ptr(0x122c,0xf410);
  b.fill(0x11,0x4020,0x4040);b.fill(0x21,0x4040,0x4060);b.fill(0x22,0x9000,0x9020);u16(0x2002,31);u16(0x2004,31<<5);
  for(let i=0;i<4;i++){u16(0xc000+i*2,1);u16(0xf400+i*2,640);}u16(0xc010,1024|2);
  u16(0x1100,640|(3<<10)|(2<<12));u16(0x1102,1);
  const encode=t=>[...t].map(c=>c===' '?0:0xbb+c.charCodeAt(0)-65).concat(255);
  b.set([...encode('PALLET TOWN'),...encode('VIRIDIAN CITY')],0x2400);
  for(let bank=0;bank<4;bank++){ptr(0x1800+bank*4,0x1900+bank*12);for(let id=0;id<3;id++){const address=0x1400+(bank*3+id)*28;ptr(0x1900+bank*12+id*4,address);ptr(address,0x1000);b[address+20]=88+id%2;b[address+23]=bank===0?2:8;}}
  ptr(0x1404,0x3000);b[0x3000]=1;b[0x3001]=1;ptr(0x3004,0x3050);ptr(0x3008,0x3070);b[0x3050]=1;b[0x3051]=4;u16(0x3054,1);u16(0x3056,2);u16(0x3070,2);u16(0x3072,2);b[0x3076]=1;
  ptr(0x1420,0x3020);b[0x3021]=1;ptr(0x3028,0x3080);u16(0x3080,3);u16(0x3082,3);
  ptr(0x140c,0x30a0);u32(0x30a0,1);ptr(0x30a4,0x30b0);u32(0x30b0,2);b[0x30b8]=1;
  ptr(0x1454+12,0x30c0);u32(0x30c0,1);ptr(0x30c4,0x30d0);u32(0x30d0,1);
  b.set(b.slice(0x1000,0x101c),0x1040);ptr(0x141c,0x1040);for(let i=0;i<12;i++)u16(0x1400+i*28+18,i===1?2:1);ptr(0x1700,0x1000);ptr(0x1704,0x1040);ptr(0x300,0x1700);
  return b;
}

// Original test art in a verified FireRed-style field table. The two games
// intentionally reuse the same graphics ID and size but not the pixel data.
export function syntheticSpriteLibraryROM(variant=1){
 const b=syntheticROM(),v=new DataView(b.buffer),u16=(o,n)=>v.setUint16(o,n,true),ptr=(o,n)=>v.setUint32(o,0x8000000+n,true);
 for(const [j,id] of [4,95,96,97].entries()){
  const info=0x13000+j*40,images=0x14000+j*8,pixels=0x15000+j*128;
  ptr(0x12000+id*4,info);u16(info,65535);u16(info+2,[0x1103,0x1105,0x1106,0x1106][j]);u16(info+4,0x11ff);
  u16(info+6,128);u16(info+8,16);u16(info+10,16);b[info+12]=64;
  for(const k of [16,20,24,32])ptr(info+k,0x16000);
  ptr(info+28,images);ptr(images,pixels);u16(images+4,128);
  b.fill(variant===1?0x11:0x22,pixels,pixels+128);
 }
 for(const [i,id] of [0x1103,0x1104,0x1105,0x1106,0x1107,0x1108,0x1109,0x110a,0x1100,0x1101,0x1102,0x110b,0x110c,0x1110,0x1111,0x1113].entries()){
  const p=0x16200+i*32;ptr(0x16100+i*8,p);u16(0x16104+i*8,id);u16(p+2,31);u16(p+4,31<<5);
 }
 return b;
}

export async function syntheticSpriteLibraryGame(variant){
 const {compressSpriteLZ}=await import(typeof window==='undefined'?'../dist/native-sprites.js':'/native-sprites.js');
 const out=new Uint8Array(0x30000);out.set(syntheticSpriteLibraryROM(variant));
 const v=new DataView(out.buffer),u16=(o,n)=>v.setUint16(o,n,true),
  ptr=(o,n)=>v.setUint32(o,0x8000000+n,true),count=387;
 const tables=[0x20000,0x21000,0x22000,0x23000],names=0x24000,payload=[0x26000,0x26800,0x27000,0x27100];
 tables.forEach((t,i)=>ptr(0x128+i*4,t));ptr(0x144,names);ptr(0x148,names+count*11);
 for(const [i,at] of payload.entries()){
  const raw=new Uint8Array(i<2?2048:32);
  if(i<2)raw.fill(variant===1?0x11:0x22);else{raw[2]=31;raw[4]=224;raw[5]=3;}
  out.set(compressSpriteLZ(raw),at);
 }
 out.fill(255,names,names+count*11);
 out.set([0xbb,0xcc,0xce,255],names+11); // ART
 for(let i=0;i<count;i++)for(const [j,t] of tables.entries()){
  const o=t+i*8;ptr(o,payload[j]);u16(o+4,j<2?2048:j===2?i:500+i);u16(o+6,j<2?i:0);
 }
 // Only one fixture has a unique full trainer portrait and palette tag run.
 if(variant===2){
  const pictures=0x28000,palettes=0x29000,portraitBytes=new Uint8Array(2048);
  portraitBytes[0]=0x33;out.set(compressSpriteLZ(portraitBytes),0x2a000);
  for(let i=0;i<148;i++){
   ptr(pictures+i*8,0x2a000);u16(pictures+i*8+4,2048);u16(pictures+i*8+6,i);
   ptr(palettes+i*8,payload[2]);u16(palettes+i*8+4,i);
  }
 }
 return out;
}
