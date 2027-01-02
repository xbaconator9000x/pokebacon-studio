// Lossless quarter turns and mirrors for Asset Workshop artwork and the rules
// that belong to particular cells of it. Nothing is resampled.
import{resizeObjectRules}from'./movement-defaults.js';
export const ASSET_TRANSFORMS=['rotate-ccw','rotate-cw','mirror-x','mirror-y'];
const quarter=op=>op==='rotate-cw'||op==='rotate-ccw';
function place(x,y,w,h,op){
 if(op==='rotate-cw')return[h-1-y,x];
 if(op==='rotate-ccw')return[y,w-1-x];
 if(op==='mirror-x')return[w-1-x,y];
 if(op==='mirror-y')return[x,h-1-y];
 throw Error('Choose a rotation or mirror.');
}
export function transformGrid(values,w,h,op,stride=1){
 if(!ASSET_TRANSFORMS.includes(op)||!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||!Number.isInteger(stride)||stride<1||values.length!==w*h*stride)throw Error('The artwork grid has an invalid shape. Nothing was changed.');
 const width=quarter(op)?h:w,out=new values.constructor(values.length);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const[nx,ny]=place(x,y,w,h,op);for(let k=0;k<stride;k++)out[(ny*width+nx)*stride+k]=values[(y*w+x)*stride+k];}
 return out;
}
function requireCellGrid(grid,w,h,label){
 if(!Array.isArray(grid)||!Number.isInteger(w)||!Number.isInteger(h)||grid.length!==h||grid.some(row=>!Array.isArray(row)||row.length!==w))
  throw Error('This item’s '+label+' do not line up with whole tiles, so it cannot be turned safely. Nothing was changed.');
}
function cellGrid(grid,w,h,op,label){
 requireCellGrid(grid,w,h,label);
 const turned=transformGrid(grid.flat(),w,h,op),width=quarter(op)?h:w,height=quarter(op)?w:h;
 return Array.from({length:height},(_,y)=>turned.slice(y*width,(y+1)*width));
}
// "Base" and "footprint" rules mean "the bottom of the art". Only a left-right
// mirror keeps that true; any other turn needs the rule to be chosen again.
export function transformRules(rules,op){
 const{w,h}=rules,next=structuredClone(rules);let review=false;
 if(quarter(op)){next.w=h;next.h=w;}
 if(next.collisionMask)next.collisionMask=cellGrid(rules.collisionMask,w,h,op,'walking cells');
 if(next.renderMask)next.renderMask=cellGrid(rules.renderMask,w,h,op,'layer cells');
 const directional=['base','footprint','building'].includes(rules.collisionChoice);
 if(directional&&op!=='mirror-x'){review=true;delete next.collisionChoice;delete next.footprint;}
 else if(next.footprint){const f=rules.footprint;if(op==='mirror-x')next.footprint={...f,x:w-f.x-f.w};else{delete next.footprint;}}
 return{rules:next,review};
}

// Width/height edits are a separate logical resize. Preserve the original
// footprint/masks in their original coordinate system, resize exactly as the
// saved object would, then apply the lossless directional transform.
export function resizeThenTransformRules(base,w,h,op){
 if(!Number.isFinite(w)||!Number.isFinite(h)||w<0.25||h<0.25||w>128||h>128)throw Error('Choose valid template dimensions first. Nothing was changed.');
 const original={...base,w:base.w??w,h:base.h??h};
 if(original.collisionMask)requireCellGrid(original.collisionMask,original.w,original.h,'walking cells');
 if(original.renderMask)requireCellGrid(original.renderMask,original.w,original.h,'layer cells');
 if((original.collisionMask||original.renderMask)&&(!Number.isInteger(w)||!Number.isInteger(h)))throw Error('Walking and layer cells need whole tile dimensions. Nothing was changed.');
 const resized=original.w===w&&original.h===h?original:{...original,...resizeObjectRules(original,w,h),w,h};
 return transformRules(resized,op);
}
