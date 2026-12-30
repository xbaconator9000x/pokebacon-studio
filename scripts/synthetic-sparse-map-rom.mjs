// Blank synthetic byte envelope: no game code, no copyrighted assets.
export function syntheticSparseMapROM(){
 const b=new Uint8Array(0x24000),v=new DataView(b.buffer),u8=(p,x)=>b[p]=x,u16=(p,x)=>v.setUint16(p,x,true),u32=(p,x)=>v.setUint32(p,x,true),ptr=(p,x)=>u32(p,0x08000000+x);
 b.set(new TextEncoder().encode('PB QA SPARSE'),0xa0);b.set(new TextEncoder().encode('PBQ0'),0xac);
 const mkTiles=(p,second,graphics,palette,attr,meta,count)=>{u8(p,0);u8(p+1,second?1:0);ptr(p+4,graphics);ptr(p+8,palette);ptr(p+12,meta);ptr(p+16,attr);for(let i=0;i<count*2;i+=2)u16(attr+i,0x1000);for(let i=0;i<count*16;i+=2)u16(meta+i,second?512:0);u16(palette+2,31);b.fill(0x11,graphics,graphics+(second?512:512)*32);};
 mkTiles(0x2000,false,0x10000,0x2500,0x4000,0x4400,512);
 mkTiles(0x2040,true,0x14000,0x2700,0x6400,0x6420,16);
 mkTiles(0x2080,true,0x18000,0x2900,0x6600,0x6620,16);
 const layouts=[0x800,0x840];for(let i=0;i<2;i++){const l=layouts[i];u32(l,3);u32(l+4,2);ptr(l+8,0x900);ptr(l+12,0x920+i*16);ptr(l+16,0x2000);ptr(l+20,i?0x2080:0x2040);for(let j=0;j<6;j++)u16(0x920+i*16+j*2,0x3000);}
 const groups=[2,2,2,0,0,2,2,2],banks=[],headers=[],names=[];let cursor=0x3000,seq=0;
 for(let g=0;g<groups.length;g++){banks.push(cursor);for(let i=0;i<Math.max(1,groups[g]);i++){if(groups[g]){let h=0x1000+seq++*0x40;headers.push(h);names.push(g+'.'+i);ptr(cursor,h);ptr(h,layouts[g>=5?1:0]);u8(h+23,1);}else u32(cursor,0);cursor+=4;}}
 const table=cursor;for(let i=0;i<banks.length;i++)ptr(table+i*4,banks[i]);
 for(const [key,target,e,warp,npc,script]of [['0.0','7.1',0xa00,0xa30,0xa70,0xac0],['7.1','0.0',0xa20,0xa40,0xa90,0xac4]]){const h=headers[names.indexOf(key)], [tg,ti]=target.split('.').map(Number);ptr(h+4,e);u8(e,1);u8(e+1,1);ptr(e+4,npc);ptr(e+8,warp);u8(npc,1);u8(npc+1,4);u16(npc+4,1);u16(npc+6,0);u8(npc+8,3);ptr(npc+16,script);u8(script,2);u16(warp,2);u16(warp+2,1);u8(warp+4,3);u8(warp+5,0);u8(warp+6,ti);u8(warp+7,tg);}
 return {bytes:b,keys:names,mapTable:table};
}
