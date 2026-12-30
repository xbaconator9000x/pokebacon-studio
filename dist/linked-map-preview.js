// Display-only direct seam neighbours. Never creates links, map IDs or artwork.
const DIR={north:{opposite:'south',vertical:true},south:{opposite:'north',vertical:true},west:{opposite:'east',vertical:false},east:{opposite:'west',vertical:false}};
export const MAX_LINK_NEIGHBOURS=8;
const dimensions=m=>m&&Number.isSafeInteger(m.width)&&Number.isSafeInteger(m.height)&&m.width>0&&m.height>0&&m.width<=256&&m.height<=256;
const rectIntersects=(a,b)=>a.x<b.x+b.width&&b.x<a.x+a.width&&a.y<b.y+b.height&&b.y<a.y+a.height;
export function seamPlacement(active,target,direction,offset){
 if(!dimensions(active)||!dimensions(target)||!DIR[direction]||!Number.isSafeInteger(offset)||Math.abs(offset)>1024)return null;
 const span=DIR[direction].vertical?'width':'height',start=Math.max(0,offset),end=Math.min(active[span],offset+target[span]);
 if(end<=start)return null;
 return {x:direction==='west'?-target.width:direction==='east'?active.width:offset,y:direction==='north'?-target.height:direction==='south'?active.height:offset,width:target.width,height:target.height,start,end};
}
function placeholder(active,direction,offset){
 // A short labelled marker, never a fabricated target-map footprint.
 const span=DIR[direction].vertical?active.width:active.height,start=Math.min(span-1,Math.max(0,offset)),length=Math.min(5,span-start);
 return {x:direction==='west'?-2:direction==='east'?active.width:start,y:direction==='north'?-2:direction==='south'?active.height:start,width:DIR[direction].vertical?length:2,height:DIR[direction].vertical?2:length,start,end:start+length};
}
const onEdge=(m,p,d)=>p&&Number.isInteger(p.x)&&Number.isInteger(p.y)&&p.x>=0&&p.x<m.width&&p.y>=0&&p.y<m.height&&(d==='north'?p.y===0:d==='south'?p.y===m.height-1:d==='west'?p.x===0:p.x===m.width-1);
/**
 * spatialSeam uses the editor's existing authored/native seam recogniser;
 * settings comes from the same seamSettings used by play and export.
 * nativeInfo is read-only exact ROM metadata, never source-name guessing.
 */
export function directNeighbours(project,active,{spatialSeam,settings,nativeInfo=()=>null,limit=MAX_LINK_NEIGHBOURS}={}){
 if(!dimensions(active))return [];
 const result=[],keys=new Set(),maps=new Map((project.maps||[]).map(m=>[m.id,m])),max=Math.min(MAX_LINK_NEIGHBOURS,Math.max(0,limit));
 function add(entry){if(result.length>=max||keys.has(entry.key))return;keys.add(entry.key);result.push(entry);}
 for(const link of project.links||[]){
  if(result.length>=max)break;
  if(!spatialSeam?.(link)||link.runtime)continue;
  const forward=link.from?.mapId===active.id,reverse=link.twoWay&&link.to?.mapId===active.id;
  if(!forward&&!reverse)continue;
  const target=maps.get((forward?link.to:link.from)?.mapId);if(!dimensions(target)||target===active)continue;
  const s=settings(link);if(!DIR[s?.direction])continue;
  const direction=forward?s.direction:DIR[s.direction].opposite,offset=forward?s.offset:-s.offset;
  const from=forward?link.from:link.to,to=forward?link.to:link.from,axis=DIR[direction].vertical?'x':'y';
  if(!onEdge(active,from,direction)||!onEdge(target,to,DIR[direction].opposite)||from[axis]-to[axis]!==offset)continue;
  const r=seamPlacement(active,target,direction,offset);if(!r)continue;
  add({...r,key:'map:'+target.id+':'+direction+':'+offset,mapId:target.id,label:target.name,direction,offset,extentKnown:true});
 }
 const rom=active.rom;
 // Only unchanged geometry has a trustworthy unimported native edge offset.
 if(rom&&!rom.isCopy&&!rom.generated&&active.width===rom.originalWidth&&active.height===rom.originalHeight&&!rom.sourceCells){
  const loaded=new Set((project.maps||[]).filter(m=>m.rom?.sourceId===rom.sourceId&&!m.rom.isCopy&&!m.rom.generated).map(m=>m.rom.key));
  for(const [index,edge] of (rom.connections||[]).entries()){
   if(result.length>=max)break;
   const direction=['','south','north','west','east'][edge?.direction],offset=edge?.offset;
   if(!DIR[direction]||edge.kind!==direction||!Number.isSafeInteger(offset)||Math.abs(offset)>1024||typeof edge.target!=='string'||!/^\d+\.\d+$/.test(edge.target)||loaded.has(edge.target)||rom.disabledConnections?.includes(index))continue;
   let info=null;try{info=nativeInfo(edge,index);}catch{}const known=dimensions(info),pos=known?seamPlacement(active,info,direction,offset):null;if(known&&!pos)continue;
   add({...(pos||placeholder(active,direction,offset)),key:'native:'+edge.target+':'+direction+':'+offset,nativeKey:edge.target,label:info?.label||'ROM map '+edge.target,direction,offset,extentKnown:!!pos,nativeReady:!!known});
  }
 }
 // Ambiguous footprints are marked and cannot be selected through the canvas.
 for(let i=0;i<result.length;i++)for(let j=i+1;j<result.length;j++)if(rectIntersects(result[i],result[j])){
  result[i].ambiguous=result[j].ambiguous=true;
 }
 return result;
}
export function neighbourAt(entries,x,y){
 const hits=entries.filter(e=>x>=e.x&&y>=e.y&&x<e.x+e.width&&y<e.y+e.height);
 return hits.length===1&&!hits[0].ambiguous?hits[0]:null;
}
export function neighbourCamera(cam,entry,tile=16){return {...cam,x:cam.x+entry.x*tile*cam.scale,y:cam.y+entry.y*tile*cam.scale};}
export function joinedBounds(active,entries,tile=16){
 const known=entries.filter(e=>e.extentKnown&&!e.ambiguous),left=Math.min(0,...known.map(e=>e.x)),top=Math.min(0,...known.map(e=>e.y)),right=Math.max(active.width,...known.map(e=>e.x+e.width)),bottom=Math.max(active.height,...known.map(e=>e.y+e.height));
 return{x:left*tile,y:top*tile,w:(right-left)*tile,h:(bottom-top)*tile};
}
