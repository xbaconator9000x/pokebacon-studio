const text=(v,max)=>typeof v==='string'&&v.trim().length>0&&v.length<=max;
export function validateWorldMapFolders(studio){
 const folders=studio?.folders??[];if(!Array.isArray(folders)||folders.length>300)throw Error('Invalid geography folders.');
 const ids=new Set(),maps=new Set();
 for(const f of folders){if(!f||!text(f.id,128)||ids.has(f.id)||!text(f.name,80)||f.parentId!==null&&!text(f.parentId,128)||!Array.isArray(f.mapIds)||f.mapIds.length>300)throw Error('Invalid geography folder.');ids.add(f.id);for(const id of f.mapIds){if(!text(id,128)||maps.has(id))throw Error('A project map belongs to more than one geography folder.');maps.add(id);}}
 for(const f of folders){const seen=new Set([f.id]);let parent=f.parentId;while(parent!==null){if(seen.has(parent)||!ids.has(parent))throw Error('A geography folder has a missing or cyclic parent.');seen.add(parent);parent=folders.find(x=>x.id===parent).parentId;}}
 const assigned=new Set();
 for(const p of studio?.pages||[])for(const m of p.markers||[]){if(m.folderIds===undefined)continue;if(!Array.isArray(m.folderIds)||m.folderIds.length>300)throw Error('Invalid geography folder assignment.');for(const id of m.folderIds){if(!ids.has(id)||assigned.has(id))throw Error('A geography folder is missing or assigned to more than one marker.');assigned.add(id);}}
}
export function effectiveWorldGeography(studio,mapId){
 const entries=(studio?.pages||[]).flatMap(page=>page.markers.map(marker=>({page,marker})));
 const direct=entries.find(({marker})=>marker.mapIds.includes(mapId));if(direct)return{...direct,mode:'override',folder:null};
 const folders=studio?.folders||[],seen=new Set();let f=folders.find(f=>f.mapIds.includes(mapId));while(f){if(seen.has(f.id))throw Error('Cyclic geography folder.');seen.add(f.id);const inherited=entries.find(({marker})=>marker.folderIds?.includes(f.id));if(inherited)return{...inherited,mode:'inherited',folder:f};f=f.parentId===null?null:folders.find(n=>n.id===f.parentId);}
 return null;
}
export function effectiveMarkerMaps(studio,markerId,projectMaps=[]){return projectMaps.map(m=>({map:m,geo:effectiveWorldGeography(studio,m.id)})).filter(({geo})=>geo?.marker.id===markerId);}
export function assignWorldFolders(studio,pageId,markerId,folderIds){const m=studio.pages.find(p=>p.id===pageId)?.markers.find(m=>m.id===markerId);if(!m)throw Error('Choose a geography marker.');const others=new Set(studio.pages.flatMap(p=>p.markers).filter(n=>n!==m).flatMap(n=>n.folderIds||[]));if(folderIds.some(id=>others.has(id)))throw Error('Folder already assigned elsewhere.');m.folderIds=[...folderIds];validateWorldMapFolders(studio);}
