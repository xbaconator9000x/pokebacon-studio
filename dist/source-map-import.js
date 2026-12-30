// Import maps straight from an attached decomp source project, with no ROM.
// Each map becomes an ordinary editable project map. The artwork is rendered
// once per tileset pair from the source's own tile sheets and palettes, so what
// you see is what the compiled game draws. Source files are only read.
import{sourceMapNames,sourceMapView,sourceMapArtwork,blockCollision,blockElevation,blockMetatile}from'./decomp-project.js';
import{newMap,uid}from'./model.js';import{saveSeamLink}from'./map-seams.js';import{sourceEventSprite}from'./source-event-semantics.js';import{crc32}from'./zip.js';import{setMovement}from'./world-model.js';
export const MAX_SOURCE_IMPORT=300;
const defaults={names:sourceMapNames,view:sourceMapView,artwork:sourceMapArtwork};
export function listSourceMaps(files,io=defaults){try{return[...io.names(files)].sort((a,b)=>a.localeCompare(b));}catch{return[];}}
const hash=text=>{let h=2166136261;for(let i=0;i<text.length;i++)h=Math.imul(h^text.charCodeAt(i),16777619);return(h>>>0).toString(16);};
export async function importSourceMaps(project,files,names,{encodeAtlas,archiveId=null,io=defaults,progress=()=>{}}={}){
 if(!Array.isArray(names)||!names.length)throw Error('Choose at least one map.');
 if(project.maps.length+names.length>MAX_SOURCE_IMPORT)throw Error('This would pass the '+MAX_SOURCE_IMPORT+' map limit. Choose fewer maps or start another project.');
 const views=[],failed=[];
 for(const[i,name]of names.entries()){progress('Reading '+name+' ('+(i+1)+'/'+names.length+')…');try{views.push({name,view:io.view(files,name)});}catch(e){failed.push({name,reason:e.message});}}
 if(!views.length)throw Error('None of these maps could be read: '+failed.slice(0,3).map(f=>f.name+' ('+f.reason+')').join('; '));
 const tiles=project.maps.reduce((n,m)=>n+m.width*m.height,0)+views.reduce((n,v)=>n+v.view.width*v.view.height,0);
 if(tiles>400000)throw Error('These maps would pass the project tile limit. Choose fewer or smaller maps.');
 const groups=new Map();
 for(const v of views){const key=v.view.primaryTileset+'|'+v.view.secondaryTileset;let g=groups.get(key);if(!g)groups.set(key,g={key,first:v.name,ids:new Set(),members:[]});g.members.push(v);for(const b of v.view.blocks)g.ids.add(blockMetatile(b));}
 const assets=[],atlas=new Map(),have=new Set(project.assets.map(a=>a.id));
 for(const g of groups.values()){
  progress('Drawing tiles for '+g.first+'…');
  let art;try{art=await io.artwork(files,g.first,[...g.ids].sort((a,b)=>a-b),{allowUnavailable:true});}catch(e){for(const m of g.members)failed.push({name:m.name,reason:e.message});g.dead=true;continue;}
  const rows=Math.ceil((Math.max(...g.ids)+1)/16),pixels=new Uint8ClampedArray(256*rows*16*4);
  for(const[id,rgba]of art){const x0=id%16*16,y0=Math.floor(id/16)*16;for(let y=0;y<16;y++)pixels.set(rgba.subarray(y*64,y*64+64),((y0+y)*256+x0)*4);}
  const ids=[...g.ids].sort((a,b)=>a-b).join(','),id='src-'+hash((archiveId||'')+'|'+g.key+'|'+ids)+'-'+crc32(new Uint8Array(pixels.buffer)).toString(16),title=g.key.replaceAll('|',' + ');
  if(!have.has(id)){assets.push({id,name:'Source tiles · '+title,width:256,height:rows*16,tileSize:16,data:await encodeAtlas({width:256,height:rows*16,pixels}),category:'Source tiles'});have.add(id);}
  atlas.set(g.key,{id,drawn:new Set(art.keys())});
 }
 const maps=[],connectionRows=[];
 for(const g of groups.values()){
  if(g.dead)continue;const a=atlas.get(g.key);
  for(const{name,view}of g.members){
   const map=newMap(name,view.width,view.height);map.background='#000000';map.world={x:(project.maps.length+maps.length)%4*280,y:Math.floor((project.maps.length+maps.length)/4)*240};
   for(let i=0;i<view.blocks.length;i++){
    const word=view.blocks[i],id=blockMetatile(word),x=i%view.width,y=Math.floor(i/view.width),collision=blockCollision(word);
    if(a.drawn.has(id))map.layers.ground[i]={a:a.id,sx:id%16*16,sy:Math.floor(id/16)*16,size:16};
    setMovement(map,x,y,{mode:collision?'block':'walk',elevation:blockElevation(word)});
   }
   for(const event of view.events||[]){
    if(!['object_events','warp_events','coord_events','bg_events'].includes(event.list)||!Number.isInteger(event.x)||!Number.isInteger(event.y)||event.x<0||event.y<0||event.x>=map.width||event.y>=map.height)continue;
    const semantic=event.semantic||{label:event.label||event.list,graphics:{kind:'unresolved',label:event.label||event.list},movement:{kind:'unresolved',label:'Not an actor'},interaction:{kind:'unresolved',ordered:false,actions:[],reason:'Original source event; use the attached source to edit supported fields.'}};let previewAssetId=null;try{const art=await sourceEventSprite(files,semantic.graphics?.art);if(art){const id='src-event-'+hash((archiveId||'')+'|'+semantic.graphics.symbol+'|'+crc32(new Uint8Array(art.rgba.buffer)));if(!have.has(id)&&project.assets.length+assets.length<512){assets.push({id,name:semantic.label+' · source event',width:art.width,height:art.height,tileSize:16,data:await encodeAtlas({width:art.width,height:art.height,pixels:art.rgba}),category:'Source events'});have.add(id);}if(have.has(id))previewAssetId=id;}}catch{}
    map.markers.push({id:uid(),x:event.x,y:event.y,kind:event.list==='object_events'?'npc':event.list==='bg_events'?'sign':'event',title:semantic.label,text:[semantic.movement?.label,...(semantic.interaction?.actions||[]).map(a=>a.label)].filter(Boolean).join(' · '),sourceEvent:{archiveId,mapName:name,list:event.list,index:event.index,identity:event.identity,semantic,previewAssetId}});
   }
   map.notes='Copied from the source project map '+name+' ('+view.primaryTileset+' + '+view.secondaryTileset+'). This is an editable copy. It does not change the source files.';
   map.sourceImport={name,archiveId,primary:view.primaryTileset,secondary:view.secondaryTileset};connectionRows.push({map,rows:view.connections||[]});
   maps.push(map);
  }
 }
 if(project.assets.length+assets.length>512)throw Error('This would pass the project image limit. Choose maps that share tilesets, or start another project.');
 // Copied maps retain only exact reciprocal cardinal edges recognized by the
 // source map reader. No source or previously authored link is mutated.
 const links=[],edgeKeys=new Set(),dir={up:'north',down:'south',left:'west',right:'east'},temp={maps:[...project.maps,...maps],links:[...project.links]};
 if(archiveId)for(const {map,rows} of connectionRows)for(const r of rows){if(!dir[r.direction])continue;const candidates=maps.filter(m=>m.sourceImport?.name===r.targetName),prior=project.maps.filter(m=>m.sourceImport?.archiveId===archiveId&&m.sourceImport.name===r.targetName),target=candidates.length===1?candidates[0]:candidates.length?null:prior.length===1?prior[0]:null;if(!target||target===map)continue;const opposite={up:'down',down:'up',left:'right',right:'left'},key=map.id<target.id?map.id+'|'+r.direction+'|'+target.id:target.id+'|'+opposite[r.direction]+'|'+map.id;if(edgeKeys.has(key))continue;try{const link=saveSeamLink(temp,{from:{mapId:map.id},to:{mapId:target.id},seam:{direction:dir[r.direction],offset:r.offset},twoWay:true,label:'Source map edge'});links.push(link);edgeKeys.add(key);}catch{/* An existing authored edge or unsupported geometry is left untouched. */}}
 return{maps,assets,failed,links};
}
