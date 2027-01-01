// Reviewed native two-era house relocation; existing actor scripts/flags stay
// authoritative. No native art or map data bundled.
import {crc32} from './zip.js';
import {sourceText,sourceBytes} from './source-archive.js';
const G='data/maps/map_groups.json',L='data/layouts/layouts.json',H='data/event_scripts.s',GATE='include/pikayellow_map_gate.h';
const OLD='data/maps/CeruleanCity_House3_Frlg/map.json';
const records=[
 {name:'PB_CeladonTradeHouse_Frlg',id:'MAP_PB_CELADON_TRADE_HOUSE',layout:'LAYOUT_PB_CELADON_TRADE_HOUSE',group:'gMapGroup_IndoorCeladon_Frlg',mapIndex:20,groupIndex:75,city:'CeladonCity_Frlg',template:'CeruleanCity_House3_Frlg',headerTemplate:'CeladonCity_House1_Frlg',srcX:41,targetX:45,exitIndex:1,gate:'MAP_CELADON_CITY_HOUSE1',include:'CeladonCity_House1_Frlg'},
 {name:'PB_CeladonTradeHouse_hns',id:'MAP_PB_CELADON_TRADE_HOUSE_HNS',layout:'LAYOUT_PB_CELADON_TRADE_HOUSE_HNS',group:'gMapGroup_IndoorCeladon_Hns',mapIndex:18,groupIndex:17,city:'CeladonCity_hns',template:'CeladonCity_House2_hns',headerTemplate:'CeladonCity_House2_hns',srcX:36,targetX:45,exitIndex:0,gate:'MAP_CELADON_CITY_HOUSE2_HNS',include:'CeladonCity_House2_hns'},
];
const pins={
'Makefile': [23472,0xf8dccacb],
'tools/mapjson/mapjson.cpp': [37747,0xd90a376a],
'tools/mapjson/required_map_defines.json': [40440,0x2b0cfcc8],
[G]: [54297,0x15fa48bf], [L]: [615576,0x492c0d2e],
[H]: [141594,0xce914d82], [GATE]: [38080,0x59be6b93],
'data/maps/CeladonCity_Frlg/map.json': [10359,0xa2b49a35],
'data/maps/CeladonCity_hns/map.json': [13430,0xc60ab212],
[OLD]: [1817,0xe9b503ba],
'data/maps/CeladonCity_House1_Frlg/map.json': [2233,0x240e08ad],
'data/maps/CeladonCity_House2_hns/map.json': [1096,0x0a3ddf5d],
'data/pikayellow/maps/CeruleanCity_House3_Frlg/scripts.inc': [1467,0x3724b3b5],
'data/maps/CeruleanCity_House3_Frlg/scripts.inc': [1451,0x8f05a190],
'data/layouts/CeladonCity_Frlg/map.bin': [4800,0x97a99c5e],
'data/layouts/CeladonCity_hns/map.bin': [4800,0xf309ea48],
'data/layouts/House1_Frlg/map.bin': [198,0x21cd5f17],
'data/layouts/House1_Frlg/border.bin': [8,0x57f9e456],
'data/layouts/CeladonCity_House2_hns/map.bin': [260,0x38a485ce],
'data/layouts/CeladonCity_House2_hns/border.bin': [8,0x57f9e456],
};
const fail=m=>{throw Error('Trade house: '+m)};
const text=(f,p)=>sourceText(f.get(p));
const json=(f,p)=>JSON.parse(text(f,p));
const mapPath=name=>'data/maps/'+name+'/map.json';
const put=(f,p,v)=>f.set(p,sourceBytes(JSON.stringify(v,null,2)+'\n'));
const clone=(f,p)=>new Uint8Array(f.get(p));
const replace=(s,a,b)=>{if(s.split(a).length!==2)fail('Native include or gate anchor changed.');return s.replace(a,b);};
const word=(b,w,x,y)=>new DataView(b.buffer,b.byteOffset,b.byteLength).getUint16((y*w+x)*2,true);
function pin(f){for(const[p,[n,c]]of Object.entries(pins))if(!(f.get(p) instanceof Uint8Array)||f.get(p).length!==n||crc32(f.get(p))!==c)fail('Reviewed source differs: '+p);}
function walk(b,w,x,y){return ((word(b,w,x,y)>>10)&3)===0;}
function plan(f,engine){
 if(engine!=='pokeemerald'||!/^\s*BUILD_NAME\s*:=\s*pikayellow\s*$/m.test(text(f,'Makefile')))fail('Use the reviewed Yellow combined source.');
 pin(f);const groups=json(f,G),layouts=json(f,L),old=json(f,OLD),required=json(f,'tools/mapjson/required_map_defines.json');
 if(old.object_events.length!==2||old.object_events[0].script!=='CeruleanCity_House3_EventScript_Dontae'||old.object_events[1].script!=='CeruleanCity_House3_EventScript_OldWoman')fail('Original occupants changed.');
 for(const r of records){
  if(groups.group_order[r.groupIndex]!==r.group||groups[r.group].length!==r.mapIndex||groups[r.group].includes(r.name)||layouts.layouts.some(x=>x.id===r.layout)||required.required_maps.some(x=>x[0]===r.id||x[1]===r.groupIndex)||required.required_layouts.includes(r.layout))fail('New native ID or group changed.');
  const city=json(f,mapPath(r.city)),t=json(f,mapPath(r.template)),l=layouts.layouts.find(x=>x.id===city.layout),room=layouts.layouts.find(x=>x.id===t.layout);
  if(l.width!==60||l.height!==40||city.warp_events.some(x=>x.x===r.targetX&&x.y===29))fail('Exterior doorway already changed.');
  if([...city.object_events,...city.coord_events,...city.bg_events].some(x=>x.x>=r.targetX-1&&x.x<=r.targetX+1&&x.y>=28&&x.y<=31))fail('Exterior footprint contains an event.');
  const originalDoor=city.warp_events.find(x=>x.x===r.srcX&&x.y===29),b=f.get(l.blockdata_filepath);
  if(!originalDoor||word(b,60,r.srcX,29)!==0x043d||word(b,60,r.targetX,29)!==0x06f9||!walk(b,60,r.targetX,30))fail('Native door/wall/apron mismatch.');
  const interior=f.get(room.blockdata_filepath),exit=t.warp_events[r.exitIndex];
  if(!exit||!walk(interior,room.width,exit.x,exit.y)||word(interior,room.width,exit.x,exit.y)!==0x3147)fail('Native centre exit mismatch.');
  const actors=r.groupIndex===75?old.object_events.map(a=>[a.x,a.y]):[[2,2],[8,5]];
  if(!actors.every(([x,y])=>walk(interior,room.width,x,y)))fail('Actor position blocked.');
  for(const p of [mapPath(r.name),'data/maps/'+r.name+'/scripts.inc','data/layouts/'+r.name+'/map.bin','data/layouts/'+r.name+'/border.bin'])if(f.has(p))fail('Destination already exists.');
 }
 return {groups,layouts,old};
}
export function inspectSourceTradeHouse(f,engine){try{plan(f,engine);return true}catch{return false}}
export function validateSourceTradeHouse(s){if(s?.sourceTradeHouse===undefined)return;const q=s.sourceTradeHouse;if(!q||Object.keys(q).length!==1||q.version!==1)fail('Invalid queued relocation');}
export function applySourceTradeHouse(original,files,engine,s){
 validateSourceTradeHouse(s);if(s?.sourceTradeHouse===undefined)return files;
 plan(original,engine);const {groups,layouts,old}=plan(files,engine),out=new Map(files);
 let host=text(files,H),gate=text(files,GATE);
 for(const r of records){
  const city=json(files,mapPath(r.city)),t=json(files,mapPath(r.template)),header=json(files,mapPath(r.headerTemplate)),l=layouts.layouts.find(x=>x.id===city.layout),room=layouts.layouts.find(x=>x.id===t.layout),b=clone(files,l.blockdata_filepath),v=new DataView(b.buffer),idx=city.warp_events.length;
  // Copy exactly one existing same-bank entrance footprint onto the blank
  // facade without copying roofs or shifting any existing tile or warp ID.
  for(let y=28;y<=31;y++)for(let dx=-1;dx<=1;dx++)v.setUint16(((y*60+r.targetX+dx)*2),word(files.get(l.blockdata_filepath),60,r.srcX+dx,y),true);
  city.warp_events.push({x:r.targetX,y:29,elevation:0,dest_map:r.id,dest_warp_id:String(r.exitIndex)});
  put(out,mapPath(r.city),city);out.set(l.blockdata_filepath,b);
  groups[r.group].push(r.name);
  const folder='data/layouts/'+r.name;
  layouts.layouts.push({...room,id:r.layout,name:r.name+'_Layout',border_filepath:folder+'/border.bin',blockdata_filepath:folder+'/map.bin'});
  out.set(folder+'/border.bin',clone(files,room.border_filepath));out.set(folder+'/map.bin',clone(files,room.blockdata_filepath));
  const actors=structuredClone(old.object_events);
  if(r.groupIndex===17){actors[0].x=2;actors[0].y=2;actors[1].x=8;actors[1].y=5;}
  const interior={...t,id:r.id,name:r.name,layout:r.layout,region_map_section:header.region_map_section,music:header.music,
    object_events:actors,warp_events:t.warp_events.map(e=>({...e,dest_map:city.id,dest_warp_id:String(idx)})),coord_events:[],bg_events:[]};
  put(out,mapPath(r.name),interior);const script='data/maps/'+r.name+'/scripts.inc';
  out.set(script,sourceBytes(r.name+'_MapScripts::\n\t.byte 0\n'));
  // Both FRLG script include branches must remain valid. The existing trade
  // globals are preserved in the original script, so no duplicate trade.
  for(const pre of r.groupIndex===75?['data/pikayellow/maps/','data/maps/']:['data/maps/']){
   const anchor='\t.include "'+pre+r.include+'/scripts.inc"';
   host=replace(host,anchor,anchor+'\n\t.include "'+script+'"');
  }
  const anchor='    case '+r.gate+':\n';
  gate=replace(gate,anchor,anchor+'    case '+r.id+':\n');
 }
 put(out,G,groups);put(out,L,layouts);out.set(H,sourceBytes(host));out.set(GATE,sourceBytes(gate));
 // Only move the objects. The native scripts stay available for the new map.
 old.object_events=[];put(out,OLD,old);
 return out;
}
export const tradeHouseReport=Object.freeze(records.map(r=>({map:r.city,newMap:r.name,door:[45,29],mapGroup:r.groupIndex,mapIndex:r.mapIndex})));
