import {readRegionMap,validateRegionEdits} from './region-map.js';
import {nativeRegionCatalog,materializeWorldMapBindings} from './world-map-native-bindings.js';
export const EMERALD_ART_SOURCE='a9dec84dfe7f62ab2220bafaef7479da0929d066ece16a6885f6226db19085af';
// Emerald's native 64×64 affine map is split into storage quadrants by the
// existing writer, NOT four independent geographical pages. All 28×15
// Hoenn location cells lie in quadrant 0 at offset (1,2).
export const HOENN_NATIVE_ART={offsetX:1,offsetY:2,width:32,height:32,maxX:27,maxY:14,page:0,terrain:{water:0,land:51,forest:6},route:{land:52,water:77},marker:{town:13,city:20}};
const int=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;
const same=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((v,i)=>v===b[i]);
const a=HOENN_NATIVE_ART;
function index(x,y,label='Design cell'){if(!int(x,0,a.maxX)||!int(y,0,a.maxY))throw Error(label+' is outside the reviewed Hoenn drawable grid (x 0–27, y 0–14).');return(y+a.offsetY)*a.width+x+a.offsetX;}
function footprint(x,y,w,h){return Array.from({length:w*h},(_,i)=>index(x+i%w,y+Math.floor(i/w),'Settlement footprint'));}
function walk(x,y,tx,ty,visit){if(x!==tx&&y!==ty)throw Error('Native-compatible Hoenn routes must be axis-aligned or orthogonal.');const dx=Math.sign(tx-x),dy=Math.sign(ty-y);for(;;x+=dx,y+=dy){visit(x,y);if(x===tx&&y===ty)break;}}
export function emeraldArtworkSource(reader,hash){if(hash!==EMERALD_ART_SOURCE)throw Error('The Hoenn designer artwork adapter requires exact stock English Emerald.');const n=readRegionMap(reader,hash);if(n.profile.engine!=='emerald'||n.bpp!==8||n.width!==32||n.height!==32||n.pages.length!==4||[...Object.values(a.terrain),...Object.values(a.route),...Object.values(a.marker),201,102,120,75,76].some(w=>!n.pages[0].includes(w)))throw Error('The reviewed Hoenn original tiles are missing. Reopen the source ROM.');return n;}
export function buildHoennArtworkPlan(project,reader,hash,pageId,options={}){
 const n=emeraldArtworkSource(reader,hash),p=project.worldMapStudio?.pages?.find(q=>q.id===pageId);if(!p)throw Error('Choose an existing manual World Map page.');if(p.nativeRegion&&(p.nativeRegion.sourceId!==hash||p.nativeRegion.page!==0))throw Error('The designer page belongs to a different source or geography. Emerald has one Hoenn region, not four game pages.');
 if(p.backgroundAssetId)throw Error('Background images are design-only in native Hoenn.');for(const [key,rows]of [['terrain',p.terrain],['links',p.links],['markers',p.markers]])if(rows.length&&p.visible?.[key]===false)throw Error('Make the '+key+' layer visible before native preview.');
 const mode=options.routeModes||{};if(Object.keys(mode).some(k=>!p.links.some(l=>l.id===k))||Object.values(mode).some(v=>!Object.hasOwn(a.route,v)))throw Error('Invalid native route selection.');
 const opts={routeModes:Object.fromEntries(p.links.map(l=>[l.id,mode[l.id]||'land'])),allowDecorative:options.allowDecorative===true,replaceStaged:options.replaceStaged===true};
 const stock=n.pages[0],base=[...(project.regionMaps?.[hash]?.pages?.[0]||stock)];if(base.length!==1024||base.some(w=>!int(w,0,232+(project.regionMaps?.[hash]?.customTiles?.length||0))))throw Error('Invalid staged Hoenn artwork.');const cells=[...base],writes=new Map(),originalOwners=new Map(),allowedOld=new Set(),placements=[],occupied=new Map(),decorative=[];
 const catalog=p.markers.some(m=>m.nativeBinding)?nativeRegionCatalog(reader,hash):null,resolved=catalog?materializeWorldMapBindings(project,reader,hash).regionMaps?.[hash]?.locations||{}:{};
 // Stock settlement art is a known set of 16 native location records.
 // Towns can have a blue land/water background; cities use red single- or
 // two-cell capsules. Read exact original footprint, never substitute halves.
 for(const row of n.locations.slice(0,16))for(const i of footprint(row.x,row.y,row.width,row.height)){if(originalOwners.has(i))throw Error('Unexpected overlapping stock Hoenn settlements.');originalOwners.set(i,row.id);}
 const terrain=new Map(p.terrain.map(t=>[t.x+','+t.y,t]));
 for(const m of p.markers){
  index(m.x,m.y,m.name);if(m.assetId)throw Error(m.name+': custom marker artwork is design-only in this native plan.');if(!['town','city','route'].includes(m.kind))throw Error(m.name+': no reviewed native '+m.kind+' art. Use town, city or route.');
  const b=m.nativeBinding,sections=[...new Set(b?.maps.map(r=>r.section)||[])];if(b&&(b.sourceId!==hash||b.page!==0))throw Error(m.name+': binding belongs to another native source.');
  if(b&&((b.coordinateMode==='marker'?m.x:b.x)!==m.x||(b.coordinateMode==='marker'?m.y:b.y)!==m.y))throw Error(m.name+': align the manual native marker coordinates with the designer.');
  if(m.kind==='route'){if(b&&(b.width!==1||b.height!==1||sections.some(s=>s<16)))throw Error(m.name+': this route art requires a one-cell non-settlement native binding.');continue;}
  let w=1,h=1,words=[a.marker[m.kind]],owner=null,oldCells=[];
  if(b){if(sections.length!==1)throw Error(m.name+': choose one existing native settlement section for the artwork. Interiors sharing that section remain grouped.');owner=sections[0];const old=catalog.locations.get(owner),row=old&&resolved[old.id];if(!old||owner>=16||!row||row.x!==m.x||row.y!==m.y||b.width!==old.width||b.height!==old.height||(owner<7?'town':'city')!==m.kind)throw Error(m.name+': keep its original native settlement kind and exact width/height.');
   w=old.width;h=old.height;oldCells=footprint(old.x,old.y,w,h);words=oldCells.map(i=>stock[i]);const expected=w===2?[75,76]:h===2?[102,120]:owner<7?[13,201]:[20];if(w*h===1?!expected.includes(words[0]):!same(words,expected))throw Error(m.name+': source settlement footprint art is not reviewed.');
   if(old.x!==m.x||old.y!==m.y){const dest=new Set(footprint(m.x,m.y,w,h));for(const i of oldCells){if(dest.has(i))continue;const x=i%32-1,y=Math.floor(i/32)-2,t=terrain.get(x+','+y);if(!t||!Object.hasOwn(a.terrain,t.kind))throw Error(m.name+': paint explicit compatible terrain over every vacated settlement cell ('+x+', '+y+').');allowedOld.add(i);}}
  }else decorative.push(m.name);
  const indices=footprint(m.x,m.y,w,h);for(const i of indices){if(occupied.has(i))throw Error(m.name+': settlement artwork overlaps another designed settlement.');if(originalOwners.has(i)&&originalOwners.get(i)!==owner)throw Error(m.name+': would cover a different existing native settlement.');occupied.set(i,m.id);}
  placements.push({m,indices,words});
 }
 if(decorative.length&&!opts.allowDecorative)throw Error('Unbound decorative markers ('+decorative.join(', ')+') do not add native locations or Fly destinations. Explicitly allow decorative markers.');
 function put(i,word,kind){cells[i]=word;writes.set(i,kind);}
 for(const t of p.terrain){if(!Object.hasOwn(a.terrain,t.kind))throw Error('No reviewed native '+t.kind+' terrain. Choose land, forest or water.');put(index(t.x,t.y),a.terrain[t.kind],'terrain');}
 for(const l of p.links){if(!['straight','orthogonal'].includes(l.path)||l.dashed||l.width!==4||l.color!==p.colors.route)throw Error('Hoenn native-compatible routes use default width and colour, solid straight axis-aligned or orthogonal paths only.');const from=p.markers.find(m=>m.id===l.from),to=p.markers.find(m=>m.id===l.to);if(!from||!to)throw Error('Missing route endpoint.');const visit=(x,y)=>{const i=index(x,y,'Route');if(occupied.has(i)||(x===from.x&&y===from.y)||(x===to.x&&y===to.y))return;put(i,a.route[opts.routeModes[l.id]],'route');};if(l.path==='orthogonal'){walk(from.x,from.y,to.x,from.y,visit);walk(to.x,from.y,to.x,to.y,visit);}else walk(from.x,from.y,to.x,to.y,visit);}
 for(const m of p.markers.filter(m=>m.kind==='route')){const i=index(m.x,m.y,m.name);if(occupied.has(i))throw Error(m.name+': route marker overlaps settlement artwork.');const modes=[...new Set(p.links.filter(l=>l.from===m.id||l.to===m.id).map(l=>opts.routeModes[l.id]))];if(modes.length>1)throw Error(m.name+': mixed land and water route junction requires separate cells.');put(i,a.route[modes[0]||'land'],'marker');}
 for(const {indices,words}of placements)indices.forEach((i,j)=>put(i,words[j],'marker'));
 for(const [i,owner]of originalOwners)if(writes.has(i)&&cells[i]!==stock[i]&&!allowedOld.has(i)&&!occupied.has(i))throw Error('Native artwork would erase an existing settlement: '+n.locations[owner].name+'. Bind it and explicitly replace the vacated cells instead.');
 const conflicts=[...writes.keys()].filter(i=>base[i]!==stock[i]&&cells[i]!==base[i]);if(conflicts.length&&!opts.replaceStaged)throw Error(conflicts.length+' touched tiles overlap previously staged native artwork. Explicitly allow replacing them.');
 const changes=[...writes].filter(([i])=>base[i]!==cells[i]).map(([i,kind])=>({index:i,x:i%32-1,y:Math.floor(i/32)-2,kind,before:base[i],after:cells[i]}));validateRegionEdits({[hash]:{pages:{0:cells},locations:{}}});
 return{sourceId:hash,pageId,options:opts,cells,base,changes,decorative,conflicts:conflicts.length,design:JSON.stringify(p)};
}
export function stageHoennArtwork(project,reader,hash,reviewed){const fresh=buildHoennArtworkPlan(project,reader,hash,reviewed.pageId,reviewed.options);if(reviewed.sourceId!==hash||fresh.design!==reviewed.design||!same(fresh.base,reviewed.base)||!same(fresh.cells,reviewed.cells))throw Error('The design, source or native art changed after preview. Review again.');if(!fresh.changes.length)return false;const region=structuredClone(project.regionMaps?.[hash]||{pages:{},locations:{}});region.pages[0]=fresh.cells;validateRegionEdits({[hash]:region});project.regionMaps??={};project.regionMaps[hash]=region;return true;}
