import {studioStarterPeople} from './starter-npc-art.js';

// Every build has the original Studio pack. Locally built private catalogues
// can supplement it, but never replace it or become a public build dependency.
let pending=null;
export async function bundledSpriteLibrary(fetchCatalogue=()=>fetch('assets/private-sprite-library.json')){
 if(!pending)pending=Promise.resolve().then(fetchCatalogue).then(async r=>{
  if(!r.ok)return null;
  const lib=await r.json();
  return lib?.version===2&&Array.isArray(lib.people)&&Array.isArray(lib.pokemon)?lib:null;
 }).catch(()=>null);
 const lib=await pending;
 return {people:[...studioStarterPeople,...(lib?.people||[])],pokemon:lib?.pokemon||[],source:lib?.source||'Studio originals'};
}
export function bundledPixels(row){return Array.from(Uint8Array.from(atob(row.pixels),c=>c.charCodeAt(0)));}
export function bundledFrames(row){return(row.frames?.length?row.frames:[row.pixels]).map(p=>Array.from(Uint8Array.from(atob(p),c=>c.charCodeAt(0))));}

// Only decoded sprite data is saved. A library import never attaches a ROM
// to the open project, and never stores the input file or its raw bytes.
const libraryStore='games';
async function libraryIO(mode,op){
 const db=await new Promise((resolve,reject)=>{
  const req=indexedDB.open('pokebacon-personal-sprite-library',1);
  req.onupgradeneeded=()=>req.result.createObjectStore(libraryStore,{keyPath:'id'});
  req.onsuccess=()=>resolve(req.result);
  req.onerror=()=>reject(req.error);
 });
 try{return await new Promise((resolve,reject)=>{
  const tx=db.transaction(libraryStore,mode),req=op(tx.objectStore(libraryStore));
  tx.oncomplete=()=>resolve(req.result);tx.onabort=()=>reject(tx.error||Error('Could not update the local sprite library.'));
 });}finally{db.close();}
}
export const localSpriteGames=()=>libraryIO('readonly',s=>s.getAll());
export const removeSpriteGame=id=>libraryIO('readwrite',s=>s.delete(id));
// Read and update in one transaction, so a rename never reinstates a
// concurrently deleted pack or writes a stale copy of its sprite data.
const changeGame=(id,update)=>libraryIO('readwrite',store=>{
 const current=store.get(id);
 current.onsuccess=()=>{const next=update(current.result);if(next)store.put(next);};
 return current;
});
export async function renameSpriteGame(id,value){
 const name=value.trim().replace(/\s+/g,' ');
 if(!name||name.length>120)throw Error('Enter a game name of 1–120 characters.');
 const previous=await changeGame(id,game=>game?{...game,name}:null);
 if(!previous)throw Error('This game is no longer in the library.');
 return {...previous,name};
}


const encodePixels=p=>btoa(String.fromCharCode(...p));
function packFrames({id,name,width,height,frames,palette,defaultFrame=0}){
 if(![width,height].every(n=>Number.isInteger(n)&&n>=8&&n<=128&&n%8===0)||!frames.length||frames.length>64||palette?.length!==16||frames.some(f=>f.length!==width*height))throw Error('Unsupported sprite dimensions or frame layout.');
 return {id,name,width,height,palette,frames:frames.map(encodePixels),pixels:encodePixels(frames[defaultFrame]||frames[0])};
}
export async function importSpriteGame(file,progress=()=>{}){
 if(!/\.gba$/i.test(file.name)||file.size<512||file.size>32*1024*1024)throw Error('Choose an unzipped .gba file up to 32 MB.');
 const [{GbaMaps},{digestBytes},{npcTemplates},{readNativeSprite,discoverNativeSprites}]=await Promise.all([
  import('./rom.js'),import('./playtest-core.js'),import('./npc.js'),import('./native-sprites.js')
 ]);
 const bytes=new Uint8Array(await file.arrayBuffer()),id=await digestBytes(bytes);
 const existing=await libraryIO('readonly',s=>s.get(id));
 if(Array.isArray(existing?.trainers))return {duplicate:true};
 const name=existing?.name||file.name.replace(/\.gba$/i,'').slice(0,120);
 const reader=new GbaMaps(bytes,file.name);
 let mapIssue=null;
 try{await reader.discover(progress);}catch(error){mapIssue=error;}
 const people=[];let skipped=0;
 if(!mapIssue)for(const row of npcTemplates(reader))try{
  people.push({...packFrames({...row,id:row.graphics,palette:row.colours}),player:row.player});
 }catch{skipped++;}
 const profile=await discoverNativeSprites(bytes,{engine:reader.engine,sourceSha256:id,progress}).catch(()=>null),pokemon=[];
 const sides=(id,side,shiny=false)=>readNativeSprite(bytes,profile,{kind:'mon',id,side,shiny});
 const pack=r=>packFrames({...r,palette:r.palettes[0]});
 const speciesIds=(profile?.speciesIds||[]).filter(id=>id>0&&profile.names[id]?.trim());
 for(const [index,species] of speciesIds.entries()){
  if(index%32===0){progress('Reading Pokémon sprites… '+index+' / '+speciesIds.length);await new Promise(r=>setTimeout(r,0));}
  try{
   const front=pack(sides(species,'front')),back=pack(sides(species,'back')),shiny=sides(species,'front',true).palettes;
   let icon=null;try{icon=pack(readNativeSprite(bytes,profile,{kind:'icon',id:species,side:'front'}));}catch{}
   pokemon.push({...front,front,back,icon,shiny});
  }catch{skipped++;}
 }
 const trainers=[];
 for(let trainer=0;trainer<(profile?.trainerCount||0);trainer++){
  if(trainer%32===0){progress('Reading trainer portraits… '+trainer+' / '+profile.trainerCount);await new Promise(r=>setTimeout(r,0));}
  try{
   const portrait=readNativeSprite(bytes,profile,{kind:'trainer',id:trainer,side:'front'});
   if(portrait.palettes.length!==1)throw Error('Trainer portrait palette count disagrees.');
   trainers.push(pack(portrait));
  }catch{skipped++;}
 }
 // Older packs did not save trainer art. Adding the same file refreshes the
 // pack without discarding previously decoded views or renaming the game.
 if(!existing&&!people.length&&!pokemon.length&&!trainers.length)throw Error('No supported sprite tables were verified for this game.');
 const complete={id,name,people:existing?.people||people,pokemon:existing?.pokemon||pokemon,trainers};
 const latest=await changeGame(id,game=>(existing&&!game)||Array.isArray(game?.trainers)?null:{...complete,name:game?.name||complete.name,people:game?.people||complete.people,pokemon:game?.pokemon||complete.pokemon});
 if(existing&&!latest)throw Error('This game was removed while its artwork was refreshing. Add it again to restore it.');
 if(Array.isArray(latest?.trainers))return {duplicate:true};
 return {people:complete.people.length,pokemon:complete.pokemon.length,trainers:trainers.length,skipped,refreshed:!!existing};
}

const searchText=value=>String(value).normalize('NFKD').replace(/\p{Mark}/gu,'').toLowerCase().trim();
const compareText=new Intl.Collator('en-AU',{numeric:true,sensitivity:'base'}).compare;
export function libraryPacks(packs){
 const counts=new Map();
 for(const pack of packs){const key=searchText(pack.name);counts.set(key,(counts.get(key)||0)+1);}
 return packs.map(pack=>({...pack,label:counts.get(searchText(pack.name))>1?`${pack.name} (${pack.id.slice(0,8)})`:pack.name}));
}
export function libraryRows(packs,{pokemon=false,trainers=false,playersOnly=false,source='all',query=''}={}){
 const q=searchText(query),terms=q?q.split(/\s+/):[];
 return libraryPacks(packs).flatMap(pack=>{
  if(source!=='all'&&source!==pack.id)return [];
  const game=searchText(pack.label),rows=trainers?(pack.trainers||[]):pokemon?pack.pokemon:pack.people;
  return rows.filter(row=>{
   if(playersOnly&&!row.player)return false;
   const key=searchText(row.name),id=searchText(row.id);
   return terms.every(t=>t.startsWith('#')?id===t.slice(1):terms.length===1&&/^\d+$/.test(t)?id===t:key.includes(t)||game.includes(t)||id===t);
  }).map(row=>({row,game:pack.label,sourceId:pack.id}));
 }).sort((a,b)=>compareText(a.row.name,b.row.name)||compareText(a.game,b.game)||compareText(String(a.row.id),String(b.row.id))||a.sourceId.localeCompare(b.sourceId));
}
