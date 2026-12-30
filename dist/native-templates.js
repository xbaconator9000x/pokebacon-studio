// Map templates built from the tiles of the loaded ROM.
// The generator never guesses metatile numbers. It reads the real maps that use
// the chosen tileset, learns the floor, the wall edge for every neighbour shape,
// loose rocks, water and the exit tile, then builds a new map of any size from
// those same tiles. Every tile used is one the original game already uses.
import{newMap,newProject}from'./model.js';import{importRomMaps}from'./rom-import.js';import{nativeRenderTile}from'./render-intent.js';import{addFieldObject}from'./field-model.js';

export const TEMPLATE_TYPES=Object.freeze([
 {id:'cave',label:'Cave',romType:4,recipes:['room','tunnel'],boulders:true,flash:true,help:'Walled cave room or winding tunnel with an exit. Choose Mt. Moon, Rock Tunnel, Victory Road, Diglett’s Cave or any other cave style.'},
 {id:'cave-outside',label:'Cave entrance (outside)',romType:3,recipes:['mouth'],help:'An outdoor area with a rock face and a cave opening in it. Use this for the outside of a new cave.'},
 {id:'route',label:'Route',romType:3,recipes:['open','corridor'],help:'An open outdoor area with a walled edge and exits.'},
 {id:'forest',label:'Forest',romType:3,recipes:['open','corridor'],help:'Same as a route. Pick a forest tileset (Viridian Forest, Petalburg Woods) for the trees.'},
 {id:'town',label:'Town',romType:1,recipes:['open'],help:'A blank town area to place buildings on.'},
 {id:'city',label:'City',romType:2,recipes:['open'],help:'A blank city area to place buildings on.'},
 {id:'island',label:'Island',romType:3,recipes:['island'],help:'Land in the middle of water. Choose a sea or island tileset.'},
 {id:'ocean',label:'Ocean route',romType:6,recipes:['island','open'],help:'Open water with a patch of land.'},
 {id:'underwater',label:'Underwater',romType:5,recipes:['island','open'],help:'A seabed area.'},
 {id:'room',label:'Indoor room',romType:8,recipes:['room'],help:'A plain walled room using an indoor tileset.'}
]);
export const RECIPE_NAMES=Object.freeze({room:'Room (walled box with an exit)',tunnel:'Tunnel (winding passage)',mouth:'Rock face with an opening',open:'Open area',corridor:'Path through walls',island:'Land in water'});
const BITS=[[0,-1,1],[1,0,2],[0,1,4],[-1,0,8],[1,-1,16],[1,1,32],[-1,1,64],[-1,-1,128]];
const popcount=v=>{let n=0;while(v){n+=v&1;v>>=1;}return n;};
const dist=(a,b)=>{const d=a^b;return popcount(d&15)*4+popcount(d&240);};
const bump=(m,k,v)=>{let e=m.get(k);if(!e)m.set(k,e=new Map());e.set(v,(e.get(v)||0)+1);};
const top=(m,filter=()=>true)=>{let best=null,n=-1;if(m)for(const[k,c]of m)if(filter(k)&&(c>n||c===n&&k<best)){best=k;n=c;}return best;};
const blocked=w=>((w>>>10)&3)!==0;

// Group the ROM's maps by tileset pair so each cave or route style is one entry.
export function listStyles(reader,type){
 const groups=new Map();
 for(const m of reader.maps){if(!m.layout||!(m.layout.width>0)||!(m.layout.height>0))continue;let key;try{key=reader.pairKey(m);}catch{continue;}let g=groups.get(key);if(!g)groups.set(key,g={key,maps:[],types:new Map()});g.maps.push(m);g.types.set(m.type,(g.types.get(m.type)||0)+1);}
 const list=[...groups.values()].map(g=>{const matching=type==null?g.maps.length:g.types.get(type)||0;return{key:g.key,maps:g.maps,matching,label:g.maps.slice(0,3).map(m=>m.label||m.name||m.key).join(', ')+(g.maps.length>3?' + '+(g.maps.length-3)+' more':''),count:g.maps.length};});
 const exact=list.filter(s=>s.matching>0).sort((a,b)=>b.matching-a.matching||b.count-a.count);
 return{styles:exact.length?exact:list.sort((a,b)=>b.count-a.count),exact:exact.length>0};
}

// Pure learner. maps: [{width,height,words:Uint16Array|number[],warps:[{x,y}]}], attrs: metatile attribute array.
export function learnStyle(maps,attrs=[],{engine='frlg',strictCave=false}={}){
 const walls=new Map(),edges=new Map(),floors=new Map(),solid=new Map(),words=new Map(),warps=new Map(),water=new Map(),rocks=new Map(),directionalWarps=new Map(),directionalWords=new Map(),walkWords=new Map(),wallWords=new Map(),collisionKinds=new Map(),behaviorMask=engine==='frlg'?511:255;
 const isWater=id=>(attrs[id]&behaviorMask)===16,behavior=id=>attrs[id]&behaviorMask;
 // Both reviewed Gen III attribute engines use these four directional exits.
 // Learn them only from declared donor map warps, not guessed tile IDs.
 const sideFor=new Map([[0x62,'east'],[0x63,'west'],[0x64,'north'],[0x65,'south']]);
 const neutral=id=>Number.isInteger(attrs[id])&&[0,8,0x0b].includes(behavior(id));
 for(const m of maps){
  const{width:W,height:H,words:w}=m,open=(x,y)=>x>=0&&y>=0&&x<W&&y<H&&!blocked(w[y*W+x]);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
   const word=w[y*W+x],id=word&1023;let mask=0;for(const[dx,dy,bit]of BITS)if(open(x+dx,y+dy))mask|=bit;bump(words,id,word);if(strictCave)collisionKinds.set(id,(collisionKinds.get(id)||0)|(blocked(word)?2:1));
   // Stair and warp aprons often use neutral art. Do not recycle them as
   // decorative cave floor/edge pieces; they need their original event.
   if(strictCave&&(!neutral(id)||(m.warps||[]).some(p=>Math.abs(p.x-x)<=2&&Math.abs(p.y-y)<=2)))continue;
   if(strictCave)bump(blocked(word)?wallWords:walkWords,id,word);
   if(blocked(word)){bump(walls,mask,id);if(mask===0)bump(solid,0,id);if(mask===255)bump(rocks,0,id);}
   else{if(isWater(id))bump(water,0,id);else bump(floors,0,id);let bm=0;for(const[dx,dy,bit]of BITS){const nx=x+dx,ny=y+dy;if(nx>=0&&ny>=0&&nx<W&&ny<H&&blocked(w[ny*W+nx]))bm|=bit;}if(bm)bump(edges,bm,id);}
  }
  for(const p of m.warps||[]){if(p.x>=0&&p.y>=0&&p.x<W&&p.y<H){const word=w[p.y*W+p.x],id=word&1023,side=sideFor.get(behavior(id));if(!blocked(word)){bump(warps,0,id);if(strictCave&&Number.isInteger(attrs[id])&&side){bump(directionalWarps,side,id);bump(directionalWords,id,word);}}}}
 }
 const floor=top(floors.get(0),id=>!strictCave||collisionKinds.get(id)===1),dominant=id=>top(words.get(id));
 const style={floor,floorWord:floor==null?null:(strictCave?top(walkWords.get(floor)):dominant(floor)),wallMasks:new Map(),edgeMasks:new Map(),solid:top(solid.get(0)),rock:top(rocks.get(0)),water:top(water.get(0)),warp:null,exitBySide:new Map(),strictCave,exitWord:id=>top(directionalWords.get(id)),walkWord:id=>top(walkWords.get(id)),wallWord:id=>top(wallWords.get(id)),wordFor:id=>dominant(id),attrs};
 for(const[side,m]of directionalWarps)style.exitBySide.set(side,top(m));
 for(const[mask,m]of walls)style.wallMasks.set(mask,top(m));
 for(const[mask,m]of edges)style.edgeMasks.set(mask,top(m,id=>id!==floor&&(!strictCave||collisionKinds.get(id)===1&&m.get(id)>=2&&behavior(id)===behavior(floor))));
 const warpId=top(warps.get(0),id=>id!==floor);style.warp=warpId;
 if(style.solid==null)style.solid=style.wallMasks.get(0)??top(walls.get(0))??null;
 return style;
}
export function wallTile(style,mask){
 if(style.wallMasks.has(mask))return style.wallMasks.get(mask);
 let best=null,d=1e9;for(const[m,id]of style.wallMasks){const v=dist(m,mask);if(v<d||v===d&&m<best){d=v;best=m;}}
 return best==null?style.solid:style.wallMasks.get(best);
}
function rng(seed){return()=>{seed|=0;seed=seed+0x6d2b79f5|0;let x=Math.imul(seed^seed>>>15,1|seed);x^=x+Math.imul(x^x>>>7,61|x);return((x^x>>>14)>>>0)/4294967296;};}

// Layout: returns a grid of 'o' (open), 'x' (blocked), 'w' (water), 'e' (exit) plus decoration points.
export function planLayout(recipe,width,height,{seed=1,rocks=true,boulders=0,side='south'}={}){
 if(!['south','north','east','west'].includes(side))throw Error('Choose an exit side.');
 if(side!=='south'&&['room','tunnel','corridor','open'].includes(recipe)){const swap=side==='east'||side==='west',base=planLayout(recipe,swap?height:width,swap?width:height,{seed,rocks,boulders});return orient(base,side);}
 const W=width,H=height,g=Array.from({length:H},()=>Array(W).fill('x')),rand=rng(seed),exits=[];
 const t=2,cx=Math.floor(W/2);
 const carve=(x,y)=>{if(x>=0&&y>=0&&x<W&&y<H)g[y][x]='o';};
 if(W<6||H<6)throw Error('Use at least 6 × 6 tiles for a map template.');
 if(recipe==='room'||recipe==='mouth'||recipe==='open'||recipe==='corridor'){
  const ring=recipe==='open'?1:t,topRing=recipe==='room'?t+1:recipe==='mouth'?3:ring;
  if(recipe==='room'||recipe==='open'||recipe==='mouth')for(let y=topRing;y<H-ring;y++)for(let x=ring;x<W-ring;x++)g[y][x]='o';
  if(recipe==='mouth'){for(let y=0;y<3;y++)for(let x=0;x<W;x++)g[y][x]='x';for(let y=3;y<H;y++)for(let x=0;x<W;x++)g[y][x]='o';const x=cx;g[2][x]='e';exits.push({x,y:2,side:'cave'});for(let x2=0;x2<W;x2++)g[H-1][x2]='o';}
  else if(recipe==='corridor'){const w=Math.max(3,Math.min(5,Math.floor(W/4)));let x=cx;for(let y=H-1;y>=0;y--){if(y%4===0&&y>0&&y<H-1){const step=Math.floor(rand()*5)-2;x=Math.max(1+Math.floor(w/2),Math.min(W-2-Math.floor(w/2),x+step));}for(let d=-Math.floor(w/2);d<=Math.floor(w/2);d++)carve(x+d,y);}for(let i=0;i<W;i++){if(g[H-1][i]==='o'){exits.push({x:i,y:H-1,side:'south'});break;}}}
  else if(recipe==='room'){g[H-1][cx]='e';g[H-2][cx]='o';for(let y=H-ring;y<H-1;y++)g[y][cx]='o';exits.push({x:cx,y:H-1,side:'south'});}
  else {for(const x of[cx-1,cx,cx+1])for(const y of[0,H-1])g[y][x]='o';exits.push({x:cx,y:H-1,side:'south'},{x:cx,y:0,side:'north'});}
 }else if(recipe==='tunnel'){
  let x=cx,w=Math.max(2,Math.min(3,Math.floor(W/6)));for(let y=H-1;y>=t;y--){if(y<H-3&&y%3===0){x+=Math.floor(rand()*3)-1;}x=Math.max(t+1,Math.min(W-t-2,x));for(let d=0;d<w;d++)carve(x+d-(w>>1),y);}
  const chamber=Math.min(H-4,4);for(let y=t;y<t+chamber;y++)for(let xx=Math.max(1,x-2);xx<=Math.min(W-2,x+2);xx++)carve(xx,y);
  g[H-1][x]='e';exits.push({x,y:H-1,side:'south'});
 }else if(recipe==='island'){
  for(let y=0;y<H;y++)for(let x=0;x<W;x++)g[y][x]='w';
  const rx=Math.max(2,Math.floor(W/2)-2),ry=Math.max(2,Math.floor(H/2)-2);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const dx=(x-(W-1)/2)/rx,dy=(y-(H-1)/2)/ry;if(dx*dx+dy*dy<=1)g[y][x]='o';}
 }else throw Error('Unknown map recipe.');
 const free=[];for(let y=0;y<H;y++)for(let x=0;x<W;x++){if(g[y][x]!=='o')continue;let ok=true;for(const[dx,dy]of BITS.map(b=>b))if(!(x+dx>=0&&y+dy>=0&&x+dx<W&&y+dy<H&&g[y+dy][x+dx]==='o'))ok=false;if(!ok)continue;if(exits.some(e=>Math.abs(e.x-x)<=1&&Math.abs(e.y-y)<=3))continue;free.push({x,y});}
 const picks=[],take=n=>{for(let i=0;i<n&&free.length;i++){const k=Math.floor(rand()*free.length),p=free.splice(k,1)[0];picks.push(p);for(let j=free.length-1;j>=0;j--)if(Math.abs(free[j].x-p.x)<=1&&Math.abs(free[j].y-p.y)<=1)free.splice(j,1);}};
 const area=g.flat().filter(c=>c==='o').length,nrocks=rocks?Math.min(6,Math.floor(area/40)):0;
 take(boulders);const boulderPts=picks.splice(0);take(nrocks);const rockPts=picks.splice(0);
 for(const p of rockPts)g[p.y][p.x]='r';
 return{grid:g,exits,rocks:rockPts,boulders:boulderPts,width:W,height:H};
}

// Turn a south-exit plan so its exit is on another wall (rotation keeps every wall edge valid).
function orient(plan,side){
 const{width:W,height:H}=plan;let map,w,h;
 if(side==='north'){map=(x,y)=>[W-1-x,H-1-y];w=W;h=H;}
 else if(side==='west'){map=(x,y)=>[H-1-y,x];w=H;h=W;}   // south -> west (clockwise)
 else{map=(x,y)=>[y,W-1-x];w=H;h=W;}                       // south -> east (counter-clockwise)
 const g=Array.from({length:h},()=>Array(w).fill('x'));
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const[nx,ny]=map(x,y);g[ny][nx]=plan.grid[y][x];}
 const pt=p=>{const[x,y]=map(p.x,p.y);return{...p,x,y};};
 return{grid:g,width:w,height:h,exits:plan.exits.map(e=>({...pt(e),side})),rocks:plan.rocks.map(pt),boulders:plan.boulders.map(pt)};
}
// Turn a plan into metatile ids and movement rules. words[] hold the full block word.
export function paintPlan(plan,style){
 if(style.floor==null)throw Error('This tileset has no walkable floor to copy. Choose another style.');
 if(style.strictCave&&!style.wallMasks.size)throw Error('This cave style has no reviewed solid wall to copy. Choose another style.');
 const{grid:g,width:W,height:H}=plan,ids=new Array(W*H),words=new Array(W*H),openAt=(x,y)=>x>=0&&y>=0&&x<W&&y<H&&g[y][x]!=='x'&&g[y][x]!=='r';
 const floorWord=style.floorWord??style.floor,elevation=(floorWord>>>12)&15;
 let walls=0;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const cell=g[y][x],i=y*W+x;let id=style.floor,word=(elevation<<12)|style.floor;
  if(cell==='x'||cell==='r'){
   let mask=0;for(const[dx,dy,bit]of BITS)if(openAt(x+dx,y+dy))mask|=bit;
   if(cell==='r'&&style.rock!=null){id=style.rock;}else id=wallTile(style,cell==='r'?255:mask)??style.floor;
   word=(style.strictCave?style.wallWord(id):style.wordFor(id))??((elevation<<12)|(1<<10)|id);if(!blocked(word))word=(word&~(3<<10))|(1<<10);word=(word&~1023)|id;walls++;
  }else if(cell==='w'){id=style.water??style.floor;word=style.wordFor(id)??((elevation<<12)|id);}
  else if(cell==='e'){
   const exit=plan.exits.find(e=>e.x===x&&e.y===y);
   if(style.strictCave){id=style.exitBySide.get(exit?.side);if(id==null)throw Error('This cave style has no reviewed '+(exit?.side||'selected')+' arrow exit. Pick a supported side or another style.');}
   else id=style.warp??style.floor;
   word=(style.strictCave?style.exitWord(id):style.wordFor(id))??((elevation<<12)|id);
  }
  else{let bm=0;for(const[dx,dy,bit]of BITS){const nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>=W||ny>=H||g[ny][nx]==='x'||g[ny][nx]==='r')bm|=bit;}const edge=bm?style.edgeMasks.get(bm):null;id=edge!=null?edge:style.floor;word=(style.strictCave?style.walkWord(id):style.wordFor(id))??word;}
  ids[i]=id;words[i]=word;
 }
 return{ids,words,walls};
}

function ruleFor(word,attr,engine){return{mode:blocked(word)?'block':(attr&(engine==='frlg'?511:255))===16?'water':'walk',collision:word>>>10&3,elevation:word>>>12&15,behavior:attr&(engine==='frlg'?511:255),layerType:engine==='frlg'?(attr>>>29)&3:(attr>>>12)&15};}

export function readStyle(reader,style,{strictCave=false}={}){
 const maps=style.maps.slice(0,60).map(m=>({width:m.layout.width,height:m.layout.height,words:reader.blocks(m),warps:(()=>{try{return reader.events(m).warps||[];}catch{return[];}})()}));
 const donor=style.maps[0],attrs=reader.atlas(donor).attrs,engine=reader.profile(donor).attributeEngine||reader.engine;
 const learned=learnStyle(maps,attrs,{engine,strictCave});learned.engine=engine;learned.donor=donor;return learned;
}

// Build the project map. Needs the open ROM reader, its source id and an image encoder.
export async function generateNativeMap(project,reader,sourceId,{typeId='cave',recipe,styleKey,width=20,height=16,name,seed=1,flash=false,boulders=2,rocks=true,side='south',encodeAtlas}={}){
 const type=TEMPLATE_TYPES.find(t=>t.id===typeId);if(!type)throw Error('Choose a map type.');
 const rec=recipe||type.recipes[0];if(!type.recipes.includes(rec))throw Error('This map type does not use that layout.');
 width=Math.round(width);height=Math.round(height);if(!(width>=6&&width<=128&&height>=6&&height<=128))throw Error('Choose a width and height between 6 and 128 tiles.');
 if(project.maps.length>=300)throw Error('This project has 300 maps. Start another project first.');
 if(project.maps.reduce((n,m)=>n+m.width*m.height,0)+width*height>400000)throw Error('This map would exceed the project tile limit.');
 const{styles}=listStyles(reader,type.romType),chosen=styles.find(s=>s.key===styleKey)||styles[0];if(!chosen)throw Error('This ROM has no maps to copy tiles from.');
 const style=readStyle(reader,chosen,{strictCave:typeId==='cave'}),plan=planLayout(rec,width,height,{seed,rocks,side,boulders:type.boulders?Math.max(0,Math.min(boulders,6)):0}),painted=paintPlan(plan,style);
 const loaded=await importRomMaps(newProject(),reader,[chosen.maps[0].key],{sourceId,asNew:true,includeEvents:false,includeStory:false,encodeAtlas}),donor=loaded.project.maps[0],layerIds=donor.rom.layerAtlasIds;
 const map=newMap(name||type.label+' '+(project.maps.length+1),width,height);map.background='#000000';map.world={x:project.maps.length%4*280,y:Math.floor(project.maps.length/4)*240};
 const rom=structuredClone(donor.rom);for(const k of['key','originalBlocks'])delete rom[k];delete rom.sourceCells;
 map.rom={...rom,generated:true,templateKey:chosen.maps[0].key,mapType:type.romType,originalBlocks:[],originalWidth:0,originalHeight:0,events:{npcs:[],warps:[],triggers:[],signs:[]},connections:[],connectedEvents:[]};
 const attrs=donor.rom.attributes,engine=donor.rom.attributeEngine||donor.rom.engine;map.movement=Array(width*height).fill(null);
 for(let i=0;i<width*height;i++){const id=painted.ids[i],attr=attrs[id]||0,lt=engine==='frlg'?(attr>>>29)&3:(attr>>>12)&15,tile={sx:id%16*16,sy:Math.floor(id/16)*16,size:16};
  for(let l=0;l<layerIds.length;l++)map.layers[['ground','details','overhead'][l]][i]=nativeRenderTile({a:layerIds[l],...tile},lt,l,layerIds.length);
  map.movement[i]=ruleFor(painted.words[i],attr,engine);}
 map.generator={type:'native-template',templateType:typeId,recipe:rec,styleKey:chosen.key,seed,side,exits:plan.exits,flash:!!flash};
 if(flash)map.fieldSettings={...(map.fieldSettings||{}),dark:true};
 const placed=[];for(const p of plan.boulders){try{placed.push(addFieldObject(map,'strength',p.x,p.y,{}));}catch{}}
 map.notes='Template: '+type.label+' · '+RECIPE_NAMES[rec]+' · tiles from '+chosen.label+'.\nEvery tile is copied from the loaded game. Link the exit to your world, then export.'+(flash?'\nDark cave: the player needs Flash.':'')+(placed.length?'\n'+placed.length+' strength boulder'+(placed.length===1?'':'s')+' placed.':'');
 const seen=new Set(project.assets.map(a=>a.id)),assets=loaded.project.assets.filter(a=>!seen.has(a.id));
 if(project.assets.length+assets.length>512)throw Error('This would exceed the project image limit. Use a separate project.');
 return{map,assets,style:chosen,plan:{exits:plan.exits,boulders:placed.length,rocks:plan.rocks.length},romSource:{id:sourceId}};
}
