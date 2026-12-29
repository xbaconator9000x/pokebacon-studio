// Reviewed source-only neighbour house extension. All map/art data is reused from
// the attached campaign, not shipped with Studio. Existing engine IDs are append-only.
import {crc32} from './zip.js';
import {validateDialogueText} from './source-map-dialogue.js';
import {readFieldDialogueMetrics,fitFieldDialogue,measureFieldDialogue} from './native-dialogue-composer.js';
const enc=new TextEncoder(),dec=new TextDecoder(),bytes=v=>enc.encode(v),txt=(files,p)=>dec.decode(files.get(p)),json=(files,p)=>JSON.parse(txt(files,p));
const map='data/maps/PalletTown_Frlg/map.json',cells='data/layouts/PalletTown_Frlg/map.bin',
 room='data/maps/PalletTown_RivalsHouse_Frlg/map.json',roomCells='data/layouts/PalletTown_RivalsHouse_Frlg/map.bin',
 roomBorder='data/layouts/PalletTown_RivalsHouse_Frlg/border.bin',groups='data/maps/map_groups.json',layouts='data/layouts/layouts.json',
 host='data/event_scripts.s',gate='include/pikayellow_map_gate.h',name='PB_PalletNeighbourHouse_Frlg',mapId='MAP_PB_PALLET_NEIGHBOUR_HOUSE',
 layoutId='LAYOUT_PB_PALLET_NEIGHBOUR_HOUSE',folder='data/maps/'+name,layoutFolder='data/layouts/'+name;
const group='gMapGroup_IndoorPallet_Frlg',door={x:25,y:7},sign={x:23,y:7},inside={x:4,y:8},resident={x:10,y:6};
const allowedPins={
 'Makefile':[[23439,0x3128c3c5]],'tools/mapjson/mapjson.cpp':[[37747,0xd90a376a]],'tools/mapjson/required_map_defines.json':[[40440,0x2b0cfcc8]],
 [groups]:[[54238,0xac477b4d]],[layouts]:[[614564,0x6c4dd0c4]],[map]:[[4203,0xb972c59b],[4661,0xddd2c80a]],[cells]:[[960,0x7154f42a]],
 [room]:[[2544,0x6053edf5]],[roomCells]:[[260,0x5e5c6ae1]],[roomBorder]:[[8,0x57f9e456]],[host]:[[141224,0xc5457d55]],[gate]:[[38009,0x9465555d]],
 'data/maps/Route1_Frlg/map.json':[[1746,0x997dd12d]],'data/maps/Route21_North_Frlg/map.json':[[3250,0xe0739baf]],
 'data/layouts/Route1_Frlg/map.bin':[[1920,0xfb5c269e]],'data/layouts/Route21_North_Frlg/map.bin':[[2400,0xe8e18456]],
 'data/layouts/PalletTown_Frlg/border.bin':[[8,0x19b0cc94]],
 'data/tilesets/primary/building_frlg/metatile_attributes.bin':[[2560,0x5e7b20b6]],'data/tilesets/secondary/pallet_town_frlg/metatile_attributes.bin':[[356,0xa281ccd5]],
 'data/tilesets/primary/general_frlg/metatiles.bin':[[10240,0xbd04732a]],'data/tilesets/secondary/pallet_town_frlg/metatiles.bin':[[1424,0xa3c92c69]],
 'data/tilesets/primary/building_frlg/metatiles.bin':[[10240,0xd190837d]],'data/tilesets/secondary/generic_building_2_frlg/metatiles.bin':[[2944,0xfc14bd63]],
 'data/tilesets/secondary/generic_building_2_frlg/metatile_attributes.bin':[[736,0x039f629d]],'charmap.txt':[[23512,0x19eb33d0]],
};
const error=msg=>{throw Error('Neighbour house: '+msg);};
const pin=(files,p,list)=>list.some(([n,c])=>files.get(p)?.length===n&&crc32(files.get(p))===c);
const property=(files,p)=>new DataView(files.get(p).buffer,files.get(p).byteOffset,files.get(p).byteLength);
function appendJson(files,p,old,next){if(JSON.stringify(old,null,2)+'\n'!==txt(files,p))error('Source table formatting is not reviewed: '+p);files.set(p,bytes(JSON.stringify(next,null,2)+'\n'));}
export const NEIGHBOUR_DIALOGUE=[
 ['greenGreeting','Green greets a boy player',"GREEN: Hi, {PLAYER}!\\pProfessor Oak said I can get my starter soon. I can't wait!"],
 ['redGreeting','Red greets a girl player',"RED: Hi, {PLAYER}!\\pProfessor Oak said I can get my starter soon. I'm really excited!"],
 ['greenSign',"Green's house sign","GREEN's house"],
 ['redSign',"Red's house sign","RED's house"],
];
export function defaultNeighbourDialogue(files){const m=readFieldDialogueMetrics(files);return Object.fromEntries(NEIGHBOUR_DIALOGUE.map(([key,,value])=>[key,fitFieldDialogue(value,m)]));}
export function validateSourceNeighbourHouse(s){const r=s?.sourceNeighbourHouse;if(r===undefined)return;if(!r||r.version!==1||r.placement!=='east'||
 Object.keys(r).sort().join(',')!=='dialogue,placement,version'||!r.dialogue||Object.keys(r.dialogue).length!==NEIGHBOUR_DIALOGUE.length||
 NEIGHBOUR_DIALOGUE.some(([k])=>typeof r.dialogue[k]!=='string'||!r.dialogue[k].length||r.dialogue[k].length>512))error('Invalid queued house or dialogue.');}
export function validateNeighbourDialogue(files,dialogue){
 const m=readFieldDialogueMetrics(files);if(!m)error('Native font metrics are unavailable.');
 for(const [k]of NEIGHBOUR_DIALOGUE){
  const raw=validateDialogueText(dialogue[k],txt(files,'charmap.txt'));
  if(/\{(?!PLAYER\})/.test(raw))error('Only the player-name placeholder is supported here.');
  for(const page of raw.split('\\p')){if(!page)error('Empty text page.');for(const line of page.split(/\\[nl]/)){if(!line||measureFieldDialogue(line,m)>m.width)error('Fit each line inside the native field message width.');}}
 }
}
function checkProfile(files,engine){
 if(engine!=='pokeemerald'||!files.has('include/constants/pikayellow_campaign.h')||!/^\s*BUILD_NAME\s*:=\s*pikayellow\s*$/m.test(txt(files,'Makefile')))error('Choose the reviewed combined Kanto/Johto Yellow source.');
 for(const [p,list]of Object.entries(allowedPins))if(!pin(files,p,list))error('Source binding changed: '+p);
 const m=json(files,map),r=json(files,room),g=json(files,groups),l=json(files,layouts);
 const out=l.layouts.find(v=>v.id===m.layout),inn=l.layouts.find(v=>v.id===r.layout); 
 if(out.width!==24||out.height!==20||inn.width!==13||inn.height!==10||g.group_order.indexOf(group)!==69||g[group].length!==4||
 !g[group].includes(r.name)||g[group].some(n=>n===name)||l.layouts.some(a=>a.id===layoutId||a.name===name+'_Layout')||
 [...files.keys()].some(p=>p.startsWith(folder+'/')||p.startsWith(layoutFolder+'/')))error('Room identity or native dimensions changed.');
 if(m.warp_events.length!==3||m.bg_events.length!==5||m.connections.length!==2||m.connections.some(c=>!['up','down'].includes(c.direction)||c.offset!==0))error('Original town connection or warp table changed.');
 const reserved=json(files,'tools/mapjson/required_map_defines.json');
 if(reserved.required_maps.some(r=>r[0]===mapId||r[1]===69)||reserved.required_layouts.includes(layoutId))error('Native map or layout ID is reserved.');
 // The original rival door and centre exit must use real, actionable native behaviour.
 if((property(files,'data/tilesets/secondary/pallet_town_frlg/metatile_attributes.bin').getUint32((0x2a3-640)*4,true)&0xff)!==0x69||
 (property(files,'data/tilesets/primary/building_frlg/metatile_attributes.bin').getUint32(0x13*4,true)&0xff)!==0x65)error('Door/exit native behaviour changed.');
 const outBytes=property(files,cells),inBytes=property(files,roomCells);
 if(outBytes.getUint16((15+7*24)*2,true)!==0x06a3||inBytes.getUint16((4+8*13)*2,true)!==0x3013||inBytes.getUint16((10+6*13)*2,true)!==0x3001)error('Door, rug, or resident position changed.');
 return {map:m,room:r,groups:g,layouts:l,out,inn,width:34,height:20,door,sign,inside,resident,newMapId:mapId,newMapName:name,groupIndex:69,mapIndex:4,layoutIndex:l.layouts.length+1};
}
export function inspectSourceNeighbourHouse(files,engine){try{return checkProfile(files,engine);}catch{return null;}}
/** Insert an independent lot on the east edge, never shift existing terrain,
 * actors, exits or seam coordinates. Native tile words retain collision/height. */
export function extendNeighbourLot(original){
 if(!(original instanceof Uint8Array)||original.length!==960)error('Expected the reviewed 24×20 town.');
 const src=new DataView(original.buffer,original.byteOffset,original.byteLength),out=new Uint8Array(34*20*2),dst=new DataView(out.buffer),at=(x,y)=>src.getUint16((y*24+x)*2,true),put=(x,y,v)=>dst.setUint16((y*34+x)*2,v,true);
 for(let y=0;y<20;y++){
  for(let x=0;x<=20;x++)put(x,y,at(x,y));
  // Join the path rather than retaining its old eastern grass edge.
  put(21,y,y<2||y>=17?at(21,y):y===2?0x328e:0x3296);
  // Northern trees stay unbroken; south extension is a solid, continuous wood.
  for(let x=22;x<=31;x++){
   let word;
   if(y<2)word=at(16+(x&1),y);
   else if(y===2)word=x===31?at(21,y):0x328e;
   else if(y>=3&&y<=8)word=at(x-10,y);
   else if(y<=16)word=x===31?0x3297:0x3296;
   else word=at(22+(x&1),y);
   put(x,y,word);
  }
  // Relocate the same solid original border ten columns east.
  put(32,y,at(22,y));put(33,y,at(23,y));
 }
 return out;
}
const prefix='PBPalletNeighbour';
function strings(dialogue){return NEIGHBOUR_DIALOGUE.map(([k])=>prefix+'_Text_'+k+'::\n'+dialogue[k].split(/(?<=\\[nlp])/).map((part,i,a)=>'\t.string "'+part+(i===a.length-1?'$':'')+'"\n').join('')+'\n').join('');}
function scripts(dialogue){return name+'_MapScripts::\n\tmap_script MAP_SCRIPT_ON_TRANSITION, '+prefix+'_Transition\n\t.byte 0\n\n'+
 prefix+'_Transition::\n\tcheckplayergender\n\tgoto_if_eq VAR_RESULT, FEMALE, '+prefix+'_RedGfx\n\tsetvar VAR_OBJ_GFX_ID_0, OBJ_EVENT_GFX_GREEN_NORMAL\n\tend\n\n'+
 prefix+'_RedGfx::\n\tsetvar VAR_OBJ_GFX_ID_0, OBJ_EVENT_GFX_RED_NORMAL\n\tend\n\n'+
 prefix+'_Interact::\n\tlock\n\tfaceplayer\n\tcheckplayergender\n\tgoto_if_eq VAR_RESULT, FEMALE, '+prefix+'_SpeakRed\n\tgoto '+prefix+'_SpeakGreen\n\n'+
 prefix+'_SpeakRed::\n\tmsgbox '+prefix+'_Text_redGreeting\n\trelease\n\tend\n\n'+
 prefix+'_SpeakGreen::\n\tmsgbox '+prefix+'_Text_greenGreeting\n\trelease\n\tend\n\n'+
 prefix+'_Sign::\n\tcheckplayergender\n\tgoto_if_eq VAR_RESULT, FEMALE, '+prefix+'_SignRed\n\tmsgbox '+prefix+'_Text_greenSign, MSGBOX_SIGN\n\tend\n\n'+
 prefix+'_SignRed::\n\tmsgbox '+prefix+'_Text_redSign, MSGBOX_SIGN\n\tend\n\n'+strings(dialogue);}
function replaceUnique(source,old,next){if(source.split(old).length!==2)error('Native include or gate anchor changed.');return source.replace(old,next);}
export function applySourceNeighbourHouse(original,files,engine,s){const r=s?.sourceNeighbourHouse;if(r===undefined)return files;
 validateSourceNeighbourHouse(s);validateNeighbourDialogue(files,r.dialogue);
 checkProfile(original,engine);const p=checkProfile(files,engine),next=new Map(files);
 const outdoor=structuredClone(p.map);outdoor.warp_events.push({x:door.x,y:door.y,elevation:0,dest_map:mapId,dest_warp_id:'0'});
 outdoor.bg_events.push({type:'sign',x:sign.x,y:sign.y,elevation:0,player_facing_dir:'BG_EVENT_PLAYER_FACING_ANY',script:prefix+'_Sign'});
 appendJson(next,map,p.map,outdoor);next.set(cells,extendNeighbourLot(files.get(cells)));
 const g=structuredClone(p.groups);g[group].push(name);appendJson(next,groups,p.groups,g);
 const l=structuredClone(p.layouts);l.layouts.find(v=>v.id===p.out.id).width=p.width;
 l.layouts.push({...p.inn,id:layoutId,name:name+'_Layout',border_filepath:layoutFolder+'/border.bin',blockdata_filepath:layoutFolder+'/map.bin'});
 appendJson(next,layouts,p.layouts,l);
 const m=structuredClone(p.room);m.id=mapId;m.name=name;m.layout=layoutId;
 m.object_events=[{local_id:'LOCALID_PB_PALLET_NEIGHBOUR',type:'object',graphics_id:'OBJ_EVENT_GFX_VAR_0',x:resident.x,y:resident.y,elevation:3,movement_type:'MOVEMENT_TYPE_FACE_DOWN',movement_range_x:0,movement_range_y:0,trainer_type:'TRAINER_TYPE_NONE',trainer_sight_or_berry_tree_id:'0',script:prefix+'_Interact',flag:'0'}];
 // Only the actual middle south-arrow tile is an exit; decorative apron cells
 // are not registered as dead warps. The same doorway returns to the outside.
 m.warp_events=[{x:inside.x,y:inside.y,elevation:3,dest_map:'MAP_PALLET_TOWN',dest_warp_id:String(outdoor.warp_events.length-1)}];
 m.coord_events=[];m.bg_events=[];
 next.set(folder+'/map.json',bytes(JSON.stringify(m,null,2)+'\n'));
 next.set(folder+'/scripts.inc',bytes(scripts(r.dialogue)));
 next.set(layoutFolder+'/map.bin',new Uint8Array(files.get(roomCells)));
 next.set(layoutFolder+'/border.bin',new Uint8Array(files.get(roomBorder)));
 // The native FRLG-labelled map is emitted in either target; both exclusive script
 // branches reference the same reusable, campaign-neutral neighbour script.
 let h=txt(files,host);for(const base of ['data/pikayellow/maps/','data/maps/']){
 const a='\t.include "'+base+'PalletTown_RivalsHouse_Frlg/scripts.inc"';h=replaceUnique(h,a,a+'\n\t.include "'+folder+'/scripts.inc"');}
 next.set(host,bytes(h));const ga='    case MAP_PALLET_TOWN_RIVALS_HOUSE:\n';next.set(gate,bytes(replaceUnique(txt(files,gate),ga,ga+'    case '+mapId+':\n')));
 return next;
}
export const neighbourHouseReport={placement:'east',map:name,room:mapId,originalWidth:24,width:34,height:20,door,sign,interiorExit:inside,resident,playerMale:'Green',playerFemale:'Red'};
