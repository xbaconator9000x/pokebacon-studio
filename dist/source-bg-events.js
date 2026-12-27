// Reviewed existing source sign/hidden-item payloads. No new flags, scripts,
// object types or native binary offsets are inferred.
import{crc32}from'./zip.js';import{sourceText}from'./source-archive.js';
export const BG_SOURCE_PIN='79dd436920845ebc145577649de624f65298c209';
export const BG_PROFILE_FILES=Object.freeze({
 'tools/mapjson/mapjson.cpp':[38460,0x9426fcfc], 'asm/macros/map.inc':[6341,0xd5da9050],
 'include/constants/event_bg.h':[383,0x7302c74d], 'include/global.fieldmap.h':[14509,0xbbbf7fc5],
 'src/field_control_avatar.c':[49697,0xf7c85166], 'src/item_use.c':[50607,0x307676f4],
 'data/scripts/obtain_item.inc':[8695,0x14fedd55], 'include/config/item.h':[5547,0x925fcdd7],
 'include/constants/items.h':[30655,0x1fc9b76f], 'src/data/items.h':[506153,0xdd613cd2],
 'include/constants/flags.h':[165738,0x83b3710e], 'include/constants/tms_hms.h':[1246,0x66fddb69],
 'include/constants/berries.h':[1128,0xe05f7468],
});
export const BG_FACING=Object.freeze({BG_EVENT_PLAYER_FACING_ANY:'Any direction',BG_EVENT_PLAYER_FACING_NORTH:'North / up',BG_EVENT_PLAYER_FACING_SOUTH:'South / down',BG_EVENT_PLAYER_FACING_EAST:'East / right',BG_EVENT_PLAYER_FACING_WEST:'West / left'});
export const BG_DEFAULTS=Object.freeze({quantity:1,underfoot:false});
export const BG_FIELDS=['player_facing_dir','item','quantity','underfoot'];
const itemSymbol=v=>typeof v==='string'&&/^ITEM_[A-Z0-9_]{1,100}$/.test(v)&&v!=='ITEM_NONE';
export function bgPropertyValid(key,value){return key==='player_facing_dir'?typeof value==='string'&&Object.hasOwn(BG_FACING,value):key==='item'?itemSymbol(value):key==='quantity'?Number.isInteger(value)&&value>=1&&value<=127:key==='underfoot'?typeof value==='boolean':false;}
export function sourceBackgroundCatalogue(files){
 const mk=files.get('Makefile');if(!mk||!/^GAME_VERSION[ \t]*\?=[ \t]*EMERALD[ \t]*\r?$/m.test(sourceText(mk)))return null;
 for(const [p,[len,crc]]of Object.entries(BG_PROFILE_FILES)){const b=files.get(p);if(b?.length!==len||crc32(b)!==crc)return null;}
 const ids=new Map([...sourceText(files.get('include/constants/items.h')).matchAll(/^\s*(ITEM_[A-Z0-9_]+)\s*=\s*(\d+)\s*,/gm)].map(m=>[m[1],Number(m[2])]));
 const items=new Map(),data=sourceText(files.get('src/data/items.h')).split(/^\s*\[(ITEM_[A-Z0-9_]+)\]\s*=\s*\{/m);
 for(let i=1;i<data.length;i+=2){const id=data[i],value=ids.get(id),b=data[i+1].split(/^    \},/m)[0],name=/\.name\s*=\s*ITEM_NAME\("([^"\n]+)"\)/.exec(b),pocket=/\.pocket\s*=\s*(POCKET_[A-Z0-9_]+)/.exec(b)?.[1];
  // Native hidden item is 11 bits despite a looser assembler guard. Key items,
  // coins, TM/HM and unsupported symbolic/placeholder records are not offered.
  if(value>0&&value<2048&&name&&['POCKET_ITEMS','POCKET_BERRIES','POCKET_POKE_BALLS'].includes(pocket))items.set(id,{id,name:name[1],value,pocket});}
 const flags=new Map([...sourceText(files.get('include/constants/flags.h')).matchAll(/^\s*#define\s+(FLAG_HIDDEN_ITEM_[A-Z0-9_]+)\s+\(FLAG_HIDDEN_ITEMS_START\s*\+\s*(0x[0-9A-Fa-f]+|\d+)\)/gm)].map(m=>[m[1],Number(m[2])]));
 return{items,flags,choices:[...items.values()].sort((a,b)=>a.name.localeCompare(b.name))};
}
export function sourceBackgroundProperties(catalog,event){
 if(!catalog||!event)return{properties:{},defaults:[]};
 if(event.type==='sign'&&bgPropertyValid('player_facing_dir',event.player_facing_dir)&&typeof event.script==='string'&&/^[A-Za-z_][A-Za-z0-9_]{0,160}$/.test(event.script))return{properties:{player_facing_dir:event.player_facing_dir},defaults:[]};
 if(event.type!=='hidden_item'||!catalog.items.has(event.item)||!catalog.flags.has(event.flag)||catalog.flags.get(event.flag)>=8192)return{properties:{},defaults:[]};
 const properties={item:event.item},defaults=[];for(const [k,v]of Object.entries(BG_DEFAULTS)){if(Object.hasOwn(event,k)){if(!bgPropertyValid(k,event[k]))return{properties:{},defaults:[]};properties[k]=event[k];}else{properties[k]=v;defaults.push(k);}}
 return{properties,defaults};
}
export function sourceBackgroundValueAllowed(catalog,key,value){return !!catalog&&bgPropertyValid(key,value)&&(key!=='item'||catalog.items.has(value));}
