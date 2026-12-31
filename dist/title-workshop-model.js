// Editor-only scene model; native acceptance is a separate, explicit step.
export const TITLE_WIDTH=240,TITLE_HEIGHT=160,TITLE_FPS=59.7275,INTRO_FPS=20;
const fit=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b;
const roles=['background','foreground','logo','subtitle','effect','text','press-start'];
const hex=/^[0-9a-f]*$/;
export const newTitleDesign=()=>({version:1,duration:600,layers:[],music:'',cues:[],introMode:'original',introFrames:[],introHold:1});
export function imageFromRGBA(rgba,w,h){
 if(!fit(w,1,240)||!fit(h,1,160)||rgba.length!==w*h*4)throw Error('Use artwork no larger than 240 × 160, at native pixel size.');
 const palette=[0],map=new Map(),pixels=[];
 for(let i=0;i<rgba.length;i+=4){const a=rgba[i+3];if(a!==0&&a!==255)throw Error('Use binary transparency, not semitransparent pixels.');
 if(!a){pixels.push('00');continue;}const c=(rgba[i]>>3)|((rgba[i+1]>>3)<<5)|((rgba[i+2]>>3)<<10);
 if(!map.has(c)){if(palette.length===256)throw Error('Artwork exceeds 255 visible GBA colours plus transparency. Reduce its palette explicitly.');map.set(c,palette.length);palette.push(c);}
 pixels.push(map.get(c).toString(16).padStart(2,'0'));}
 return {width:w,height:h,palette,pixels:pixels.join('')};
}
export function rgbaFromImage(a){const out=new Uint8ClampedArray(a.width*a.height*4);for(let i=0;i<a.width*a.height;i++){const ix=parseInt(a.pixels.slice(i*2,i*2+2),16),c=a.palette[ix];if(!ix)continue;out.set([Math.round((c&31)*255/31),Math.round((c>>5&31)*255/31),Math.round((c>>10&31)*255/31),255],i*4);}return out;}
// A logo bake uses the native canvas and one selected static text layer. The
// input image remains untouched until the separately reviewed result is applied.
export function bakeTitleLogoRGBA(base,rect,mask,colour){
 const length=TITLE_WIDTH*TITLE_HEIGHT*4;
 if(!(base instanceof Uint8Array||base instanceof Uint8ClampedArray)||base.length!==length||!(mask instanceof Uint8Array||mask instanceof Uint8ClampedArray)||mask.length!==length)throw Error('Use two native 240 × 160 canvases.');
 if(!Array.isArray(rect)||rect.length!==4||!rect.every(Number.isInteger)||!/^#[0-9a-f]{6}$/i.test(colour))throw Error('Invalid logo erase area or text colour.');
 const [x,y,w,h]=rect;if(x<0||y<0||w<0||h<0||x+w>TITLE_WIDTH||y+h>TITLE_HEIGHT||(w===0)!==(h===0))throw Error('Keep the optional erase area inside the title canvas, or set both dimensions to zero.');
 const out=new Uint8ClampedArray(base);for(let i=3;i<out.length;i+=4)if(out[i]!==0&&out[i]!==255)throw Error('Use binary transparency in the source logo.');
 if(w)for(let py=y;py<y+h;py++)out.fill(0,(py*TITLE_WIDTH+x)*4,(py*TITLE_WIDTH+x+w)*4);
 const rgb=[1,3,5].map(i=>parseInt(colour.slice(i,i+2),16));let pixels=0;
 for(let i=0;i<mask.length;i+=4)if(mask[i+3]>=128){out.set([...rgb,255],i);pixels++;}
 if(!pixels)throw Error('Text has no visible pixels inside the canvas.');
 return out;
}
function validateImage(a){if(!a||!fit(a.width,1,240)||!fit(a.height,1,160)||!Array.isArray(a.palette)||!fit(a.palette.length,1,256)||a.palette.some(c=>!fit(c,0,32767))||a.palette[0]!==0||typeof a.pixels!=='string'||a.pixels.length!==a.width*a.height*2||!hex.test(a.pixels))throw Error('Invalid indexed artwork.');for(let i=0;i<a.pixels.length;i+=2)if(parseInt(a.pixels.slice(i,i+2),16)>=a.palette.length)throw Error('Image references a missing colour.');}
export function validateTitleDesign(d){
 if(d===undefined)return;
 if(!d||d.version!==1||!fit(d.duration,1,3600)||!Array.isArray(d.layers)||d.layers.length>24||!Array.isArray(d.cues)||d.cues.length>32||typeof d.music!=='string'||d.music.length>160||!['original','disabled','frames','pack'].includes(d.introMode)||!Array.isArray(d.introFrames)||d.introFrames.length>128||!fit(d.introHold,1,120)||d.introFrames.length*d.introHold>540||JSON.stringify(d).length>12e6)throw Error('Title workshop design exceeds its bounds or is invalid.');
 for(const l of d.layers){if(!roles.includes(l.role)||typeof l.name!=='string'||l.name.length>80||typeof l.visible!=='boolean'||![l.x,l.y,l.endX,l.endY].every(n=>fit(n,-240,240))||!fit(l.start,0,d.duration-1)||!fit(l.end,l.start+1,d.duration)||!fit(l.blink,0,600)||!fit(l.hold,1,600)||typeof l.text!=='string'||l.text.length>80||!/^#[0-9a-f]{6}$/i.test(l.colour)||!Array.isArray(l.frames)||l.frames.length>32)throw Error('Invalid title layer or timing.');for(const a of l.frames)validateImage(a);}
 for(const c of d.cues)if(!fit(c.frame,0,d.duration-1)||!['cry','sound','music'].includes(c.kind)||typeof c.symbol!=='string'||c.symbol.length>160)throw Error('Invalid audio cue.');
 for(const a of d.introFrames){validateImage(a);if(a.width!==240||a.height!==160)throw Error('Intro frames must be 240 × 160.');}
}
export function newTitleLayer(role,duration){return {role,name:role==='press-start'?'Press Start':role,visible:true,x:0,y:0,endX:0,endY:0,start:0,end:duration,blink:role==='press-start'?30:0,hold:8,text:role==='press-start'?'PRESS START':'',colour:'#ffffff',frames:[]};}
export function layerAt(l,frame){if(!l.visible||frame<l.start||frame>=l.end||(l.blink&&Math.floor((frame-l.start)/l.blink)%2))return null;const t=(frame-l.start)/Math.max(1,l.end-l.start-1);return {x:Math.round(l.x+(l.endX-l.x)*t),y:Math.round(l.y+(l.endY-l.y)*t),image:l.frames.length?l.frames[Math.floor((frame-l.start)/l.hold)%l.frames.length]:null};}
// Full-screen frame converter for the existing reviewed native opening renderer.
// No quantisation beyond GBA BGR555, no dithering, no frame interpolation.
export function encodeIntroFrame(a){
 validateImage(a);if(a.width!==240||a.height!==160)throw Error('Intro frames must be 240 × 160.');
 const src=rgbaFromImage(a),pal=[32767],lookup=new Map([[32767,0]]),idx=new Uint8Array(38400);
 for(let i=0;i<idx.length;i++){const j=i*4,c=src[j+3]===0?32767:(src[j]>>3)|((src[j+1]>>3)<<5)|((src[j+2]>>3)<<10);if(!lookup.has(c)){if(pal.length===241)pal.push(0);if(pal.length>=256)throw Error('Intro exceeds 255 usable colours; index 241 is reserved.');lookup.set(c,pal.length);pal.push(c);}idx[i]=lookup.get(c);}
 const bpp=pal.length<=16?4:8,unit=bpp===4?32:64,tiles=[new Uint8Array(unit)],keys=new Map([[tiles[0].join(','),0]]),map=new Uint8Array(2048),view=new DataView(map.buffer);
 for(let y=0;y<20;y++)for(let x=0;x<30;x++){const t=new Uint8Array(64);for(let j=0;j<8;j++)t.set(idx.subarray((y*8+j)*240+x*8,(y*8+j)*240+x*8+8),j*8);const packed=bpp===4?Uint8Array.from({length:32},(_,i)=>t[i*2]|t[i*2+1]<<4):t,k=packed.join(',');if(!keys.has(k)){if((tiles.length+1)*unit>16384)throw Error('Intro frame exceeds 16 KiB tile budget; simplify repeating artwork.');keys.set(k,tiles.length);tiles.push(packed);}view.setUint16((y*32+x)*2,keys.get(k),true);}
 const tileBytes=new Uint8Array(tiles.length*unit),palette=new Uint8Array(bpp===4?32:512),pv=new DataView(palette.buffer);tiles.forEach((t,i)=>tileBytes.set(t,i*unit));pal.forEach((c,i)=>pv.setUint16(i*2,c,true));return {bpp,tileBytes,palette,map};
}
export function introPackFiles(d){
 validateTitleDesign(d);if(!['frames','disabled'].includes(d.introMode))throw Error('Choose custom frames or skip candidate.');
 const unique=[],assets=[],frames=[],files=new Map();let bytes=0;
 const input=d.introMode==='disabled'?[null]:d.introFrames;if(!input.length)throw Error('Import at least one intro frame.');
 for(const a of input){let ops=[];if(a){const key=JSON.stringify(a);let at=unique.indexOf(key);if(at<0){at=unique.length;unique.push(key);const v=encodeIntroFrame(a),id='Frame'+at,tiles=id+'.'+v.bpp+'bpp',pal=id+'.gbapal',map=id+'.map';bytes+=v.tileBytes.length+v.palette.length+v.map.length;if(bytes>512*1024)throw Error('Intro exceeds 512 KiB graphics budget. Reuse frames or simplify art.');files.set(tiles,v.tileBytes);files.set(pal,v.palette);files.set(map,v.map);assets.push({id,kind:'bg',width:240,height:160,tiles,pal,map,...(v.bpp===8?{bpp:8}:{})});}ops=[['Frame'+at,0,0,0]];}
 for(let i=0;i<(d.introMode==='disabled'?1:d.introHold);i++)frames.push({bars:false,matte:32767,outside:32767,ops});}
 files.set('storyboard.json',new TextEncoder().encode(JSON.stringify({version:2,assets,frames})));return {files,count:frames.length};
}
