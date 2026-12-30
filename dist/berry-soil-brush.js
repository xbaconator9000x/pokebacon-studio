import {inBounds,setTile} from './model.js';
import {movementAt,setMovement} from './world-model.js';
import {assertAssemblyEdit} from './native-assemblies.js';
import {gateLocal} from './gate-cells.js';

const TILE=16;
const bad=m=>{throw Error(m);};
export function berryStripSource(p,a){
 const sx=p.sx||0,sy=p.sy||0,w=p.sw||a?.width,h=p.sh||a?.height;
 if(!a||![sx,sy,w,h].every(Number.isInteger)||sx<0||sy<0||w<48||w>256||h!==32||w%16||sx+w>a.width||sy+h>a.height||p.flipX||p.flipY||p.w!==w/16||p.h!==2)bad('Choose a cleaned, unscaled horizontal 3–16 × 2 tile soil object with one cap tile at either end.');
 return{sx,sy,w,h,columns:w/16};
}
export function composeBerryStrip(src,plots,plotRow=0,rotation=0){
 if(!Number.isInteger(plots)||plots<1||plots>12||![0,1].includes(plotRow)||![0,90,180,270].includes(rotation))bad('Choose 1–12 plots, a planting row and an orientation.');
 if(!src||src.height!==32||src.width%16||src.width<48||src.width>256||src.data?.length!==src.width*32*4)bad('The soil image must be 3–16 × 2 tiles.');
 const opacity=(x,y)=>src.data[(y*src.width+x)*4+3];
 // A clean, rounded cap has transparent outside corners. Never guess a grass colour to erase.
 if([[0,0],[src.width-1,0],[0,31],[src.width-1,31]].some(([x,y])=>opacity(x,y)!==0))bad('Remove the surrounding grass using Edit object → Edit artwork / save item first. Rounded cap corners must be transparent.');
 const cols=src.width/16,middle=cols-2,w=(plots+2)*16,h=32,turn=rotation===90||rotation===270,dw=turn?h:w,dh=turn?w:h,out=new Uint8ClampedArray(dw*dh*4);
 const rotate=(x,y,W,H)=>rotation===90?[H-1-y,x]:rotation===180?[W-1-x,H-1-y]:rotation===270?[y,W-1-x]:[x,y];
 for(let x=0;x<w;x++)for(let y=0;y<h;y++){
   const c=Math.floor(x/16),sc=c===0?0:c===plots+1?cols-1:1+(c-1)%middle,at=(y*src.width+sc*16+x%16)*4,[dx,dy]=rotate(x,y,w,h);
   out.set(src.data.subarray(at,at+4),(dy*dw+dx)*4);
 }
 const cells=[];
 for(let i=0;i<plots;i++){
  const sourceCol=1+i%middle;
  if(!Array.from({length:256},(_,p)=>opacity(sourceCol*16+p%16,plotRow*16+(p>>4))).some(Boolean))bad('A selected planting tile has no soil artwork. Choose the other planting row.');
  const [x,y]=rotate(i+1,plotRow,plots+2,2);cells.push({x,y});
 }
 return{width:dw,height:dh,data:out,plots:cells};
}
// Drag endpoints identify the first and last planting cells. The cap at either
// end is outside that interval; selected planting row controls the orthogonal offset.
export function berryStripDrag(start,end,plotRow=0,rotation=0){
 if(![start?.x,start?.y,end?.x,end?.y].every(Number.isInteger)||![0,1].includes(plotRow)||![0,90,180,270].includes(rotation))bad('Invalid berry brush drag.');
 const vertical=rotation===90||rotation===270;
 const d=vertical?end.y-start.y:end.x-start.x;
 const plots=Math.min(12,Math.abs(d)+1),last=(vertical?start.y:start.x)+Math.sign(d)*(plots-1),low=Math.min(vertical?start.y:start.x,last);
 const orth=rotation===90||rotation===180?1-plotRow:plotRow;
 return vertical?{x:start.x-orth,y:low-1,plots,width:32,height:(plots+2)*16}:{x:low-1,y:start.y-orth,plots,width:(plots+2)*16,height:32};
}
export function validateBerryStripPlacement(project,map,x,y,plan){
 if(map.rom&&map.rom.engine!=='rse')bad('Native planting is unsupported for this game. Use ordinary decorative map artwork instead.');
 const w=plan.width/16,h=plan.height/16;
 if(!Number.isInteger(w)||!Number.isInteger(h)||!Array.isArray(plan.plots)||!plan.plots.length||!inBounds(map,x,y)||!inBounds(map,x+w-1,y+h-1))bad('The whole berry strip must fit on the map.');
 const keys=new Set(plan.plots.map(p=>p.x+','+p.y));
 if(keys.size!==plan.plots.length||plan.plots.some(p=>!Number.isInteger(p.x)||!Number.isInteger(p.y)||p.x<0||p.x>=w||p.y<0||p.y>=h))bad('Invalid planting footprint.');
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const X=x+i,Y=y+j,at=Y*map.width+X,r=movementAt(map,X,Y);
  assertAssemblyEdit(map,X,Y);
  if(r.collision||r.elevation!==3||![0,null].includes(r.behavior)||r.behind||map.layers.objects[at]||map.movement?.[at]&&map.movement[at].mode!=='walk'||map.objects.some(o=>X>=o.x&&Y>=o.y&&X<o.x+o.w&&Y<o.y+o.h)||map.markers.some(n=>n.x===X&&n.y===Y)||(map.gates||[]).some(g=>gateLocal(g,X,Y))||map.wallCells?.[at]||project.links.some(l=>[l.from,l.to].some(e=>e.mapId===map.id&&e.x===X&&e.y===Y)))bad('Choose clear ordinary ground. The strip would overwrite a rule, object, event, link, or non-ground tile at '+X+', '+Y+'.');
 }
 return{w,h};
}
export function stampBerryStrip(project,map,x,y,plan,asset){
 const {w,h}=validateBerryStripPlacement(project,map,x,y,plan);
 if(!asset?.id||asset.width!==plan.width||asset.height!==plan.height||asset.tileSize!==16||!asset.data)bad('The reviewed soil image is missing.');
 const existing=project.assets.find(a=>a.id===asset.id);if(existing&&(existing.data!==asset.data||existing.width!==asset.width||existing.height!==asset.height))bad('The soil artwork identity is already used by different pixels.');
 if(!existing){if(project.assets.length>=512)bad('This project already has 512 images. Remove unused assets first.');project.assets.push(asset);}
 // Do not create a placed object whose later movement would leave cell rules behind.
 // One reversible edit writes ordinary beneath-player object-layer tiles and exact plot rules.
 for(let j=0;j<h;j++)for(let i=0;i<w;i++)setTile(map,'objects',x+i,y+j,{a:asset.id,sx:i*16,sy:j*16,size:16,renderRole:'behind'});
 for(const p of plan.plots)setMovement(map,x+p.x,y+p.y,{mode:'berry',collision:1,elevation:3,behavior:0xa0,overrideObjects:true});
 return plan.plots.map(p=>({x:x+p.x,y:y+p.y}));
}
