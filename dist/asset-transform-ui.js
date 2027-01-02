// What the Asset Workshop needs around asset-transform.js: turn every buffer
// together, and show the walking cells the saved item will really use.
import{transformGrid,resizeThenTransformRules}from'./asset-transform.js';
import{newMap}from'./model.js';
import{movementAt}from'./world-model.js';

export function transformAsset({image,mask,initial,initialMask,base,w,h},op){
 if(!Number.isFinite(w)||!Number.isFinite(h)||w<0.25||h<0.25||w>128||h>128)throw Error('Choose valid template dimensions first. Nothing was changed.');
 const{width,height}=image,turns=op.startsWith('rotate-'),size=turns?[height,width]:[width,height];
 // Rules are checked first so an unsafe item changes nothing.
 const moved=base&&!base.artworkOnly?resizeThenTransformRules(base,w,h,op):null;
 return{
  image:new ImageData(transformGrid(image.data,width,height,op,4),...size),
  mask:transformGrid(mask,width,height,op),initial:transformGrid(initial,width,height,op,4),initialMask:transformGrid(initialMask,width,height,op),
  base:moved?moved.rules:base,review:!!moved?.review,w:turns?h:w,h:turns?w:h,
 };
}
export function ruleRows(rules,w,h){
 const cols=Math.ceil(w),rows=Math.ceil(h);if(!(cols>0&&rows>0&&cols<=32&&rows<=32))return null;
 const map=newMap('Rule preview',Math.max(8,cols),Math.max(8,rows)),object={...rules,x:0,y:0,w,h};
 return Array.from({length:rows},(_,y)=>Array.from({length:cols},(_,x)=>{
  if(rules.collisionChoice==='mask'&&rules.collisionMask?.[y]?.[x]==null||!rules.collisionChoice||rules.collisionChoice==='keep')return'–';
  const cell=movementAt(map,x,y,{objects:[object]});return cell.collision?'■':cell.behind?'▲':'·';
 }).join(' '));
}
