import {readRegionMap,regionProfile,validateRegionEdits,installRegionMap,REGION_PAGES} from './region-map.js';
import {readTravel} from './travel-editor.js';
import {effectiveMarkerMaps,effectiveWorldGeography} from './world-map-geography.js';
const int=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b,hashOk=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const keyOk=k=>typeof k==='string'&&/^\d{1,3}\.\d{1,3}$/.test(k);
const fields=['x','y','width','height'];
export function validateWorldMapNativeBindings(studio){
 const regions=new Set(),sections=new Set(),maps=new Set();
 for(const p of studio?.pages||[]){
  const r=p.nativeRegion;
  if(r!==undefined){if(!r||!hashOk(r.sourceId)||!int(r.page,0,3))throw Error('Invalid native region binding.');const id=r.sourceId+':'+r.page;if(regions.has(id))throw Error('The same native region page is already bound to another designer page.');regions.add(id);}
  for(const m of p.markers||[]){const b=m.nativeBinding;if(b===undefined)continue;
   if(!r||!b||b.sourceId!==r.sourceId||b.page!==r.page||!Array.isArray(b.maps)||!b.maps.length||b.maps.length>1024||!['marker','manual'].includes(b.coordinateMode)||!['preserve','marker'].includes(b.nameMode)||!int(b.x,0,29)||!int(b.y,0,19)||!int(b.width,1,30)||!int(b.height,1,20))throw Error('Invalid native geography binding.');
   const local=new Set();for(const row of b.maps){if(!row||!keyOk(row.key)||!int(row.section,0,255)||maps.has(b.sourceId+':'+row.key))throw Error('A native map is already bound to another geography.');maps.add(b.sourceId+':'+row.key);local.add(row.section);}
   for(const section of local){const id=b.sourceId+':'+section;if(sections.has(id))throw Error('A native map section is already bound to another geography.');sections.add(id);}
  }
 }
}
export function nativeRegionCatalog(reader,hash){
 // Location bindings deliberately require a reviewed stock revision. Existing
 // discovery-based Town Map artwork remains separate.
 const p=regionProfile(hash),native=readRegionMap(reader,hash),emerald=p.engine==='emerald';
 if(!Array.isArray(reader.maps)||!reader.maps.length||reader.engine!==(emerald?'rse':'frlg'))throw Error('Discover maps in the original supported ROM before binding geography.');
 const grids=emerald?null:readTravel(reader,hash).grids,pages=emerald?['Hoenn']:REGION_PAGES;
 const first=emerald?0:88,width=emerald?28:30,height=emerald?15:20;
 const locations=new Map();
 for(const row of native.locations){const section=row.id+first,belongs=emerald?[0]:grids.flatMap((g,i)=>g.includes(section)?[i]:[]);
  if(belongs.length===1&&row.width>0&&row.height>0&&row.x>=0&&row.y>=0&&row.x+row.width<=width&&row.y+row.height<=height)locations.set(section,{...row,section,page:belongs[0]});}
 const records=reader.maps.flatMap(m=>{const row=locations.get(m.section);if(!row||!keyOk(m.key)||!Number.isInteger(m.address)||reader.u8(m.address+20)!==m.section)return[];return[{key:m.key,section:m.section,page:row.page,label:m.label||row.name,type:m.type,address:m.address}];});
 return {hash,native,pages,width,height,locations,records};
}
export function expandNativeMapGroup(catalog,page,keys){
 if(!int(page,0,catalog.pages.length-1)||!Array.isArray(keys)||!keys.length||new Set(keys).size!==keys.length)throw Error('Choose a native page and at least one actual map.');
 const selected=keys.map(key=>catalog.records.find(m=>m.key===key&&m.page===page));
 if(selected.some(m=>!m))throw Error('A map does not belong to this reviewed native region page.');
 const sections=new Set(selected.map(m=>m.section));return catalog.records.filter(m=>m.page===page&&sections.has(m.section)).map(({key,section})=>({key,section}));
}
export function makeNativeGeographyBinding(catalog,marker,{page,mapKeys,coordinateMode='marker',x=marker.x,y=marker.y,width=1,height=1,nameMode='preserve'}){
 const maps=expandNativeMapGroup(catalog,page,mapKeys),b={sourceId:catalog.hash,page,maps,coordinateMode,x,y,width,height,nameMode};
 const region={sourceId:catalog.hash,page};validateWorldMapNativeBindings({pages:[{nativeRegion:region,markers:[{nativeBinding:b}]}]});
 nativeBoundRows(catalog,marker,b);return b;
}
function nativeBoundRows(catalog,marker,b){
 const expected=expandNativeMapGroup(catalog,b.page,b.maps.map(m=>m.key));
 if(expected.length!==b.maps.length||expected.some(row=>!b.maps.some(m=>m.key===row.key&&m.section===row.section)))throw Error('The native map-section ownership has changed. Rebind this geography.');
 const coords={x:b.coordinateMode==='marker'?marker.x:b.x,y:b.coordinateMode==='marker'?marker.y:b.y,width:b.width,height:b.height};
 if(!int(coords.x,0,catalog.width-1)||!int(coords.y,0,catalog.height-1)||coords.x+coords.width>catalog.width||coords.y+coords.height>catalog.height)throw Error('Native location bounds exceed the reviewed '+catalog.width+'×'+catalog.height+' grid. Edit the binding or move the marker.');
 const rows={};for(const section of new Set(b.maps.map(m=>m.section))){const old=catalog.locations.get(section);if(!old)throw Error('The native section is no longer selectable.');rows[old.id]={name:b.nameMode==='marker'?marker.name:old.name,...coords};}
 validateRegionEdits({[catalog.hash]:{pages:{},locations:rows}});return rows;
}
export function worldMapNativeBindingCount(project,hash){return (project.worldMapStudio?.pages||[]).reduce((n,p)=>n+p.markers.filter(m=>m.nativeBinding?.sourceId===hash).length,0);}
export function materializeWorldMapBindings(project,reader,hash){
 if(!worldMapNativeBindingCount(project,hash))return project;
 validateWorldMapNativeBindings(project.worldMapStudio);
 const catalog=nativeRegionCatalog(reader,hash),region=structuredClone(project.regionMaps?.[hash]||{pages:{},locations:{}});
 for(const page of project.worldMapStudio.pages)for(const marker of page.markers){
  const b=marker.nativeBinding;if(b?.sourceId!==hash)continue;
  for(const {map:m} of effectiveMarkerMaps(project.worldMapStudio,marker.id,project.maps)){const r=m.rom;if(r?.sourceId===hash&&!r.isCopy&&!r.generated&&!b.maps.some(t=>t.key===r.key))throw Error(marker.name+': a grouped imported map is not in the native binding. Edit the binding first.');}
  for(const m of project.maps){const r=m.rom;if(r?.sourceId!==hash||r.isCopy||r.generated||!b.maps.some(t=>t.key===r.key))continue;const effective=effectiveWorldGeography(project.worldMapStudio,m.id);if(effective&&effective.marker.id!==marker.id)throw Error(m.name+': its native section is shared with '+marker.name+'. A direct override cannot split that native section. Use a different existing section or keep this override design-only without binding the shared section.');}
  for(const [id,row]of Object.entries(nativeBoundRows(catalog,marker,b))){const previous=region.locations[id];if(previous&&fields.some(k=>previous[k]!==row[k]))throw Error(marker.name+': native Town Map bounds conflict with a separate Town Map edit. Keep one owner for location '+id+'.');if(previous&&b.nameMode==='marker'&&previous.name!==row.name)throw Error(marker.name+': native Town Map names conflict with a separate Town Map edit. Keep one owner.');region.locations[id]={...row,name:previous&&b.nameMode==='preserve'?previous.name:row.name};}
 }
 validateRegionEdits({[hash]:region});return {...project,regionMaps:{...project.regionMaps,[hash]:region}};
}
export function installWorldMapLocations(project,reader,hash,output){return installRegionMap(materializeWorldMapBindings(project,reader,hash),reader,hash,output);}
