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
