// This reviewed external build profile is deliberately distinct from the
// Studio WASM compiler. The exported Python helper performs an independent
// SHA-256 check of the entire native build-tool input set before any make call.
import {crc32} from './zip.js';
const enc=new TextEncoder();
export const CAMPAIGN_BUILD_INPUT_COUNT=204;
// Two exact reviewed tool sets: original and restored FireRed encounter catalogue.
const CAMPAIGN_BUILD_INPUT_CRCS=new Set([0x45ca0710,0x70489b24]);
export function campaignBuildInputPath(path){
 return path==='Makefile'||path==='sym_common.txt'||(!path.includes('/')&&/\.(?:mk|sh|ld|ps1)$/.test(path))
  ||path.startsWith('tools/')||path.startsWith('libagbsyscall/');
}
export function campaignBuildInputFingerprint(files){
 const rows=[...files].filter(([path])=>campaignBuildInputPath(path)).map(([path,b])=>path+':'+b.length+':'+crc32(b).toString(16).padStart(8,'0')).sort();
 return{count:rows.length,crc:crc32(enc.encode(rows.join('\n')))};
}
export function reviewedCampaignExternalBuild(files){
 if(!files?.has('include/constants/pikayellow_campaign.h'))return false;
 const f=campaignBuildInputFingerprint(files);
 return f.count===CAMPAIGN_BUILD_INPUT_COUNT&&CAMPAIGN_BUILD_INPUT_CRCS.has(f.crc);
}
