// Header identity and save-driver marker advisory. Markers are evidence, not
// proof of what save hardware an emulator will supply. Unknown ROMs are never
// silently reidentified or forced to a different save-memory type.
import {crc32} from './zip.js';
const LEGACY='a67786126bb477190b1fe6334f2af04f8bfe04b8a1dfc0dc0b2237ae9e796a74';
const CANONICAL='73c6ffde2e7cf043a241234b8a03a26416118ce2bb71af3d477792c14fb39a64';
const KNOWN={
 '3d0c79f1627022e18765766f6cb5ea067f6b5bf7dca115552189ad65a5c3a8ac':{code:'BPRE',size:16,crc:0xdd88761c,name:'FireRed US 1.0'},
 '729041b940afe031302d630fdbe57c0c145f3f7b6d9b8eca5e98678d0ca4d059':{code:'BPRE',size:16,crc:0x84ee4776,name:'FireRed US 1.1'},
 'a9dec84dfe7f62ab2220bafaef7479da0929d066ece16a6885f6226db19085af':{code:'BPEE',size:16,crc:0x1f1c08fb,name:'Emerald US'},
 'cdfb9e1f83f72c05cb47af40fdf5635567b1973bcb759e070ad0971f67a49191':{code:'BPEE',size:32,crc:0x01713508,name:'Heart & Soul 2.0.6'},
 [LEGACY]:{code:'BPYE',size:32,crc:0x625c1285,name:'Yellow Heart & Soul C27 legacy Flash-fixed build',legacy:true},
 [CANONICAL]:{code:'BPEE',size:32,crc:0xb3f8c210,name:'Yellow Heart & Soul C27 canonical Flash-fixed build',canonical:true},
};
const PREFIXES=['FLASH1M_V','FLASH512_V','FLASH_V','SRAM_F_V','SRAM_V','EEPROM_V'].map(text=>({text,bytes:Uint8Array.from(text,c=>c.charCodeAt(0))}));
const digit=n=>n>=48&&n<=57;
const ascii=(b,o,n)=>String.fromCharCode(...b.subarray(o,o+n));
export function gbaHeaderChecksum(bytes){if(!(bytes instanceof Uint8Array)||bytes.length<0xc0)throw Error('Choose a complete GBA ROM header.');let sum=0;for(let i=0xa0;i<0xbd;i++)sum+=bytes[i];return(-sum-0x19)&255;}
export function scanSaveMarkers(bytes){
 if(!(bytes instanceof Uint8Array))throw Error('Choose a GBA ROM.');const found=new Set();
 for(let i=0;i+9<=bytes.length;i++){
  const b=bytes[i];if(b!==70&&b!==83&&b!==69)continue;
  for(const {text,bytes:p} of PREFIXES){if(b!==p[0]||i+p.length+3>bytes.length)continue;let good=true;for(let j=1;j<p.length;j++)if(bytes[i+j]!==p[j]){good=false;break;}if(good&&digit(bytes[i+p.length])&&digit(bytes[i+p.length+1])&&digit(bytes[i+p.length+2]))found.add(text+ascii(bytes,i+p.length,3));}
  if(found.size>=32)break;
 }
 return [...found].sort();
}
export function inspectRomSaveCompatibility(bytes,verifiedSourceId=null){
 if(!(bytes instanceof Uint8Array)||bytes.length<0xc0)throw Error('Choose a complete GBA ROM header.');
 const raw=ascii(bytes,0xac,4),code=/^[A-Z0-9]{4}$/.test(raw)?raw:'(invalid)',checksumValid=bytes[0xbd]===gbaHeaderChecksum(bytes),markers=scanSaveMarkers(bytes);
 const profile=KNOWN[verifiedSourceId],known=profile&&profile.code===code&&bytes.length===profile.size*1024*1024&&checksumValid&&crc32(bytes)===profile.crc?profile:null;
 const candidates=[...new Set(markers.map(m=>m.startsWith('FLASH1M_')?'128 KiB Flash':m.startsWith('FLASH')?'64 KiB Flash':m.startsWith('SRAM')?'SRAM':'EEPROM'))];
 return {code,checksumValid,markers,candidates,knownName:known?.name??null,reviewed128K:Boolean(known),legacyC27:known?.legacy===true,canonicalC27:known?.canonical===true};
}
export function formatRomSaveCompatibility(report){
 const text=['Game code: '+report.code+'. Header checksum '+(report.checksumValid?'valid.':'does not match; inspect the original source header before release.')];
 if(report.markers.length)text.push('Save-driver marker'+(report.markers.length===1?'':'s')+': '+report.markers.join(', ')+'.');
 if(report.reviewed128K)text.push('This exact original was reviewed with 128 KiB Flash.');
 else if(report.candidates.length>1)text.push('Multiple save-driver marker types are present ('+report.candidates.join(' / ')+'). Strings do not establish the active save implementation.');
 else if(report.candidates.length)text.push('Marker evidence suggests '+report.candidates[0]+', but does not confirm actual emulator storage.');
 else text.push('No recognised save-driver marker found; this does not mean the game has no save system.');
 if(report.legacyC27)text.push('This exact older Yellow build uses the BPYE identifier that PizzaBoy supplied with 64 KiB Flash. BPEE is the verified compatible identifier for this project, preserving the 128 KiB save driver.');
 if(report.canonicalC27)text.push('This is the canonical BPEE Yellow build confirmed working in PizzaBoy.');
 text.push('Keep the original save backed up and test a normal save, close and cold Continue in the intended emulator. Header codes and driver markers are not a guarantee of hardware detection.');
 return text.join(' ');
}
// Only the exact user-approved legacy C27 original can be converted. The
// actual linked source and final output header both have to agree. Never use
// a stock game identifier merely because a generic FLASH1M marker exists.
export async function applyReviewedSaveCompatibility(source,sourceId,output,mode){
 if(mode===undefined||mode==='preserve')return null;
 if(mode!=='c27-bpee')throw Error('Unknown reviewed save compatibility choice.');
 if(sourceId!==LEGACY||!(source instanceof Uint8Array)||source.length!==32*1024*1024||crc32(source)!==KNOWN[LEGACY].crc)throw Error('The BPEE compatibility correction is available only for the exact reviewed legacy Yellow C27 original.');
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',source)),b=>b.toString(16).padStart(2,'0')).join('');
 if(hash!==LEGACY||ascii(source,0xac,4)!=='BPYE'||ascii(source,0x22c0,12)!=='FLASH1M_V103'||source[0xbd]!==gbaHeaderChecksum(source))throw Error('Legacy C27 header or Flash-driver provenance changed.');
 if(!(output?.bytes instanceof Uint8Array)||typeof output.write!=='function'||output.bytes.length<source.length||!source.subarray(0xa0,0xc0).every((v,i)=>output.bytes[0xa0+i]===v)||!source.subarray(0x22c0,0x22cc).every((v,i)=>output.bytes[0x22c0+i]===v)||(output.writes||[]).some(w=>w.address<0xc0&&w.address+w.length>0xa0))throw Error('Another edit owns the reviewed ROM header or Flash identity. No compatibility change was made.');
 const header=source.slice(0,0xc0);header[0xae]=69;header[0xbd]=gbaHeaderChecksum(header);
 output.write(0xae,header.subarray(0xae,0xaf));output.write(0xbd,header.subarray(0xbd,0xbe));
 return 'Reviewed Yellow C27 compatibility: BPYE → BPEE plus header checksum. Existing 128 KiB Flash-driver bytes preserved.';
}

// Keep the download label truthful when the reviewed legacy ID changes.
export function reviewedSaveExportStem(stem,mode){
 if(mode!=='c27-bpee')return stem;
 return /BPYE(?=$|[^A-Za-z0-9])/i.test(stem)?stem.replace(/BPYE(?=$|[^A-Za-z0-9])/i,'BPEE'):stem+'_BPEE';
}
