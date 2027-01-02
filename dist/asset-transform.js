// Lossless quarter turns and mirrors for Asset Workshop artwork and the rules
// that belong to particular cells of it. Nothing is resampled.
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
 const width=quarter(op)?h:w,out=new values.constructor(values.length);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const[nx,ny]=place(x,y,w,h,op);for(let k=0;k<stride;k++)out[(ny*width+nx)*stride+k]=values[(y*w+x)*stride+k];}
 return out;
}
function cellGrid(grid,w,h,op,label){
 if(!Number.isInteger(w)||!Number.isInteger(h)||grid.length!==h||grid.some(row=>!Array.isArray(row)||row.length!==w))
  throw Error('This item’s '+label+' do not line up with whole tiles, so it cannot be turned safely. Nothing was changed.');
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
