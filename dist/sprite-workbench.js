import {validateTitleDesign} from './title-workshop-model.js';
import {validateMugshotTemplateCredit} from './community-mugshot-model.js';
// Indexed-pixel workbench data. Kept separate from engine-specific ROM adapters.
export const spriteId=()=>globalThis.crypto?.randomUUID?.()||'sprite-'+Date.now()+'-'+Math.random().toString(36).slice(2);
export const DEFAULT_PALETTE=['#000000','#202830','#506078','#98a8b8','#f8f8f8','#703838','#b85850','#f89078','#905828','#d89848','#f8d878','#386040','#60a060','#98d890','#4878b0','#88c8f0'];
export const VIEW_SIZES={front:[64,64,1],back:[64,64,1],icon:[32,32,2],overworld:[16,32,9],portrait:[64,64,1],mugshot:[64,64,5],follower:[32,32,6],title:[240,160,1]};
export const VIEW_NAMES={front:'Front',back:'Back',icon:'Menu icon',overworld:'Overworld',portrait:'Portrait',mugshot:'Dialogue mugshot',item:'Item icon',tile:'Tile / prop',follower:'Follower',title:'Title screen',animation:'Animation'};
export function studioData(project){return project.spriteStudio??={version:1,groups:[],palettes:[],drafts:{}};}
export function quantColour(hex){if(!/^#[0-9a-f]{6}$/i.test(hex))throw Error('Use a six-digit hex colour, such as #70a0d8.');return'#'+[1,3,5].map(i=>Math.round(Math.round(parseInt(hex.slice(i,i+2),16)*31/255)*255/31).toString(16).padStart(2,'0')).join('');}
export function validateAnimationSettings(a){
 if(!a||!['horizontal','vertical'].includes(a.layout)||!['loop','pingpong'].includes(a.playback)||!Number.isInteger(a.delay)||a.delay<40||a.delay>2000)throw Error('Animation needs a horizontal or vertical sheet, loop or ping-pong playback, and a 40–2000 ms delay.');
}
export function animationFrameOrder(count,playback='loop'){
 if(!Number.isInteger(count)||count<1||count>64||!['loop','pingpong'].includes(playback))throw Error('Animation needs 1–64 frames and a supported playback order.');
 const frames=Array.from({length:count},(_,i)=>i);
 return playback==='pingpong'?[...frames,...frames.slice(1,-1).reverse()]:frames;
}
export function makeSpriteGroup(name,{human=false,palette=DEFAULT_PALETTE,shiny=palette,tile=null,hns=false,title=false,animation=null,animationOptions={layout:'horizontal',playback:'loop',delay:180}}={}){
 if(animation){const [w,h,n]=animation;if(![w,h].every(v=>Number.isInteger(v)&&v>=8&&v<=128&&v%8===0)||!Number.isInteger(n)||n<1||n>64)throw Error('Animation frames must be 8–128 pixels in multiples of 8, with 1–64 frames.');validateAnimationSettings(animationOptions);}
 const roles=animation?['animation']:title?['title']:tile?['tile']:hns?['front','back','icon','follower']:human?['portrait','overworld']:['front','back','icon','overworld'];return{id:spriteId(),name:String(name||'New sprite group').slice(0,80),kind:animation?'animation':title?'title':tile?'tile':human?'character':'pokemon',...(animation?{animation:{...animationOptions}}:{}),normal:palette.map(quantColour),shiny:shiny.map(quantColour),views:Object.fromEntries(roles.map(role=>{const[w,h,count]=animation?animation:tile?[tile[0],tile[1],Math.max(1,Math.min(64,tile[2]|0||1))]:VIEW_SIZES[role];return[role,{width:w,height:h,frames:Array.from({length:count},()=>Array(w*h).fill(0))}];})),creature:{category:'new',parent:null,types:[1,1],stats:[50,50,50,50,50,50],abilities:[0,0,0],catchRate:45,baseExp:64,friendship:70,description:'',height:10,weight:100,learnset:[],evolutions:[],abilityDesigns:[]}};}
// Older groups inherit the shared palette until a view gets its own.
export function spriteViewPalette(g,role,shiny=false){
 const key=shiny?'shiny':'normal';
 return g.views?.[role]?.[key]??g[key];
}
export function setSpriteViewPalette(g,role,shiny,palette,{isolate=false}={}){
 const key=shiny?'shiny':'normal',v=g.views[role];
 if(g.portableSpecies&&shiny&&(isolate||spriteViewPalette(g,role,true).some((c,i)=>c!==palette[i]))&&!g.portableShinyRoles.includes(role))g.portableShinyRoles.push(role);
 if(g.portableSpecies)isolate=true;
 if(isolate||v[key]!==undefined)v[key]=[...palette];
 else g[key]=[...palette];
}
export function copyLayers(layers){return layers.map(l=>({...l,pixels:Array.from(l.pixels)}));}
export function mergeLayers(layers,size){const out=Array(size).fill(0),base=layers[0]?.pixels;for(const l of layers)if(l.visible!==false)for(let i=0;i<size;i++)if(l.pixels[i]&&(!l.clip||base?.[i]))out[i]=l.pixels[i];return out;}
export function drawPixelLine(pixels,width,height,a,b,colour,{size=1,mirror=false,clip=null,wrap=false}={}){let x=a.x,y=a.y,dx=Math.abs(b.x-x),dy=Math.abs(b.y-y),sx=x<b.x?1:-1,sy=y<b.y?1:-1,err=dx-dy;const dot=(xx,yy)=>{for(let y=yy-Math.floor((size-1)/2);y<yy+Math.ceil((size+1)/2);y++)for(let x=xx-Math.floor((size-1)/2);x<xx+Math.ceil((size+1)/2);x++){const px=wrap?((x%width)+width)%width:x,py=wrap?((y%height)+height)%height:y;if(px>=0&&py>=0&&px<width&&py<height&&(!clip||clip[py*width+px]))pixels[py*width+px]=colour;}};for(let i=0;i<width*height*2;i++){dot(x,y);if(mirror)dot(width-1-x,y);if(x===b.x&&y===b.y)break;const e=err*2;if(e>-dy){err-=dy;x+=sx;}if(e<dx){err+=dx;y+=sy;}}}
export function fillPixels(pixels,width,height,x,y,colour,clip=null){if(x<0||y<0||x>=width||y>=height)return;const from=pixels[y*width+x];if(from===colour)return;const todo=[y*width+x],seen=new Set();while(todo.length){const i=todo.pop();if(seen.has(i)||pixels[i]!==from||clip&&!clip[i])continue;seen.add(i);pixels[i]=colour;const x=i%width,y=Math.floor(i/width);if(x)todo.push(i-1);if(x<width-1)todo.push(i+1);if(y)todo.push(i-width);if(y<height-1)todo.push(i+width);}}
export function transformPixels(pixels,w,h,{flipX=false,flipY=false,dx=0,dy=0}={}){const out=Array(w*h).fill(0);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const xx=(flipX?w-1-x:x)+dx,yy=(flipY?h-1-y:y)+dy;if(xx>=0&&yy>=0&&xx<w&&yy<h)out[yy*w+xx]=pixels[y*w+x];}return out;}
export function nearestPixels(pixels,sw,sh,w,h){return Array.from({length:w*h},(_,i)=>pixels[Math.min(sh-1,Math.floor(Math.floor(i/w)*sh/h))*sw+Math.min(sw-1,Math.floor(i%w*sw/w))]);}
export function indexRGBA(rgba,palette,{extract=false}={}){let colours=palette.map(quantColour);if(extract){const histogram=new Map();for(let i=0;i<rgba.length;i+=4)if(rgba[i+3]>=128){const c=quantColour('#'+Array.from(rgba.slice(i,i+3),n=>n.toString(16).padStart(2,'0')).join(''));histogram.set(c,(histogram.get(c)||0)+1);}const chosen=[...histogram].sort((a,b)=>b[1]-a[1]).slice(0,15).map(([c])=>c);colours=['#000000',...chosen];while(colours.length<16)colours.push('#000000');}const rgb=colours.map(c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16))),cache=new Map();let mapped=0;const pixels=Array.from({length:rgba.length/4},(_,i)=>{if(rgba[i*4+3]<128)return 0;const k=rgba[i*4]+','+rgba[i*4+1]+','+rgba[i*4+2];if(cache.has(k))return cache.get(k);let best=1,distance=Infinity;for(let n=1;n<16;n++){const d=rgb[n].reduce((d,v,j)=>d+(v-rgba[i*4+j])**2,0);if(d<distance){best=n;distance=d;}}if(distance)mapped++;cache.set(k,best);return best;});return{pixels,palette:colours,mapped};}
export function paletteGPL(name,colours){return'GIMP Palette\nName: '+String(name).replace(/[\r\n]/g,' ')+'\nColumns: 8\n#\n'+colours.map((c,i)=>[1,3,5].map(k=>String(parseInt(c.slice(k,k+2),16)).padStart(3)).join(' ')+'\t'+(i===0?'Transparent':'Colour '+i)).join('\n')+'\n';}
export function readPaletteFile(text){if(text.startsWith('GIMP Palette')){const colors=text.split(/\r?\n/).filter(l=>/^\s*\d+\s+\d+\s+\d+/.test(l)).map(l=>'#'+l.trim().split(/\s+/).slice(0,3).map(n=>Math.min(255,+n).toString(16).padStart(2,'0')).join(''));if(colors.length!==16)throw Error('Use a 16-colour GIMP palette.');return{name:'Imported palette',normal:colors.map(quantColour)};}const v=JSON.parse(text),normal=v.normal||v.colours||v.palette;if(!Array.isArray(normal)||normal.length!==16)throw Error('Choose a saved 16-colour palette JSON or .gpl file.');return{name:String(v.name||'Imported palette').slice(0,80),normal:normal.map(quantColour),...(v.shiny?{shiny:(()=>{if(!Array.isArray(v.shiny)||v.shiny.length!==16)throw Error('A shiny palette needs 16 colours.');return v.shiny.map(quantColour);})()}:{})};}
export function validateSpriteStudio(project,assetIds=new Set()){const s=project.spriteStudio;if(s===undefined)return;if(!s||s.version!==1||!Array.isArray(s.groups)||s.groups.length>128||!Array.isArray(s.palettes)||s.palettes.length>256||!s.drafts||Array.isArray(s.drafts)||Object.keys(s.drafts).length>4096||JSON.stringify(s).length>32e6)throw Error('The sprite workspace is too large or invalid. Export groups separately.');const pal=p=>{if(!Array.isArray(p)||p.length!==16||p.some(c=>!/^#[a-f0-9]{6}$/i.test(c)))throw Error('A sprite palette needs 16 valid colours.');};const frame=(p,w,h)=>{if(!Array.isArray(p)||p.length!==w*h||p.some(n=>!Number.isInteger(n)||n<0||n>15))throw Error('A sprite frame has invalid palette indices.');};const dims=(w,h,title=false)=>{if(title&&w===240&&h===160)return;if(![w,h].every(n=>Number.isInteger(n)&&n>=8&&n<=128&&n%8===0))throw Error('Sprite dimensions must be multiples of 8, up to 128.');};const ids=new Set();for(const g of s.groups){if(typeof g.id!=='string'||ids.has(g.id)||typeof g.name!=='string'||g.name.length>80||!g.views||Object.keys(g.views).length>16)throw Error('A sprite group is invalid.');ids.add(g.id);if(g.kind==='animation'){if(Object.keys(g.views).length!==1||!g.views.animation||g.portableSpecies)throw Error('Animation group needs one animation view.');validateAnimationSettings(g.animation);}pal(g.normal);pal(g.shiny);if(g.views.mugshot&&(g.kind!=='character'||g.portableSpecies||g.views.mugshot.width!==64||g.views.mugshot.height!==64||g.views.mugshot.frames?.length!==5))throw Error('A dialogue mugshot needs five 64 × 64 expressions in a character group.');if(g.views.mugshot?.templateCredits!==undefined){const credits=g.views.mugshot.templateCredits;if(!Array.isArray(credits)||credits.length!==5)throw Error('Mugshot source credits must match the five expressions.');for(const credit of credits)validateMugshotTemplateCredit(credit);}for(const [role,v] of Object.entries(g.views)){dims(v.width,v.height,g.kind==='title'&&role==='title');if(g.kind==='title'&&(role!=='title'||v.width!==240||v.height!==160||v.frames.length!==1))throw Error('Title canvas must be a single 240 × 160 frame.');if(v.normal!==undefined)pal(v.normal);if(v.shiny!==undefined)pal(v.shiny);if(!Array.isArray(v.frames)||v.frames.length<1||v.frames.length>64)throw Error('A sprite view needs 1–64 frames.');for(const p of v.frames)frame(p,v.width,v.height);}}for(const p of s.palettes){pal(p.normal);if(p.shiny)pal(p.shiny);if(typeof p.name!=='string'||p.name.length>80)throw Error('A saved palette needs a name.');}for(const [key,d] of Object.entries(s.drafts)){const title=s.groups.some(g=>g.kind==='title'&&key===`custom:${g.id}:title:0`);dims(d.width,d.height,title);if(!Array.isArray(d.layers)||d.layers.length<1||d.layers.length>8)throw Error('A sprite draft needs 1–8 layers.');for(const l of d.layers){if(typeof l.name!=='string'||l.name.length>80)throw Error('A sprite layer needs a valid name.');frame(l.pixels,d.width,d.height);}if(d.reference){const ref=d.reference;if(!assetIds.has(ref.assetId))throw Error('A sprite tracing reference is missing.');if(![ref.x,ref.y,ref.w,ref.h,ref.opacity].every(Number.isFinite)||Math.abs(ref.x)>8192||Math.abs(ref.y)>8192||ref.w<=0||ref.h<=0||ref.w>8192||ref.h>8192||ref.opacity<0||ref.opacity>1||ref.visible!==undefined&&typeof ref.visible!=='boolean'||ref.onTop!==undefined&&typeof ref.onTop!=='boolean')throw Error('A sprite tracing reference has invalid geometry or opacity.');}}validateTitleDesign(s.titleDesign);if(s.comparison&&(!assetIds.has(s.comparison.assetId)||typeof s.comparison.name!=='string'||s.comparison.name.length>256||!Number.isFinite(s.comparison.zoom)||s.comparison.zoom<25||s.comparison.zoom>400||typeof s.comparison.visible!=='boolean'))throw Error('Invalid sprite comparison reference.');if(s.abilities!==undefined&&(!Array.isArray(s.abilities)||s.abilities.length>256))throw Error('Too many custom ability designs.');}

// Heart & Soul frame order, from pokemonHnS commit 751823a (sAnimTable_Following and sPicTable_Eevee):
// 32x32 frames; east is the west frame flipped. Asymmetric followers add two east frames at 6 and 7.
export const MUGSHOT_EXPRESSIONS=['Neutral','Happy','Angry','Sad','Surprised'];
export const FRAME_LABELS={mugshot:MUGSHOT_EXPRESSIONS,follower:['South, standing','South, step','North, standing','North, step','West, standing (east mirrors it)','West, step (east mirrors it)']};
export function checkHnSSet(group){
  const out=[];const need={front:1,back:1,icon:2,follower:6};
  for(const[role,count]of Object.entries(need)){
    const v=group.views?.[role];
    if(!v){out.push({role,fix:`Add a ${VIEW_NAMES[role]||role} view.`});continue;}
    const[w,h]=VIEW_SIZES[role];
    if(v.width!==w||v.height!==h)out.push({role,fix:`${VIEW_NAMES[role]||role} must be ${w}×${h}; this one is ${v.width}×${v.height}.`});
    if(v.frames.length<count)out.push({role,fix:`${VIEW_NAMES[role]||role} needs ${count} frame${count>1?'s':''}; it has ${v.frames.length}.`});
    v.frames.forEach((f,i)=>{if(!f.some(Boolean))out.push({role,frame:i,fix:`${VIEW_NAMES[role]||role} frame ${i+1}${FRAME_LABELS[role]?.[i]?' ('+FRAME_LABELS[role][i]+')':''} is empty.`});});
  }
  if((group.normal?.length||0)>16)out.push({role:'palette',fix:'The battle palette can hold at most 16 colours.'});
  if((group.shiny?.length||0)>16)out.push({role:'palette',fix:'The shiny palette can hold at most 16 colours.'});
  return out;
}

 // Split the decoded image without resizing or filtering. All poses share one
 // index-0-transparent, GBA-normalised palette. An opaque black stays visible.
 export function splitIndexedSpriteSheet(rgba,width,height,frameWidth,frameHeight,palette,order='row-major'){
  if(![frameWidth,frameHeight].every(n=>Number.isInteger(n)&&n>=8&&n<=128&&n%8===0)||!Number.isInteger(width)||!Number.isInteger(height)||width<=0||height<=0||width%frameWidth||height%frameHeight||rgba?.length!==width*height*4)throw Error('Choose exact frame dimensions (multiples of 8, up to 128) that divide the image.');
  const cols=width/frameWidth,rows=height/frameHeight,count=cols*rows;
  if(count<2||count>64)throw Error('Choose a sheet containing 2–64 complete frames.');
  if(!['row-major','column-major','reverse-row-major','reverse-column-major'].includes(order))throw Error('Choose a valid frame order.');
  const indexed=indexRGBA(rgba,palette,{extract:true}),frames=Array.from({length:count},(_,i)=>{const p=order.startsWith('reverse-')?count-1-i:i,f=order.endsWith('column-major')?(p%rows)*cols+Math.floor(p/rows):p;return Array.from({length:frameWidth*frameHeight},(_,i)=>indexed.pixels[(Math.floor(f/cols)*frameHeight+Math.floor(i/frameWidth))*width+(f%cols)*frameWidth+i%frameWidth]);});
  const distinct=new Set();for(let i=0;i<rgba.length;i+=4)if(rgba[i+3]>=128)distinct.add(quantColour('#'+Array.from(rgba.slice(i,i+3),n=>n.toString(16).padStart(2,'0')).join('')));
  return {width:frameWidth,height:frameHeight,frames,palette:indexed.palette,colourCount:distinct.size};
 }

 // Character menu exposes optional battle art without altering ordinary NPCs.
 export function ensureOptionalCharacterBack(project,id){
  const studio=project.spriteStudio,g=studio?.groups.find(g=>g.id===id);
  if(!g||g.kind!=='character'||g.portableSpecies)throw Error('Choose a custom character group.');
  if(g.views.back)return g.views.back;
  const [w,h,n]=VIEW_SIZES.back,back={width:w,height:h,frames:Array.from({length:n},()=>Array(w*h).fill(0))};
  const next={...g,views:{...g.views,back}},candidate={...project,spriteStudio:{...studio,groups:studio.groups.map(x=>x===g?next:x)}};
  validateSpriteStudio(candidate,new Set((project.assets||[]).map(a=>a.id)));g.views=next.views;return back;
 }

export function ensureOptionalCharacterMugshot(project,id){const studio=project.spriteStudio,g=studio?.groups.find(g=>g.id===id);if(!g||g.kind!=='character'||g.portableSpecies)throw Error('Choose a custom character group.');if(g.views.mugshot)return g.views.mugshot;const [width,height,count]=VIEW_SIZES.mugshot,view={width,height,frames:Array.from({length:count},()=>Array(width*height).fill(0)),normal:[...g.normal],shiny:[...g.normal]},next={...g,views:{...g.views,mugshot:view}};validateSpriteStudio({...project,spriteStudio:{...studio,groups:studio.groups.map(x=>x===g?next:x)}},new Set((project.assets||[]).map(x=>x.id)));g.views=next.views;return view;}
