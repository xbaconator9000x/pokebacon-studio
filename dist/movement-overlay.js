// Movement colours describe actual foreground coverage, not a native
// metatile's potential upper background plane. This module does not change
// movement, the renderer, native priority, collision, or export data.
export function opaqueRegionCache(readRegion,{limit=4096}={}){
 const images=new WeakMap();
 return(image,x,y,size)=>{if(!image)return false;let regions=images.get(image);if(!regions){regions=new Map();images.set(image,regions);}const key=[x,y,size].join(',');if(regions.has(key))return regions.get(key);const covered=Boolean(readRegion(image,x,y,size));if(regions.size>=limit)regions.clear();regions.set(key,covered);return covered;};
}
export function hasOpaquePixels(rgba){for(let i=3;i<rgba.length;i+=4)if(rgba[i]>0)return true;return false;}
// Objects, gates and reconstructed overlays may move/scale/flip artwork across
// cell boundaries. Mark their bounds once; complex cells are raster-sampled
// separately from the cached simple atlas regions.
export function complexCoverageIndex(map,limit=65536){
 const rects=[...(map.objects||[]),...(map.nativeAssemblies||[]).filter(a=>a.overlay),...(map.gates||[]).map(g=>({x:g.x,y:g.y-g.h+1,w:g.w,h:g.h}))];
 const bounds=rects.map(r=>({x0:Math.max(0,Math.floor(r.x)),y0:Math.max(0,Math.floor(r.y)),x1:Math.min(map.width,Math.ceil(r.x+r.w)),y1:Math.min(map.height,Math.ceil(r.y+r.h))}));
 if(bounds.reduce((n,b)=>n+Math.max(0,b.x1-b.x0)*Math.max(0,b.y1-b.y0),0)>limit)return(x,y)=>bounds.some(b=>x>=b.x0&&x<b.x1&&y>=b.y0&&y<b.y1);
 const cells=new Set();for(const b of bounds)for(let y=b.y0;y<b.y1;y++)for(let x=b.x0;x<b.x1;x++)cells.add(y*map.width+x);return(x,y)=>cells.has(y*map.width+x);
}
export function legacyForegroundObjectAt(o,x,y){
 if(x<o.x||y<o.y||x>=o.x+o.w||y>=o.y+o.h)return false;
 const rx=Math.floor(x-o.x),ry=Math.floor(y-o.y),role=o.renderMask?.[ry]?.[rx]||o.renderRole;if(role)return role==='foreground';
 if(o.collisionChoice==='behind')return true;
 if(o.collisionChoice==='mask'){const v=o.collisionMask?.[ry]?.[rx];return v===2||v!==null&&v!==undefined&&o.collisionMaskVersion!==2&&!!o.building&&v!==1&&ry<o.h-1;}
 const e=o.building?.entrance,door=e&&x===o.x+e.x&&y===o.y+e.y;if(door)return false;
 if(o.collisionChoice==='base')return y<Math.ceil(o.y+o.h)-1;
 if(o.collisionChoice==='footprint'){const f=o.footprint||{x:0,y:o.h-1,w:o.w,h:1};return !(x>=o.x+f.x&&x<o.x+f.x+f.w&&y>=o.y+f.y&&y<o.y+f.y+f.h);}
 return false;
}
export function foregroundCoverage(map,x,y,rule,{tileAlpha,complexAt,lockedComposite,legacyComposite,nativeUpperTile}){
 const i=y*map.width+x;
 if(rule.renderLocked){
  if(!rule.behind)return false;
  if(complexAt(x,y))return Boolean(lockedComposite(x,y));
  return ['details','objects','overhead'].some(k=>{const t=map.layers[k]?.[i];return t?.renderRole==='foreground'&&tileAlpha(t);});
 }
 if(complexAt(x,y)&&(rule.behind||rule.nativeForeground||map.layers.overhead?.[i]))return Boolean(legacyComposite(x,y,rule));
 const t=rule.nativeForeground?nativeUpperTile(i):null;return Boolean(t&&tileAlpha(t)||map.layers.overhead?.[i]&&tileAlpha(map.layers.overhead[i]));
}
