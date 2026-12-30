// Read-only source bank comparison. The caller supplies both locally attached
// banks and their verified attribute packing; never guess a game or import art.
const view=b=>new DataView(b.buffer,b.byteOffset,b.byteLength);
const equal=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const word=(v,i,w)=>w===2?v.getUint16(i*2,true):v.getUint32(i*4,true);
const layer=(v,i,w)=>w===2?(word(v,i,w)>>>12):(word(v,i,w)>>>29)&3;
function bank(b){
 if(!(b?.tiles instanceof Uint8Array)||!(b?.attributes instanceof Uint8Array)||![2,4].includes(b.attributeSize)||!Number.isInteger(b.tiles.length/16)||!b.tiles.length||b.tiles.length>1024*16||b.attributes.length!==b.tiles.length/16*b.attributeSize)throw Error('Unverified metatile or attribute bank size.');
 return {count:b.tiles.length/16,width:b.attributeSize,view:view(b.attributes)};
}
export function auditNativeLayerBank(target,reference){
 const t=bank(target),r=bank(reference);
 if(r.count>t.count||!equal(target.tiles.subarray(0,reference.tiles.length),reference.tiles))return{status:'different-art',changes:[],reason:'No exact original metatile tile-word prefix. Keep this bank unchanged.'};
 const changes=[];
 for(let i=0;i<r.count;i++){const from=layer(t.view,i,t.width),to=layer(r.view,i,r.width);if(from>2||to>2)return{status:'unsupported-layer',changes:[],reason:'The source attribute layer is not a reviewed two-plane value.'};if(from!==to)changes.push({index:i,from,to});}
 const truncatedLike=t.width===2&&r.width===4&&r.count>=16&&Array.from({length:8},(_,i)=>layer(t.view,i*2,2)===0&&layer(t.view,i*2+1,2)===layer(r.view,i,4)*2).every(Boolean)&&changes.length>0;
 return{status:'exact-art',originalCount:r.count,appendedCount:t.count-r.count,changes,truncatedLike,warning:truncatedLike?'Compact layer values resemble a truncated 32-bit stream. Verify original IDs and native behaviour before explicitly approving a shared-bank repair.':changes.length?'Layer differences may be intentional. Review before changing a shared bank.':''};
}
// Nothing is mutated. The approved list is the actual review of exact old/new
// values, not a yes/no switch. Stale approvals and unreviewed indices refuse.
export function planNativeLayerBankRepair(target,reference,approvedChanges){
 const audit=auditNativeLayerBank(target,reference),t=bank(target);
 if(audit.status!=='exact-art'||!Array.isArray(approvedChanges)||!approvedChanges.length)throw Error('Choose exact reviewed layer differences before applying a bank repair.');
 const allowed=new Map(audit.changes.map(c=>[c.index,c])),seen=new Set(),attributes=target.attributes.slice(),v=view(attributes);
 for(const c of approvedChanges){const found=allowed.get(c?.index);if(!found||found.from!==c.from||found.to!==c.to||seen.has(c.index))throw Error('A reviewed layer difference is stale or duplicated. Re-open the bank audit.');seen.add(c.index);
  if(t.width===2)v.setUint16(c.index*2,(word(t.view,c.index,2)&0x0fff)|(c.to<<12),true);
  else v.setUint32(c.index*4,((word(t.view,c.index,4)&0x9fffffff)|(c.to<<29))>>>0,true);
 }
 return {attributes,changedIndices:[...seen],originalCount:audit.originalCount,appendedCount:audit.appendedCount};
}

// Donor BVD is a read-only reference; no source archive or art is retained.
import {parsePorymapBvd,encodePorymapBvd} from './decomp-project.js';
const unpack=b=>{const d=parsePorymapBvd(b);return {...d,attributeSize:d.family==='FRLG'?4:2};};
export function auditMetatileDonor(targetBytes,donorBytes,bank){
 const t=unpack(targetBytes),r=unpack(donorBytes);
 if(t.family!==bank.family||t.count!==bank.count||!equal(t.tiles,bank.tiles))throw Error('Target bank graphics changed. Restore the original tile words before comparing a donor.');
 const audit=auditNativeLayerBank(t,r),behaviors=[];
 if(audit.status==='exact-art'){
  const a=view(t.attributes),b=view(r.attributes),mask=w=>w===2?0xff:0x1ff,labels=new Map((bank.behaviorLabels||[]).map(x=>[x.value,x.name]));
  for(let i=0;i<r.count;i++){const from=word(a,i,t.attributeSize)&mask(t.attributeSize),to=word(b,i,r.attributeSize)&mask(r.attributeSize);if(from!==to)behaviors.push({index:i,from,to,targetName:labels.get(from)||null});}
 }
 return {...audit,targetFamily:t.family,donorFamily:r.family,targetCount:t.count,donorCount:r.count,owners:[...bank.owners],label:bank.label,globalStart:bank.idStart,behaviors,behaviorCaution:'Behavior IDs can have different meanings even in related engines. Differences are inspection only; this repair never changes behavior.'};
}
export function repairMetatileDonor(targetBytes,donorBytes,bank,approvedChanges){
 const t=unpack(targetBytes),r=unpack(donorBytes);
 const a=auditMetatileDonor(targetBytes,donorBytes,bank);
 if(a.status!=='exact-art')throw Error(a.reason);
 const p=planNativeLayerBankRepair(t,r,approvedChanges);
 return encodePorymapBvd(t.family,t.tiles,p.attributes);
}
