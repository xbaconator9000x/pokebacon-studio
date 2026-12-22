// Verified US cartridge EnterSafariMode implementations. FireRed/LeafGreen
// give 600 steps, Ruby/Sapphire/Emerald give 500. The u16 counter and
// decrement-to-zero path are left untouched. Replace only its three-instruction
// initialization with an equivalent unsigned 16-bit value; no free space needed.
const ROW = {id:'safari-steps', label:'Safari Zone step limit',unit:'steps',min:1,max:65535,
 description:'Number of steps granted on starting a new Safari game. Entrance dialogue and ball limits are unchanged; applies to new Safari visits.'};
const FR = '088001bc0047949903029699030200b5fff7e1ff04490020087003490020088001bc00470000949903029699030200b5fff7bfff002806d004490888013808800004002803d0002005e0969903020248';
const RS = '088001bc0047088803020a88030200b5fff7dfff00f075f804490020087003490020088001bc00470000088803020a88030200b5fff7bbff002808d000f079f904490888013808800004002803d0002005e00a8803020248';
const PROFILES={
 'BPRE:0':[0xa0ed8,600,'000000b51120b3f7e2fffff7eaff04491e2008700449',FR],
 'BPRE:1':[0xa0eec,600,'000000b51120b3f7e2fffff7eaff04491e2008700449',FR],
 'BPGE:1':[0xa0ec0,600,'000000b51120b3f7f8fffff7eaff04491e2008700449',FR],
 'AXVE:1':[0xc81f0,500,'11208af788fffff7eaff00f088f804491e2008700449',RS],
 'AXPE:2':[0xc81f0,500,'11208af788fffff7eaff00f088f804491e2008700449',RS],
 'BPEE:0':[0xfc0ec,500,'112088f774fbfff7eaff00f0b0f807491e2008700749',
 '08800548002101700548017001bc004700004ca003024ea0030250a0030251a0030200b50948007809490978f2f795f9fff7cfff00f08df806490020087005490020088001bc0047000050a0030251a003024ca003024ea00302']
};
const eq=(rom,at,hex)=>at>=0&&at+hex.length/2<=rom.length&&Array.from(hex.matchAll(/../g),m=>parseInt(m[0],16)).every((n,i)=>rom[at+i]===n);
const read16=(rom,at)=>rom[at]|(rom[at+1]<<8);
function discover(rom){
 if(!rom||rom.length<0xbd)return null;
 const p=PROFILES[String.fromCharCode(...rom.subarray(0xac,0xb0))+':'+rom[0xbc]];if(!p)return null;
 const [at,def,pre,post]=p;
 if(!eq(rom,at-pre.length/2,pre)||!eq(rom,at+6,post))return null;
 const a=read16(rom,at),b=read16(rom,at+2),c=read16(rom,at+4);
 // movs r2,#150/250; lsls r2,r2,#2/1; adds r0,r2,#0
 if(a===(def===600?0x2296:0x22fa)&&b===(def===600?0x0092:0x0052)&&c===0x1c10)return {at,value:def};
 // movs r0,#hi; lsls r0,r0,#8; adds r0,#lo
 if((a&0xff00)!==0x2000||b!==0x0200||(c&0xff00)!==0x3000)return null;
 const value=((a&255)<<8)|(c&255);
 return value?{at,value}:null;
}
export function findSafariSteps(rom){const r=discover(rom);return r?[{...ROW,address:r.at,sites:1,value:r.value}]:[];}
export function safariStepWrites(rom,values){
 const out=[];
 if(!Object.hasOwn(values||{},ROW.id))return out;
 const r=discover(rom);if(!r)throw Error('Safari Zone steps not supported: this ROM layout was not recognised.');
 const v=values[ROW.id];if(!Number.isInteger(v)||v<ROW.min||v>ROW.max)throw Error('Safari Zone step limit must be a whole number from 1 to 65535.');
 if(v===r.value)return out;
 const code=(String.fromCharCode(...rom.subarray(0xac,0xb0))==='BPRE'||String.fromCharCode(...rom.subarray(0xac,0xb0))==='BPGE');
 const def=code?600:500;
 // Restore the original three instructions on resetting the vanilla value.
 const bytes=v===def?(code?Uint8Array.of(0x96,0x22,0x92,0,0x10,0x1c):Uint8Array.of(0xfa,0x22,0x52,0,0x10,0x1c)):
 Uint8Array.of(v>>>8,0x20,0x00,0x02,v&255,0x30);
 return [{address:r.at,bytes}];
}
