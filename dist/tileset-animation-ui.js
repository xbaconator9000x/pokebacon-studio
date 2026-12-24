import{HNS206_ANIMATION_SOURCE,STOCK_EMERALD_ANIMATION_SOURCE,verifiedEmeraldStockTiles,emeraldStockGeneralLoops}from './hns206-tile-animation.js';
import{hns206JohtoLoops,verifiedHns206Tiles}from './hns206-tile-animation.js';

function shownPalettes(reader,map,loop,atlas){
 const profile=reader.profile(map),counts=new Map();
 for(const id of new Set(Array.from(reader.blocks(map),w=>w&1023))){
  const first=id<profile.primaryCount;
  const at=(first?atlas.primary:atlas.secondary).metatiles+(first?id:id-profile.primaryCount)*profile.metatileBytes;
  for(let d=0;d<profile.metatileBytes;d+=2){
   const word=reader.u16(at+d),tile=word&1023,pal=word>>>12;
   if(pal<13&&tile>=loop.tile&&tile<loop.tile+loop.tiles)counts.set(pal,(counts.get(pal)||0)+1);
  }
 }
 return [...counts].sort((a,b)=>b[1]-a[1]||a[0]-b[0]).map(([i])=>i);
}
async function openNativePrimary(api,session,emerald=false){
 const $=s=>document.querySelector(s),reader=session.reader,hash=session.id,map=reader.byKey(api.map()?.rom?.key);
 const region=emerald?'Hoenn':'Johto';
 const original=(emerald?emeraldStockGeneralLoops:hns206JohtoLoops)(reader,map,await (emerald?verifiedEmeraldStockTiles:verifiedHns206Tiles)(reader,hash));
 if(!original)throw Error(emerald?'Import an original English Emerald outdoor map such as Littleroot Town or Route 101 and select it before editing its native General animations.':'Open Route 39 or another verified Johto General outdoor map to edit its tile animations.');
 const header=map.layout.primary,atlas=reader.atlas(map),profile=reader.profile(map);
 const stored=Object.values(api.project().tilesetAnimations?.[hash]||{}).find(x=>x.clips.length)?.clips||[];
 const loops=original.map(o=>({...o,frames:structuredClone(stored.find(c=>c.tile===o.tile)?.frames||o.frames),palettes:shownPalettes(reader,map,o,atlas)}));
 let index=0,frame=0,running=null;
 const colors=Array.from({length:13},(_,pal)=>Array.from({length:16},(_,i)=>{
  const n=reader.u16((pal<profile.primaryPalettes?atlas.primary:atlas.secondary).palettes+pal*32+i*2);
  return [(n&31)*255/31,(n>>5&31)*255/31,(n>>10&31)*255/31];
 }));
 const options=colors[0].slice(1).map((_,i)=>'<option value="'+(i+1)+'">Colour '+(i+1)+'</option>').join('');
 api.modal(region+' tile animations',`<p>Recolour the original loops without changing their speed. Maps using the same loop share the edit.</p>
 <label>Animation <select id="hnsJohtoLoop">${loops.map((l,i)=>'<option value="'+i+'">'+l.name+'</option>').join('')}</select></label>
 <label>Preview palette <select id="hnsJohtoPalette">${colors.map((_,i)=>'<option value="'+i+'">Palette '+(i+1)+'</option>').join('')}</select></label>
 <p id="hnsJohtoPlacement" class="hint-line"></p>
 <div class="studio-actions"><button id="hnsFlowerFrame" type="button">Next frame</button><button id="hnsFlowerPlay" type="button">Play preview</button></div>
 <p class="hint-line">Raw 8 × 8 graphics tile strip (not the assembled map artwork).</p>
 <canvas id="hnsFlowerCanvas" aria-label="Native animation frame tiles" style="width:100%;max-width:240px;image-rendering:pixelated"></canvas>
 <p id="hnsFlowerStatus" role="status"></p><div class="field-row">
 <label>Change this colour <select id="hnsFlowerFrom">${options}</select> <span id="hnsFlowerFromSwatch" aria-hidden="true">■</span></label>
 <label>To this colour <select id="hnsFlowerTo">${options}</select> <span id="hnsFlowerToSwatch" aria-hidden="true">■</span></label></div>
 <div class="studio-actions"><button id="hnsFlowerReplace" type="button">Replace across loop</button><button id="hnsFlowerReset" type="button">Restore this loop</button></div>
 <p class="hint-line">The preview palette does not change the ROM palette. Export with static tiles off.</p>`,()=>{
  stop();
  if(api.session()!==session||api.map()?.rom?.key!==map.key)throw Error('Reopen the '+region+' animation editor on this map.');
  const clips=loops.filter((l,i)=>l.frames.some((f,j)=>f.some((v,k)=>v!==original[i].frames[j][k]))).map(({name,tile,tiles,ticks,frames})=>({name,tile,tiles,ticks,frames}));
  const scheme={[header]:{mapKey:map.key,keepNative:true,clips}};
  validateTilesetAnimations({[hash]:scheme});
  api.change(()=>{const project=api.project();project.tilesetAnimations??={};if(!clips.length)delete project.tilesetAnimations[hash];else project.tilesetAnimations[hash]=structuredClone(scheme);});
  api.toast(region+' animations saved to your project.');
 },'Save animation edits');
 const selector=$('#hnsJohtoLoop'),pal=$('#hnsJohtoPalette'),from=$('#hnsFlowerFrom'),to=$('#hnsFlowerTo'),canvas=$('#hnsFlowerCanvas'),play=$('#hnsFlowerPlay');
 function paint(){
  const loop=loops[index],color=colors[+pal.value],p=animationFramePixels(loop.frames[frame],loop.tiles),ctx=canvas.getContext('2d');
  canvas.width=p.width;canvas.height=p.height;
  const im=ctx.createImageData(p.width,p.height);
  p.pixels.forEach((n,i)=>im.data.set(n?[...color[n],255]:[40,49,57,255],4*i));ctx.putImageData(im,0,0);
  $('#hnsFlowerStatus').textContent='Frame '+(frame+1)+' of '+loop.frames.length;
  $('#hnsFlowerFromSwatch').style.color='rgb('+color[+from.value].join(',')+')';
  $('#hnsFlowerToSwatch').style.color='rgb('+color[+to.value].join(',')+')';
 }
 const stop=()=>{clearInterval(running);running=null;play.textContent='Play preview';};
 const next=()=>{frame=(frame+1)%loops[index].frames.length;paint();};
 const select=()=>{stop();index=+selector.value;frame=0;const l=loops[index];pal.value=l.palettes[0]??l.previewPalette;$('#hnsJohtoPlacement').textContent=l.palettes.length?'Preview starts with a palette used on this map.':(emerald?'Not placed on this map. Open a Hoenn coastal or river map to preview its water palettes.':'Not placed on this map. Open Route 47 to preview its shore or waterfall palettes.');paint();};
 selector.onchange=select;
 $('#hnsFlowerFrame').onclick=()=>{stop();next();};
 play.onclick=()=>{if(running){stop();return;}play.textContent='Pause preview';running=setInterval(()=>{if(!canvas.isConnected||!canvas.closest('dialog')?.open){stop();return;}next();},loops[index].ticks*1000/60);};
 from.onchange=to.onchange=pal.onchange=paint;
 $('#hnsFlowerReplace').onclick=()=>{stop();const a=+from.value,b=+to.value;loops[index].frames=loops[index].frames.map(f=>f.map(n=>((n&15)===a?b:n&15)|((n>>>4)===a?b:n>>>4)<<4));paint();};
 $('#hnsFlowerReset').onclick=()=>{stop();loops[index].frames=structuredClone(original[index].frames);frame=0;paint();};
 select();
}
import {tilesetAnimationProfile,validateTilesetAnimations,animationCycle,animationFramePixels,paintAnimationPixel} from './tileset-animation.js';
export function tilesetAnimationWorkshop(api){const $=s=>document.querySelector(s),esc=api.esc;async function open(){const session=api.session();if(!session)throw Error('Open the original ROM first.');const reader=session.reader,hash=session.id;if(hash===HNS206_ANIMATION_SOURCE||hash===STOCK_EMERALD_ANIMATION_SOURCE)return openNativePrimary(api,session,hash===STOCK_EMERALD_ANIMATION_SOURCE);tilesetAnimationProfile(reader,hash);const draft=structuredClone(api.project().tilesetAnimations?.[hash]||{});let map=reader.byKey(api.map()?.rom?.key)||reader.maps[0],header,entry,clip=0,frame=0,palette=0,colour=1,timer=null;const stop=()=>{if(timer)clearInterval(timer);timer=null;if($('#tilesetPlay'))$('#tilesetPlay').textContent='▶ Preview';};
 function load(){header=reader.ptr(map.layout.address+16);entry=draft[header]||{mapKey:map.key,keepNative:true,clips:[]};clip=0;frame=0;show();}
 const commitEntry=()=>{entry.mapKey=map.key;if(entry.clips.length)draft[header]=entry;else delete draft[header];};
 function show(){stop();api.modal('Animated tilesets',`<p>Paint loops into primary graphics tiles. A clip affects every map sharing that primary tileset. Secondary native animation remains active. The map editor shows a static frame; use ROM Playtest for native playback.</p><label>Preview map<select id="tilesetMap">${reader.maps.map(m=>`<option value="${esc(m.key)}" ${m.key===map.key?'selected':''}>${esc(m.label||m.key)}</option>`).join('')}</select></label><label><input id="tilesetKeepNative" type="checkbox" ${entry.keepNative?'checked':''}> Keep native primary animation</label><p class="hint-line">With native animation enabled, tiles 416–511 stay reserved for the original flowers and water.</p><label>Clip<select id="tilesetClip">${entry.clips.map((c,i)=>`<option value="${i}" ${i===clip?'selected':''}>${esc(c.name)}</option>`).join('')}</select></label><div class="studio-actions"><button id="tilesetAdd" type="button">＋ Add loop</button><button id="tilesetRemove" type="button" ${entry.clips.length?'':'disabled'}>Remove loop</button></div><div id="tilesetClipEditor"></div><p id="tilesetStatus" role="status"></p>`,()=>{stop();commitEntry();validateTilesetAnimations({[hash]:draft});for(const [header,e]of Object.entries(draft))animationCycle(e.clips,e.keepNative&&!!reader.u32(+header+16));api.change(()=>{api.project().tilesetAnimations??={};api.project().tilesetAnimations[hash]=structuredClone(draft);});api.toast('Tileset loops saved. Export or Playtest the edited ROM.');},'Save tileset loops');$('#tilesetMap').onchange=()=>{commitEntry();map=reader.byKey($('#tilesetMap').value);load();};$('#tilesetKeepNative').onchange=()=>{entry.keepNative=$('#tilesetKeepNative').checked;commitEntry();};$('#tilesetClip').onchange=()=>{clip=+$('#tilesetClip').value;frame=0;drawEditor();};$('#tilesetAdd').onclick=()=>{if(entry.clips.length>=8){api.error(Error('Use up to eight loops per primary tileset.'));return;}const graphics=reader.graphics(reader.atlas(map).primary),tile=entry.clips.length*4,tiles=4,base=Array.from(graphics.slice(tile*32,(tile+tiles)*32));while(base.length<tiles*32)base.push(0);entry.clips.push({name:'Loop '+(entry.clips.length+1),tile,tiles,ticks:16,frames:Array.from({length:4},()=>[...base])});clip=entry.clips.length-1;frame=0;commitEntry();show();};$('#tilesetRemove').onclick=()=>{entry.clips.splice(clip,1);clip=Math.max(0,clip-1);frame=0;commitEntry();show();};drawEditor();}
 function drawEditor(){stop();const c=entry.clips[clip],box=$('#tilesetClipEditor');if(!c){box.innerHTML='<p>Add a loop, choose its first 8 × 8 graphics tile and paint its frames.</p>';return;}box.innerHTML=`<label>Name<input id="tilesetName" maxlength="80" value="${esc(c.name)}"></label><div class="field-row"><label>First graphics tile<input id="tilesetFirst" type="number" min="0" max="639" value="${c.tile}"></label><label>Tile count<input id="tilesetCount" type="number" min="1" max="32" value="${c.tiles}"></label><label>Ticks per frame<input id="tilesetTicks" type="number" min="1" max="60" value="${c.ticks}"></label></div><p class="hint-line">Tiles are consecutive 8 × 8 entries. The painting canvas lays them out four across. Changing the tile range reloads the source artwork for every frame.</p><label>Palette<select id="tilesetPalette">${Array.from({length:reader.profile(map).primaryPalettes},(_,i)=>`<option ${i===palette?'selected':''}>${i}</option>`).join('')}</select></label><div class="studio-actions"><button id="tilesetPrev" type="button">Previous frame</button><button id="tilesetNext" type="button">Next frame</button><button id="tilesetPlay" type="button">▶ Preview</button><button id="tilesetFrameAdd" type="button">＋ Copy frame</button><button id="tilesetFrameRemove" type="button">Remove frame</button></div><canvas id="tilesetCanvas" aria-label="Paint animated tiles" style="width:256px;max-width:100%;image-rendering:pixelated;touch-action:none"></canvas><div id="tilesetColours" class="studio-actions"></div>`;
  const draw=()=>{const canvas=$('#tilesetCanvas');if(!canvas)return;const {width,height,pixels}=animationFramePixels(c.frames[frame],c.tiles),primary=reader.atlas(map).primary;canvas.width=width;canvas.height=height;const ctx=canvas.getContext('2d'),im=ctx.createImageData(width,height),colors=Array.from({length:16},(_,i)=>{const n=reader.u16(primary.palettes+(palette*16+i)*2);return[(n&31)*255/31,(n>>5&31)*255/31,(n>>10&31)*255/31];});pixels.forEach((n,i)=>im.data.set([...colors[n],255],i*4));ctx.putImageData(im,0,0);$('#tilesetStatus').textContent='Frame '+(frame+1)+' / '+c.frames.length+' · graphics tiles '+c.tile+'–'+(c.tile+c.tiles-1);$('#tilesetColours').innerHTML=colors.map((rgb,i)=>`<button type="button" data-anim-colour="${i}" aria-label="Colour ${i}" aria-pressed="${i===colour}" style="background:rgb(${rgb.join(',')});min-width:36px;flex:0 0 36px">${i}</button>`).join('');document.querySelectorAll('[data-anim-colour]').forEach(b=>b.onclick=()=>{colour=+b.dataset.animColour;draw();});};
  for(const [id,key]of [['tilesetName','name'],['tilesetTicks','ticks']])$('#'+id).onchange=()=>{c[key]=key==='name'?$('#'+id).value:+$('#'+id).value;commitEntry();};const range=()=>{const tile=+$('#tilesetFirst').value,tiles=+$('#tilesetCount').value;if(!Number.isInteger(tile)||!Number.isInteger(tiles)||tile<0||tiles<1||tiles>32||tile+tiles>reader.profile(map).graphicsCount){api.error(Error('Choose a range inside the primary graphics bank.'));return;}c.tile=tile;c.tiles=tiles;const bytes=Array.from(reader.graphics(reader.atlas(map).primary).slice(tile*32,(tile+tiles)*32));while(bytes.length<tiles*32)bytes.push(0);c.frames=c.frames.map(()=>[...bytes]);commitEntry();draw();};$('#tilesetFirst').onchange=$('#tilesetCount').onchange=range;$('#tilesetPalette').onchange=()=>{palette=+$('#tilesetPalette').value;draw();};$('#tilesetPrev').onclick=()=>{stop();frame=(frame+c.frames.length-1)%c.frames.length;draw();};$('#tilesetNext').onclick=()=>{stop();frame=(frame+1)%c.frames.length;draw();};$('#tilesetFrameAdd').onclick=()=>{stop();if(c.frames.length>=16){api.error(Error('Up to sixteen frames per loop.'));return;}c.frames.splice(frame+1,0,[...c.frames[frame]]);frame++;commitEntry();draw();};$('#tilesetFrameRemove').onclick=()=>{stop();if(c.frames.length<=2){api.error(Error('Keep at least two frames.'));return;}c.frames.splice(frame,1);frame%=c.frames.length;commitEntry();draw();};$('#tilesetPlay').onclick=()=>{if(timer){stop();return;}$('#tilesetPlay').textContent='Stop preview';const canvas=$('#tilesetCanvas');timer=setInterval(()=>{if(!canvas.isConnected){stop();return;}frame=(frame+1)%c.frames.length;draw();},c.ticks*1000/60);};const canvas=$('#tilesetCanvas');let down=false,last=null;const paint=e=>{const r=canvas.getBoundingClientRect(),x=Math.floor((e.clientX-r.left)*canvas.width/r.width),y=Math.floor((e.clientY-r.top)*canvas.height/r.height),from=last||{x,y},steps=Math.max(1,Math.abs(x-from.x),Math.abs(y-from.y));for(let i=0;i<=steps;i++)paintAnimationPixel(c.frames[frame],c.tiles,Math.round(from.x+(x-from.x)*i/steps),Math.round(from.y+(y-from.y)*i/steps),colour);last={x,y};commitEntry();draw();};canvas.onpointerdown=e=>{e.preventDefault();stop();down=true;last=null;canvas.setPointerCapture?.(e.pointerId);paint(e);};canvas.onpointermove=e=>{if(down)paint(e);};canvas.onpointerup=canvas.onpointercancel=()=>{down=false;last=null;};draw();}
 load();}return{open};}
