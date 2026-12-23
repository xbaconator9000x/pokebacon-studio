// Temporary editor selections operate on the active indexed-pixel layer only.
// No additional colours, project schema fields, or game-layer formats are used.
const integer=(n)=>Number.isInteger(n);
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
function checkedRect(r,w,h){if(!r||![r.x,r.y,r.w,r.h,w,h].every(integer)||r.w<1||r.h<1||r.x<0||r.y<0||r.x+r.w>w||r.y+r.h>h)throw Error('Selection is outside the sprite frame.');return r;}
export function rectangleFromPoints(a,b,w,h){const x1=clamp(a.x,0,w-1),x2=clamp(b.x,0,w-1),y1=clamp(a.y,0,h-1),y2=clamp(b.y,0,h-1);return{x:Math.min(x1,x2),y:Math.min(y1,y2),w:Math.abs(x2-x1)+1,h:Math.abs(y2-y1)+1};}
export function selectionContains(r,p){return !!r&&p.x>=r.x&&p.x<r.x+r.w&&p.y>=r.y&&p.y<r.y+r.h;}
export function extractSelectedPixels(pixels,w,h,r){checkedRect(r,w,h);return Array.from({length:r.w*r.h},(_,i)=>pixels[(r.y+Math.floor(i/r.w))*w+r.x+i%r.w]);}
export function clearSelectedPixels(pixels,w,h,r,{clip=null}={}){checkedRect(r,w,h);const out=Array.from(pixels);for(let y=0;y<r.h;y++)for(let x=0;x<r.w;x++){const i=(r.y+y)*w+r.x+x;if(!clip||clip[i])out[i]=0;}return out;}
// Clipboard indices are retained for identical palettes, otherwise remap only
// exact existing RGB matches. Index zero stays transparent even if RGB matches.
export function remapClipboard(clipboard,palette){
 if(!clipboard||!Array.isArray(clipboard.pixels)||!Array.isArray(clipboard.palette)||clipboard.palette.length!==16||!Array.isArray(palette)||palette.length!==16||![clipboard.w,clipboard.h].every(integer)||clipboard.w<1||clipboard.h<1||clipboard.pixels.length!==clipboard.w*clipboard.h||clipboard.pixels.some(n=>!integer(n)||n<0||n>=16))throw Error('Copy pixels first.');
 if(clipboard.palette.every((c,i)=>c===palette[i]))return Array.from(clipboard.pixels);
 const mapped=[0];for(const n of new Set(clipboard.pixels)){if(!n)continue;const colour=clipboard.palette[n].toLowerCase(),dest=palette.findIndex((c,i)=>i>0&&c.toLowerCase()===colour);if(dest<1)throw Error('This layer does not have all copied colours. Choose or add matching existing palette colours first.');mapped[n]=dest;}
 return clipboard.pixels.map(n=>mapped[n]);
}
function stamp(pixels,w,h,r,samples,{clip=null,replaceTransparent=false}={}){
 checkedRect(r,w,h);if(samples.length!==r.w*r.h)throw Error('Copied pixels are incomplete.');
 // Validate all opaque destination pixels before changing anything. Do not
 // silently lose part of a clipped selection at the silhouette boundary.
 if(clip)for(let y=0;y<r.h;y++)for(let x=0;x<r.w;x++)if(samples[y*r.w+x]&&!clip[(r.y+y)*w+r.x+x])throw Error('The selection would move outside this clipped layer. Unlock clipping or choose another position.');
 const out=Array.from(pixels);for(let y=0;y<r.h;y++)for(let x=0;x<r.w;x++){const i=(r.y+y)*w+r.x+x,n=samples[y*r.w+x];if((n||replaceTransparent)&&(!clip||clip[i]))out[i]=n;}return out;
}
export function placeClipboard(pixels,w,h,clipboard,palette,point,options={}){
 if(clipboard.w>w||clipboard.h>h)throw Error('Copied area is larger than this frame. Select a smaller area first.');
 const r={x:clamp(point.x,0,w-clipboard.w),y:clamp(point.y,0,h-clipboard.h),w:clipboard.w,h:clipboard.h};
 return{selection:r,pixels:stamp(pixels,w,h,r,remapClipboard(clipboard,palette),options)};
}
export function moveSelectedPixels(pixels,w,h,r,{dx=0,dy=0,flipX=false,flipY=false,clip=null}={}){
 checkedRect(r,w,h);const target={...r,x:clamp(r.x+dx,0,w-r.w),y:clamp(r.y+dy,0,h-r.h)};
 if(target.x===r.x&&target.y===r.y&&!flipX&&!flipY)return{selection:target,pixels:Array.from(pixels)};
 const source=extractSelectedPixels(pixels,w,h,r),shaped=Array.from({length:source.length},(_,i)=>{const x=i%r.w,y=Math.floor(i/r.w);return source[(flipY?r.h-1-y:y)*r.w+(flipX?r.w-1-x:x)];});
 const cleared=clearSelectedPixels(pixels,w,h,r,{clip});
 return{selection:target,pixels:stamp(cleared,w,h,target,shaped,{clip})};
}
