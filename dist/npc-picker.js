import {createNPC} from './npc-mixer.js';
import {npcTemplates,npcImage} from './npc.js';
import {spriteViewPalette,makeSpriteGroup,nearestPixels,studioData} from './sprite-workbench.js';
import {spriteContext} from './game-runtime.js';
import {readNativeSprite} from './native-sprites.js';
import {bundledSpriteLibrary,bundledFrames,localSpriteGames,importSpriteGame,removeSpriteGame,renameSpriteGame,libraryPacks,libraryRows} from './sprite-library.js';
import {studioStarterPeople} from './starter-npc-art.js';

// Field templates are source art.  Copying one makes the edit explicit: the
// original NPC/player graphic stays untouched and the new group can be placed
// independently (including in an event).
export function copyNPCToSpriteGroup(api,t){
 const group=makeSpriteGroup(t.name,{human:true,palette:t.colours,shiny:t.colours});
 group.kind='character';group.views.overworld={width:t.width,height:t.height,frames:(t.frames||[t.indices]).map(frame=>Array.from(frame))};
 api.change(()=>studioData(api.project()).groups.push(group));return group;
}
export function copyBundledSpriteGroup(api,row,{pokemon=false,trainer=false}={}){
 if((api.project().spriteStudio?.groups?.length||0)>=128)throw Error('The project already has 128 sprite groups. Remove one before copying another.');
 const front=pokemon?(row.front||row):row,shiny=pokemon?(row.shiny?.[0]||front.palette):front.palette;
 const group=makeSpriteGroup(row.name,{human:!pokemon,palette:front.palette,shiny});
 group.kind=pokemon?'pokemon-npc':'character';if(trainer){
  delete group.creature;
  group.views={portrait:{width:row.width,height:row.height,frames:bundledFrames(row)}};
 }else if(pokemon){delete group.creature;
  group.views.front={width:front.width,height:front.height,frames:bundledFrames(front)};
  const back=row.back;if(back)group.views.back={width:back.width,height:back.height,frames:bundledFrames(back)};
  const icon=row.icon;if(icon){const target=group.normal.map(c=>parseInt(c.slice(1),16)),rgb=c=>[c>>16,(c>>8)&255,c&255],dist=(a,b)=>a.reduce((s,n,i)=>s+(n-b[i])**2,0),colours=target.map(rgb);
   const map=icon.palette.map((c,i)=>{if(!i)return 0;const a=rgb(parseInt(c.slice(1),16));return colours.slice(1).reduce((best,b,j)=>dist(a,b)<dist(a,colours[best])?j+1:best,1);});
   group.views.icon={width:icon.width,height:icon.height,frames:bundledFrames(icon).map(f=>f.map(i=>map[i]))};}
  group.views.overworld={width:32,height:32,frames:bundledFrames(front).map(frame=>nearestPixels(frame,front.width,front.height,32,32))};
 }else group.views.overworld={width:row.width,height:row.height,frames:bundledFrames(row)};
 api.change(()=>studioData(api.project()).groups.push(group));return group;
}

export async function pokemonNPCGroup(api,id){
 const session=api.session();if(!session)throw Error('Open the source ROM first.');
 const context=await spriteContext(session.reader),profile=context.sprites;if(!profile)throw Error('Pokémon sprites could not be verified for this ROM.');
 const source=readNativeSprite(session.reader.bytes,profile,{kind:'mon',id,side:'front',shiny:false}),name=source.name||'Pokémon '+id;
 // A 32 × 32 static field actor is supported by the native NPC installer.
 // It is deliberately a copy, so artists can refine the field silhouette.
 const group=makeSpriteGroup(name+' · field actor',{palette:source.palettes[0],shiny:source.palettes[0]});
 group.kind='pokemon-npc';delete group.creature;
 group.views={overworld:{width:32,height:32,frames:[nearestPixels(source.frames[source.defaultFrame||0],source.width,source.height,32,32)]}};
 api.change(()=>studioData(api.project()).groups.push(group));return group;
}

export function spriteGroupImage(g){
 const v=g.views.overworld,c=document.createElement('canvas');c.width=v.width;c.height=v.height;
 const ctx=c.getContext('2d'),image=ctx.createImageData(v.width,v.height);
 v.frames[0].forEach((n,i)=>{const colour=parseInt(spriteViewPalette(g,'overworld')[n].slice(1),16);image.data.set([colour>>>16,colour>>>8&255,colour&255,n?255:0],i*4);});
 ctx.putImageData(image,0,0);return c.toDataURL('image/png');
}

export function cacheNPCAppearance(api,t){
 const p=api.project(),s=api.session(),id='native-npc-'+s.id+'-'+t.graphics;
 if(!p.assets.some(a=>a.id===id)){
  if(p.assets.length>=512)throw Error('The project image limit has been reached.');
  api.change(()=>p.assets.push({id,name:t.name+' · native NPC',width:t.width,height:t.height,tileSize:16,data:npcImage(t)}));
 }
 return {graphics:t.graphics,mapKey:t.mapKey,index:t.index,sourceId:s.id,assetId:id};
}

export function chooseNPCAppearance(api,{onPick,onBack,onOpenROM,allowCustom=true,allowPokemon=false}={}){
 const $=s=>document.querySelector(s),esc=api.esc,s=api.session(),templates=s?npcTemplates(s.reader):[],groups=allowCustom?(api.project().spriteStudio?.groups||[]).filter(g=>g.views.overworld):[];
 const rows=[...(allowCustom?studioStarterPeople:[]).map(r=>({id:'starter:'+r.id,name:r.name,detail:'Studio original · offline template',starter:r})),...templates.map(t=>({id:'native:'+t.graphics,name:t.name,detail:'ROM appearance #'+t.graphics,t})),...groups.map(g=>({id:'custom:'+g.id,name:g.name,detail:'My artwork · independent native slot',g}))],images=new Map();
 api.modal('Choose NPC appearance',`${allowCustom?'<button type="button" id="newMixedNPC">Create an NPC</button>':''}<p>Reuse an existing appearance for a new NPC. Dialogue and scenes belong to each placed NPC.</p>${!s?'<p class="studio-status">Studio’s original templates work offline without a ROM. Open a compatible ROM to browse its sprites or compile native changes.</p>':!templates.length?'<p class="studio-status needs-attention">NPC appearance discovery is not supported for this ROM. Custom overworld artwork is available for previews.</p>':''}<div class="smart-actions">${allowCustom?'<button id="npcPickerBundled" type="button">Sprite library</button>':''}${allowPokemon?'<button id="npcPickerPokemon" type="button">＋ Pokémon as character</button>':''}${onOpenROM?'<button id="npcPickerROM" type="button">'+(s?'Change source ROM':'Open source GBA ROM')+'</button>':''}</div><label>Search appearances<input id="npcPickerSearch" type="search" placeholder="Player, Nurse, Rocket, scientist or number"></label><label>Source<select id="npcPickerSource"><option value="all">All appearances</option>${allowCustom?'<option value="starter">Studio starter sprites</option>':''}<option value="native">ROM sprites</option>${allowCustom?'<option value="custom">My sprite groups</option>':''}</select></label><div id="npcPickerRows" class="npc-appearance-grid"></div><p id="npcPickerCount" class="hint-line"></p><button id="npcPickerBack" type="button">Back</button>`,null,'Done');
 function draw(){const query=$('#npcPickerSearch').value.trim().toLowerCase(),source=$('#npcPickerSource').value,found=rows.filter(r=>(source==='all'||r.id.startsWith(source+':'))&&(r.name+' '+r.detail).toLowerCase().includes(query)),shown=found.slice(0,48);
  $('#npcPickerRows').innerHTML=shown.map(r=>{if(!images.has(r.id))images.set(r.id,r.starter?bundledPreview(r.starter,false):r.t?npcImage(r.t):spriteGroupImage(r.g));return`<button type="button" data-npc-appearance="${esc(r.id)}"><img src="${images.get(r.id)}" width="32" height="64" alt=""><b>${esc(r.name)}</b><small>${esc(r.detail)}</small></button>`;}).join('')||'<p>No matching appearances. Try another search or source.</p>';
  $('#npcPickerCount').textContent=found.length>48?'Showing 48 of '+found.length+' · search to narrow the list.':found.length+' appearances';
  document.querySelectorAll('[data-npc-appearance]').forEach(b=>b.onclick=()=>{try{const row=rows.find(r=>r.id===b.dataset.npcAppearance);onPick(row.starter?{native:null,spriteGroupId:copyBundledSpriteGroup(api,row.starter).id,bundled:true}:row.t?{native:cacheNPCAppearance(api,row.t),spriteGroupId:null}:{native:null,spriteGroupId:row.g.id});}catch(e){api.error(e);}});
 }
 if($('#newMixedNPC'))$('#newMixedNPC').onclick=()=>createNPC(api,{templates,onPick,onBack:()=>chooseNPCAppearance(api,{onPick,onBack,onOpenROM,allowCustom,allowPokemon})}).catch(api.error);
 $('#npcPickerSearch').oninput=draw;$('#npcPickerSource').onchange=draw;$('#npcPickerBack').onclick=onBack;if($('#npcPickerROM'))$('#npcPickerROM').onclick=onOpenROM;if($('#npcPickerBundled'))$('#npcPickerBundled').onclick=()=>openSpriteLibrary(api,{onPick,onBack:()=>chooseNPCAppearance(api,{onPick,onBack,onOpenROM,allowCustom,allowPokemon})}).catch(api.error);if($('#npcPickerPokemon'))$('#npcPickerPokemon').onclick=()=>choosePokemon();draw();
 function choosePokemon(query=''){const session=api.session();if(!session)return;api.modal('Pokémon as a field character',`<p>Creates an editable 32 × 32 field-actor copy. It does not alter the battle sprite. Refine it in Sprite workshop before compiling.</p><label>Find Pokémon<input id="npcPokemonSearch" value="${esc(query)}" placeholder="Staryu, Mewtwo or ID" autofocus></label><div id="npcPokemonRows" class="npc-appearance-grid"></div><button id="npcPokemonBack" type="button">Back</button>`);spriteContext(session.reader).then(context=>{const p=context.sprites,q=$('#npcPokemonSearch').value.trim().toLowerCase(),matches=(p.speciesIds||[]).map(id=>({id,name:p.names[id]||'Pokémon '+id})).filter(r=>!q||r.name.toLowerCase().includes(q)||String(r.id)===q).slice(0,48);$('#npcPokemonRows').innerHTML=matches.map(r=>`<button type="button" data-pokemon-npc="${r.id}"><b>${esc(r.name)}</b><small>Make editable field actor · #${r.id}</small></button>`).join('')||'<p>No Pokémon found.</p>';$('#npcPokemonSearch').oninput=()=>choosePokemon($('#npcPokemonSearch').value);document.querySelectorAll('[data-pokemon-npc]').forEach(b=>b.onclick=async()=>{try{const group=await pokemonNPCGroup(api,+b.dataset.pokemonNpc);onPick({native:null,spriteGroupId:group.id,pokemon:true});}catch(e){api.error(e);}});}).catch(api.error);$('#npcPokemonBack').onclick=()=>chooseNPCAppearance(api,{onPick,onBack,onOpenROM,allowCustom,allowPokemon});}
}

 function bundledPreview(row,pokemon){const r=pokemon?(row.front||row):row,c=document.createElement('canvas'),scale=Math.max(1,Math.floor(80/Math.max(r.width,r.height))),pixels=Array.from(atob(r.pixels),c=>c.charCodeAt(0)),im=c.getContext('2d');c.width=r.width*scale;c.height=r.height*scale;const data=im.createImageData(c.width,c.height);for(let y=0;y<r.height;y++)for(let x=0;x<r.width;x++){const n=pixels[y*r.width+x],colour=parseInt(r.palette[n].slice(1),16);for(let yy=0;yy<scale;yy++)for(let xx=0;xx<scale;xx++){const at=((y*scale+yy)*c.width+x*scale+xx)*4;data.data.set([colour>>>16,colour>>>8&255,colour&255,n?255:0],at);}}im.putImageData(data,0,0);return c.toDataURL('image/png');}
export async function openSpriteLibrary(api,{onPick,onBack:back,allowTrainerPortraits=false}){
  const $=s=>document.querySelector(s),esc=api.esc;
  const lib=await bundledSpriteLibrary();
  let games=await localSpriteGames().catch(()=>[]),page=0,busy=false;
  api.modal('Sprite library',`<button type="button" id="newMixedNPC">Create an NPC</button><p>Browse Studio originals or add sprites from your own compatible GBA games. Only the decoded artwork stays on this device; your project ROM does not change.</p>
   <div class="smart-actions"><button id="addLibraryGames" type="button">Add GBA games</button><input hidden id="libraryFiles" type="file" accept=".gba" multiple></div>
   <p id="spriteLibraryStatus" aria-live="polite"></p>
   <label>Game<select id="spriteLibraryGame"></select></label>
   <details id="spriteLibraryManage" hidden><summary>Manage selected game</summary>
   <label>Library name<input id="spriteLibraryName" type="text" maxlength="120" autocomplete="off"></label>
   <div class="smart-actions"><button id="renameLibraryGame" type="button">Save name</button><button id="removeLibraryGame" type="button">Remove selected game</button></div></details>
   <label>Type<select id="spriteLibraryType"><option value="people">Overworld people</option><option value="players">Player base &amp; outfits</option><option value="pokemon">Pokémon</option>${allowTrainerPortraits?'<option value="trainers">Trainer portraits</option>':''}</select></label>
   <label>Search<input id="bundledNPCSearch" type="search" placeholder="Sprite name, game name or #number"></label>
   <div id="bundledNPCRows" class="npc-appearance-grid"></div>
   <div class="smart-actions"><button id="spriteLibraryPrev" type="button">Previous</button><span id="spriteLibraryCount"></span><button id="spriteLibraryNext" type="button">Next</button></div>
   <button id="bundledNPCBack" type="button">Back</button>`);
  const source=$('#spriteLibraryGame'),kind=$('#spriteLibraryType'),search=$('#bundledNPCSearch'),grid=$('#bundledNPCRows'),status=$('#spriteLibraryStatus'),files=$('#libraryFiles'),add=$('#addLibraryGames'),remove=$('#removeLibraryGame'),prev=$('#spriteLibraryPrev'),next=$('#spriteLibraryNext'),manage=$('#spriteLibraryManage'),name=$('#spriteLibraryName'),rename=$('#renameLibraryGame');
  const packs=()=>[{id:'studio',name:'Studio originals',people:studioStarterPeople,pokemon:[]},...(lib.people.length>studioStarterPeople.length||lib.pokemon.length?[{id:'private',name:lib.source,people:lib.people.slice(studioStarterPeople.length),pokemon:lib.pokemon}]:[]),...games];
  function populate(){const selected=source.value;source.replaceChildren(new Option('All games','all'),...libraryPacks(packs()).map(p=>new Option(p.label,p.id)));if([...source.options].some(o=>o.value===selected))source.value=selected;}
  function syncGame(){const selected=games.find(g=>g.id===source.value);manage.hidden=!selected;manage.open=false;name.value=selected?.name||'';}
  function setBusy(value){busy=value;add.disabled=value;remove.disabled=value;rename.disabled=value;source.disabled=value;}
  function draw(){
   const pokemon=kind.value==='pokemon',trainers=kind.value==='trainers',results=libraryRows(packs(),{pokemon,trainers,playersOnly:kind.value==='players',source:source.value,query:search.value});
   const size=36,last=Math.max(0,Math.ceil(results.length/size)-1);page=Math.min(page,last);
   const shown=results.slice(page*size,(page+1)*size);
   grid.innerHTML=shown.map(({row:r,game},i)=>`<button data-bundled-npc="${i}" type="button"><img src="${bundledPreview(r,pokemon)}" alt=""><b>${esc(r.name)}</b><small>${esc(game)} · #${esc(String(r.id))}</small></button>`).join('')||(trainers?'<p>No matching trainer portraits. Try a different game or search. For a game you added before portraits were supported, add the same GBA file again.</p>':'<p>No matching sprites. Try another game, type or search.</p>');
   grid.querySelectorAll('[data-bundled-npc]').forEach((b,i)=>b.onclick=()=>{try{
    const g=copyBundledSpriteGroup(api,shown[i].row,{pokemon,trainer:trainers});
    onPick({native:null,spriteGroupId:g.id,bundled:true,pokemon,view:trainers?'portrait':pokemon?'front':'overworld'});
   }catch(error){api.error(error);}});
   prev.disabled=!page;next.disabled=page>=last;
   $('#spriteLibraryCount').textContent=results.length?(`${page*size+1}–${page*size+shown.length} of ${results.length}`):'0 sprites';
  }
  for(const [el,event] of [[kind,'change'],[search,'input']])el.addEventListener(event,()=>{page=0;draw();});
  source.onchange=()=>{syncGame();page=0;draw();};
  prev.onclick=()=>{page--;draw();};next.onclick=()=>{page++;draw();};
  add.onclick=()=>files.click();
  files.onchange=async()=>{
   if(busy)return;setBusy(true);
   const chosen=Array.from(files.files),results=[];files.value='';
   for(const file of chosen){
    try{const r=await importSpriteGame(file,n=>{status.textContent=file.name+': '+n;});
     results.push(file.name+': '+(r.duplicate?'already in the library':`${r.refreshed?'refreshed · ':''}${r.people} people, ${r.pokemon} Pokémon, ${r.trainers} trainer portraits${r.skipped?', '+r.skipped+' unreadable':''}`));
    }catch(error){results.push(file.name+': '+error.message);}
   }
   try{games=await localSpriteGames();}catch(error){results.push(error.message);}
   setBusy(false);status.textContent=results.join(' · ');if(grid.isConnected){populate();syncGame();page=0;draw();}
  };
  rename.onclick=async()=>{
   const game=games.find(g=>g.id===source.value);if(!game||busy)return;
   setBusy(true);
   try{
    const renamed=await renameSpriteGame(game.id,name.value);
    games=games.map(g=>g.id===renamed.id?renamed:g);
    if(grid.isConnected){populate();name.value=renamed.name;page=0;draw();status.textContent='Library name saved as '+renamed.name+'.';}
   }catch(error){if(grid.isConnected)status.textContent=error.message;}
   finally{setBusy(false);}
  };
  remove.onclick=async()=>{const game=games.find(g=>g.id===source.value);if(!game||busy)return;
   const label=source.selectedOptions[0].text;
   if(!confirm('Remove '+label+' from this device’s library? Copies in projects are kept.'))return;
   setBusy(true);try{await removeSpriteGame(game.id);games=games.filter(g=>g.id!==game.id);if(grid.isConnected){populate();syncGame();draw();status.textContent='Removed '+label+'.';}}catch(error){api.error(error);}finally{setBusy(false);}
  };
  $('#newMixedNPC').onclick=()=>createNPC(api,{onPick,onBack:()=>openSpriteLibrary(api,{onPick,onBack:back,allowTrainerPortraits}).catch(api.error)}).catch(api.error);
  $('#bundledNPCBack').onclick=back;populate();syncGame();draw();
 }

export function npcPlacementIssue(project,map,x,y,ignoreId=null){
 if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x>=map.width||y>=map.height)return'Choose a tile inside this map.';
 if(map.markers.some(n=>n.id!==ignoreId&&(n.npc||n.rom?.type==='npc')&&n.x===x&&n.y===y))return'Another NPC already occupies this tile.';
 if((map.fieldObjects||[]).some(n=>n.x===x&&n.y===y))return'Move the HM object before placing an NPC here.';
 if(project.links.some(l=>l.runtime?.type==='portal'&&[l.from,...(l.twoWay?[l.to]:[])].some(e=>e.mapId===map.id&&e.x===x&&e.y===y)))return'Place the NPC beside the doorway or portal.';
 return null;
}
