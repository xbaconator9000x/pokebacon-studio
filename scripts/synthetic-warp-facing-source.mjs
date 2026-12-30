import{sourceMetatileFixture}from'./synthetic-source-metatile-banks.mjs';
import{sha256Small}from'../dist/sha256.js';
export const bytes=s=>new TextEncoder().encode(s);
export function warpFixture(){
 const files=new Map(sourceMetatileFixture()),path='data/pikayellow/maps/EarlyTown/scripts.inc',other='data/pikayellow/maps/EmeraldTown/scripts.inc',put=(p,s)=>files.set(p,bytes(s));
 for(const [name,id] of [['EarlyTown','MAP_EARLY_TOWN'],['EmeraldTown','MAP_EMERALD_TOWN']]){const p='data/maps/'+name+'/map.json',j=JSON.parse(new TextDecoder().decode(files.get(p)));j.id=id;put(p,JSON.stringify(j));}
 put('asm/macros/event.inc','Synthetic reviewed macro fixture\n');put('src/overworld.c','Synthetic reviewed native runtime fixture\n');
 put('data/event_scripts.s','.include "'+path+'"\n.include "'+other+'"\n');
 const script=['Practice_Arrive::','\twarp MAP_EMERALD_TOWN, 1, 0 @ keep this comment','\twaitstate','\treleaseall','\tend','','Practice_Back::','\twarp_facing MAP_EARLY_TOWN, 0, 1, DIR_NORTH','\twaitstate','\tend','','Unsupported_Id::','\twarp MAP_EARLY_TOWN, 1','\twaitstate','\tend','','Unsupported_Dynamic::','\twarp MAP_EARLY_TOWN, VAR_0x8001, VAR_0x8002','\twaitstate','\tend','','Unsupported_Nonterminal::','\twarp MAP_EARLY_TOWN, 0, 1','\twaitstate','\tsetvar VAR_0x8004, 0','\tend','','Unsupported_Outside::','\twarp MAP_EARLY_TOWN, 2, 0','\twaitstate','\tend','','Duplicate_Label::','\twarp MAP_EARLY_TOWN, 0, 0','\twaitstate','\tend','Duplicate_Label::','\tend',''].join('\r\n');
 put(path,script);put(other,'Synthetic_Second::\n\twarp MAP_EARLY_TOWN, 1, 1\n\twaitstate\n\tend\n');
 const profile={id:'pikayellow-coordinate-arrival-v1',macro:sha256Small(files.get('asm/macros/event.inc')),runtime:sha256Small(files.get('src/overworld.c'))};
 return{files,path,other,profile,script};
}
