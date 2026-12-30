// Sparse campaign map table reader. A blank *bank's contents* are not the
// end of the map-group pointer table. Do not guess through unknown pointers.
// Require contiguous, ascending bank arrays with exact bounded boundaries and
// a complete sentinel/header-only census through the original table address.
const EMPTY=new Set([0,0xffffffff,0xf7f7f7f7]);
export function recoverSparseMapGroupTable(reader,seed,maxGroups=256){
 const start=seed?.start,initial=seed?.banks;
 if(!Number.isInteger(start)||start<0||!Array.isArray(initial)||initial.length<3||initial.length>=maxGroups)return null;
 const banks=[];
 for(let i=0;i<maxGroups&&reader.valid(start+i*4,4);i++){
  const p=reader.ptr(start+i*4),prev=banks.at(-1);
  if(!Number.isInteger(p)||p<0||p>=start||p%4||prev!==undefined&&(p<=prev||p-prev>256*4))break;
  banks.push(p);
 }
 if(banks.length<=initial.length||initial.some((p,i)=>banks[i]!==p))return null;
 const maps=[],blank=[],populated=[];
 for(let b=0;b<banks.length;b++){
  const begin=banks[b],end=banks[b+1]??start,slots=(end-begin)/4;
  if(!Number.isInteger(slots)||slots<1||slots>256||!reader.valid(begin,slots*4))return null;
  let count=0;
  for(let id=0;id<slots;id++){
   const at=begin+id*4,v=reader.u32(at),h=reader.headers.get(reader.ptr(at));
   if(h){maps.push({...h,bank:b,index:id,key:b+'.'+id});count++;}
   else if(!EMPTY.has(v))return null;
  }
  if(count)populated.push(b);else blank.push(b);
 }
 // Only choose an extension with actual omitted banks and at least three
 // recovered populated groups after that gap. Ordinary dense discovery stays
 // unchanged; a random short run or unknown bank is not a confidence boost.
 if(!blank.some(b=>b>=initial.length&&populated.filter(p=>p>b).length>=3))return null;
 return {start,banks,maps,blank,populated,score:maps.length+populated.length*5,sparse:true};
}
