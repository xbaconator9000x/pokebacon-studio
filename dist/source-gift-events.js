// Reviewed Yellow/H&S source-only gift event authoring. No guessed binary hooks.
import {sourceText,sourceBytes} from './source-archive.js';
import {sha256Small} from './sha256.js';
import {sourceMapView,sourceMapWalkingCatalogue,blockCollision,blockElevation,blockMetatile} from './decomp-project.js';
import {readFieldDialogueMetrics,fitFieldDialogue} from './native-dialogue-composer.js';
import {validateDialogueText} from './source-map-dialogue.js';
import {GIFT_RUNTIME_HEADER_PATH,GIFT_RUNTIME_C_PATH,GIFT_DATA_PATH,GIFT_META_PATH,WILD_RUNTIME_PATH,GIFT_RUNTIME_HEADER,GIFT_RUNTIME_C,installGiftWildHook,originalGiftWildSource} from './source-gift-runtime.js';
const FLAG_BASE=0xf70,MAX_GIFTS=3,CAMP='include/constants/pikayellow_campaign.h',WILD='src/data/wild_encounters.json',SCRIPT='data/event_scripts.s';
const SPECIES='include/constants/species.h',GFX='include/constants/event_objects.h';
export const REVIEWED_GIFT_PROFILE=Object.freeze({id:'yellow-hns-source-gift-v1',wild:'3ad26a5829a47106b76f93fbbe7557e5262b2708462d8700b26c93c589c07a9e',files:Object.freeze({
 'src/pokemon.c':'d96b62615eba7f2287dc1bf27d61ffb3aa3b49266896ba2b83a65d26ba07788f',
 'src/field_camera.c':'123e7336c9012a57f91abde03ded91c5be64b8d577933bb550b2a1d2743012d5',
 'src/event_data.c':'c759a32c8537dbbf563e26bf55726d62804763ef4c4b7ab3afabc76a8eddf525',
 'include/global.h':'dc80bf34707dddbef318ac711294160cadd590ac1212c16690927583ff736ceb',
 'include/constants/flags.h':'6288455cc2427c9e867a0d20b1c5bf41e1fae46d3c33df78544a7443fdb4e262',
 'include/constants/event_objects.h':'466b6a738a575155f02c30fa166c759b59d47b544b152c7772614c9940e65203',
 'include/constants/species.h':'7c5e339da7a1d6e6a9e885dd2db3b5fb382b5165de126bafe2fbbf35b6e38443',
 'asm/macros/event.inc':'effde33e2706ed3da118b0786e2b0e516bfa0f3fd8dd38be335372876e64eb47',
 'include/config/overworld.h':'e863dee6213da5d761bb6fb7b613ddfe277df38e8840929e1e9e11e2b689e661',
 'include/random.h':'71dd1a552855225df4a20beb6b5113724e87cc0c705d8af8a6847c604e9b1cea',
 'src/random.c':'1694c8af4b4843775f4b9fb03cc92a02aaa2ff1d46ae6c856cde1896091ee4c9',
 'include/randomizer.h':'e265e52ca0aca7e485f5291f092c776bfd8997dd6604f0067854b7fcc53d9037',
 'src/randomizer.c':'83114fa9aecde58e3617172a3349e5a4db0ef041cdd7f3e0577b98f128670a9d',
 'include/pokemon.h':'55ac58f135c9f730ce01497d00ad950665832c800c3bf56e80c07c13667cf9f3',
 'src/scrcmd.c':'3c725d094ba87afd46ebfb922dbecbc7f5500abbb39bcebbfb9e40f8ab8bb915',
 'src/script_pokemon_util.c':'ae9927a7c0b095c0d19c5f5bd592ecfa0bcf5f9c89748ced54486030f0c10da6',
 'include/config/species_enabled.h':'3ee382a5cc206e518d57d929ba8809377e34ba9920b049f54526ea6133614b82',
 'src/data/pokemon/species_info/gen_1_families.h':'39f450900200427031629cf30812a53f555a52594a13d6fb42ef5af51ce22cde',
 'src/data/pokemon/species_info/gen_2_families.h':'284e3f8754579ef172962303c379b09ca645a035fa9b8d6a662bb565ff0cf6a9',
 'src/data/pokemon/species_info/gen_3_families.h':'bbc87053a003315e38051877d495671d6fb7aec0d56349c90b648b091d6844e0',
 'src/data/pokemon/species_info/gen_4_families.h':'8b9d53cd7c9e380c37b4a45e3c98d2d693cfcd20a3c97958f0acf1a08a62e355',
 'include/constants/maps.h':'66c0f056578ba31ca0519e55e2f500aaf79bf9abb8aed0f66bf16d7e149fbae6',
 'include/constants/pokemon.h':'b27332e0b339ee2056334183734e1f713f23b83463caf1be80d80fb9e8c9c379'
})});
const mapPath=n=>'data/maps/'+n+'/map.json',mapName=x=>typeof x==='string'&&/^[A-Za-z][A-Za-z0-9_]{0,95}$/.test(x),mapID=x=>typeof x==='string'&&/^MAP_[A-Z0-9_]+$/.test(x);
const speciesID=x=>typeof x==='string'&&/^SPECIES_[A-Z0-9_]+$/.test(x),gfxID=x=>typeof x==='string'&&/^OBJ_EVENT_GFX_[A-Z0-9_]+$/.test(x);
const slotID=x=>Number.isInteger(x)&&x>=0&&x<MAX_GIFTS,flagFor=i=>FLAG_BASE+i,hex=i=>'0x'+flagFor(i).toString(16).toUpperCase(),label=i=>'PB_SourceGift_'+flagFor(i).toString(16).toUpperCase(),localID=i=>'LOCALID_PB_GIFT_NPC_'+flagFor(i).toString(16).toUpperCase(),displayID=i=>'LOCALID_PB_GIFT_DISPLAY_'+flagFor(i).toString(16).toUpperCase();
const fail=s=>{throw Error('Native gifts: '+s);},check=(v,s)=>{if(!v)fail(s);},int=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b,same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function read(f,p){const b=f.get(p);check(b instanceof Uint8Array,'Missing '+p);return sourceText(b);}
function hash(b){check(b instanceof Uint8Array&&b.length<=32*1024*1024,'Source file missing or too large.');if(b.length<=2*1024*1024)return sha256Small(b);const parts=[];for(let i=0;i<b.length;i+=1024*1024)parts.push(sha256Small(b.subarray(i,i+1024*1024)));return sha256Small(sourceBytes('gift-source-chunks-v1:'+b.length+':'+parts.join(':')));}
const paths=(f,n)=>['data/maps/'+n+'/scripts.inc','data/pikayellow/maps/'+n+'/scripts.inc'].filter(p=>f.has(p)&&read(f,SCRIPT).split('\n').some(l=>l.trim()==='.include "'+p+'"'));
const doc=(f,p)=>JSON.parse(read(f,p));
const directions=['up','down','left','right'],delta={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]};
export const GIFT_DIALOGUE_KEYS=['offer','locked','decline','party','pc','full','after','display'];
export const DEFAULT_GIFT_DIALOGUE=Object.freeze({offer:'Would you look after this Pokémon?',locked:'Come back when you are ready.',decline:'That is all right. Come back any time.',party:'You received a Pokémon!',pc:'Your Pokémon has been sent to the PC.',full:'Your party and PC are full. Please make room first.',after:'Please take good care of your new friend.',display:'It looks happy to see you!'});
const canonical=x=>({slot:x.slot,name:x.name,species:x.species,level:x.level,map:x.map,x:x.x,y:x.y,gfx:x.gfx,facing:x.facing,condition:{kind:x.condition.kind,value:x.condition.value},display:x.display?{x:x.display.x,y:x.display.y}:null,rareMaps:[...x.rareMaps].sort(),chance:x.chance,dialogue:Object.fromEntries(GIFT_DIALOGUE_KEYS.map(k=>[k,x.dialogue[k]]))});
function validatePlan(e){
 check(e&&slotID(e.slot)&&typeof e.name==='string'&&e.name.length>=1&&e.name.length<=50&&speciesID(e.species)&&int(e.level,1,100)&&mapName(e.map)&&int(e.x,0,511)&&int(e.y,0,511)&&gfxID(e.gfx)&&directions.includes(e.facing),'Invalid gift identity, map, sprite or level.');
 check(e.condition&&['none','friendship','badge'].includes(e.condition.kind)&&(e.condition.kind==='none'?e.condition.value===0:e.condition.kind==='friendship'?int(e.condition.value,0,255):typeof e.condition.value==='string'&&/^FLAG_PY_FRLG_BADGE0[1-8]_GET$/.test(e.condition.value)),'Invalid gift requirement.');
 check(e.display===null||e.display&&int(e.display.x,0,511)&&int(e.display.y,0,511),'Invalid display Pokémon placement.');
 check(Array.isArray(e.rareMaps)&&e.rareMaps.length<=32&&new Set(e.rareMaps).size===e.rareMaps.length&&e.rareMaps.every(mapID)&&int(e.chance,1,20),'Invalid ordinary land rare encounter options.');
 check(e.dialogue&&GIFT_DIALOGUE_KEYS.every(k=>typeof e.dialogue[k]==='string'&&e.dialogue[k].length>=1&&e.dialogue[k].length<=420),'Invalid gift dialogue.');
 return canonical(e);
}
const textValue=(s,m,c)=>{const raw=s.replaceAll('\r\n','\n').replace(/\n\s*\n/g,'\\p').replace(/\n/g,' ').trim();const fit=fitFieldDialogue(raw,m);validateDialogueText(fit,c);check(!/(^|[^\\])["$]/.test(fit),'Use ordinary dialogue without unescaped assembler quotes or terminators.');return fit;};
function compiledGiftScript(f,e){
 const metrics=readFieldDialogueMetrics(f);check(metrics,'Native field dialogue measurements unavailable.');const charmap=read(f,'charmap.txt'),t=Object.fromEntries(GIFT_DIALOGUE_KEYS.map(k=>[k,textValue(e.dialogue[k],metrics,charmap)])),l=label(e.slot),s=n=>l+'_'+n;
 let body='\n// Studio gift event '+hex(e.slot)+' (one-time).\n'+l+'::\n\tlock\n\tfaceplayer\n\tsetvar VAR_0x8004, '+e.slot+'\n\tcallnative PBGiftCheck, 1\n\tgoto_if_eq VAR_RESULT, 3, '+s('After')+'\n\tgoto_if_eq VAR_RESULT, 4, '+s('Locked')+'\n\tgoto_if_ne VAR_RESULT, 5, '+s('Full')+'\n\tmsgbox '+s('Text_offer')+', MSGBOX_YESNO\n\tgoto_if_eq VAR_RESULT, NO, '+s('Decline')+'\n\tsetvar VAR_0x8004, '+e.slot+'\n\tcallnative PBGiftReceive, 1\n\tgoto_if_eq VAR_RESULT, 0, '+s('Party')+'\n\tgoto_if_eq VAR_RESULT, 1, '+s('PC')+'\n\tgoto_if_eq VAR_RESULT, 3, '+s('After')+'\n\tgoto_if_eq VAR_RESULT, 4, '+s('Locked')+'\n\tgoto '+s('Full')+'\n';
 for(const [key,branch]of [['party','Party'],['pc','PC']])body+='\n'+s(branch)+'::\n'+(e.display?'\tremoveobject '+displayID(e.slot)+'\n':'')+'\tplayfanfare MUS_LEVEL_UP\n\tmsgbox '+s('Text_'+key)+', MSGBOX_DEFAULT\n\twaitfanfare\n\tgoto '+s('After')+'\n';
 for(const [key,branch]of [['locked','Locked'],['decline','Decline'],['full','Full'],['after','After']])body+='\n'+s(branch)+'::\n\tmsgbox '+s('Text_'+key)+', MSGBOX_AUTOCLOSE\n\trelease\n\tend\n';
 if(e.display)body+='\n'+s('DisplayTalk')+'::\n\tlock\n\tfaceplayer\n\tplaymoncry '+e.species+', CRY_MODE_NORMAL\n\twaitmoncry\n\tmsgbox '+s('Text_display')+', MSGBOX_AUTOCLOSE\n\trelease\n\tend\n';
 for(const k of GIFT_DIALOGUE_KEYS)if(k!=='display'||e.display)body+='\n'+s('Text_'+k)+'::\n\t.string "'+t[k]+'$"\n';
 return body+'// End Studio gift event '+hex(e.slot)+'\n';
}
function nativeData(entries){
 const a=['// PokéBacon reviewed native gifts. Generated from the source registry.','static const struct PBGift sPBGifts[3] =','{'];
 for(const e of entries)a.push('    ['+e.slot+'] = { '+hex(e.slot)+', '+e.species+', '+e.level+', PB_GIFT_'+e.condition.kind.toUpperCase()+', '+e.condition.value+' },');
 a.push('};','static const struct PBRareGift sPBRareGifts[] =','{');
 for(const e of entries)for(const m of e.rareMaps)a.push('    { '+m+', '+hex(e.slot)+', '+e.species+', '+e.chance+' },');
 a.push('    { 0xFFFF, 0, SPECIES_NONE, 0 },','};','');return a.join('\n');
}
function graphics(f){return [...new Set([...read(f,GFX).matchAll(/^\s*#define\s+(OBJ_EVENT_GFX_[A-Z0-9_]+)\s+(\d+)\s*$/gm)].map(m=>m[1]).filter(n=>/(WOMAN|GIRL|BOY|YOUNGSTER|LASS|OFFICER|MAN|CAMPER|HIKER|NURSE|FISHER|SCIENTIST|GENTLEMAN|LADY|BREEDER|BEAUTY|EXPERT|BUG_CATCHER|RANGER|ACE_TRAINER)/.test(n)))].sort();}
function species(f){
 const info=[1,2,3,4].map(n=>read(f,'src/data/pokemon/species_info/gen_'+n+'_families.h')).join('\n'),available=new Set([...info.matchAll(/\[(SPECIES_[A-Z0-9_]+)\]\s*=/g)].map(m=>m[1]));
 check([1,2,3,4].every(n=>new RegExp('#define\\s+P_GEN_'+n+'_POKEMON\\s+TRUE').test(read(f,'include/config/species_enabled.h'))),'Native Gen 1–4 species configuration differs.');
 return [...read(f,SPECIES).matchAll(/^\s*#define\s+(SPECIES_[A-Z0-9_]+)\s+(\d+)\s*$/gm)].filter(m=>int(Number(m[2]),1,493)&&available.has(m[1])).map(m=>m[1]).sort();
}
function badges(f){return [...read(f,CAMP).matchAll(/^\s*#define\s+(FLAG_PY_FRLG_BADGE0[1-8]_GET)\s+(0x[0-9A-F]+|\d+)\s*$/gmi)].map(m=>({id:m[1],value:Number(m[2])}));}
function maps(f){
 const out=new Map();for(const p of f.keys())if(/^data\/maps\/[^/]+\/map\.json$/.test(p)){const n=p.split('/')[2];try{const d=doc(f,p);if(mapName(n)&&mapID(d.id)&&Array.isArray(d.object_events)&&!d.shared_events_map&&!d.shared_scripts_map&&!d.object_events_no_include&&paths(f,n).length)out.set(n,{name:n,id:d.id});}catch{}}
 return out;
}
function rareMaps(f){
 const root=doc(f,WILD),groups=root.wild_encounter_groups?.filter(g=>g.label==='gWildMonHeaders'&&g.for_maps===true);check(groups?.length===1,'Native ordinary wild encounter table is missing or ambiguous.');
 const result=new Map();for(const r of groups[0].encounters||[]){const land=r.land_mons;if(!mapID(r.map)||!land)continue;check(Array.isArray(land.mons)&&land.mons.length===12&&int(land.encounter_rate,0,255),'Ordinary native land table shape differs: '+r.map);if(!land.encounter_rate)continue;const a=result.get(r.map)||[];a.push({name:r.base_label||r.map,rate:land.encounter_rate,mons:land.mons});result.set(r.map,a);}return result;
}
function fullEventClosure(f){
 const todo=[SCRIPT],seen=new Set();while(todo.length){const p=todo.pop();if(seen.has(p))continue;seen.add(p);check(f.has(p),'Incomplete event source include: '+p);for(const m of read(f,p).matchAll(/\.include\s+"([^"]+)"/g))todo.push(m[1]);}return seen;
}
function reservedCheck(f,entries,closure){
 const allowed=new Map(entries.filter(x=>x.display).map(x=>[hex(x.slot).toLowerCase(),{path:mapPath(x.map),id:displayID(x.slot)}]));
 // Flags are append-only within the already authenticated 64 byte progression
 // bank; verify no outside script, constant or object claims these numeric IDs.
 for(const [p,b]of f){
  if(!(b instanceof Uint8Array)||p===GIFT_DATA_PATH||p===GIFT_META_PATH||p===GIFT_RUNTIME_C_PATH||p===GIFT_RUNTIME_HEADER_PATH)continue;
  if(/^include\/constants\/.*\.h$/.test(p)){
   for(const m of sourceText(b).matchAll(/^\s*#define\s+(?:FLAG_|PY_)[A-Z0-9_]+\s+(0x0*f7[012]|395[234])\b/gmi))fail('Reserved gift flag already defined: '+p);
  }else if(closure.has(p)){
   if(/^\s*(?:setflag|clearflag|checkflag|goto_if_set|goto_if_unset)\s+(?:0x0*f7[012]|395[234])\b/gmi.test(sourceText(b)))fail('Reserved gift flag already used by script: '+p);
  }else if(/^data\/maps\/[^/]+\/map\.json$/.test(p)){
   const d=doc(f,p);for(const o of [...(d.object_events||[]),...(d.bg_events||[])])if(/^(?:0x0*f7[012]|395[234])$/i.test(String(o.flag??o.event_flag??''))){const a=allowed.get('0x'+Number(o.flag??o.event_flag).toString(16));check(a&&a.path===p&&a.id===o.local_id,'Reserved gift display flag already used: '+p);}
  }else if(/^src\/.*\.c$/.test(p)&&/\bFlag(?:Get|Set|Clear)\(\s*(?:0x0*f7[012]|395[234])\b/gi.test(sourceText(b)))fail('Reserved gift flag already used natively: '+p);
 }
}
function entryData(f,e,cat){
 check(cat.species.includes(e.species),'Gift species unavailable in the reviewed native Gen 1–4 source profile.');check(cat.gfx.includes(e.gfx),'Native character sprite unavailable.');
 if(e.condition.kind==='badge')check(cat.badges.some(x=>x.id===e.condition.value),'Mapped native Kanto badge unavailable.');
 check(cat.maps.has(e.map),'Choose an independent native map event/script owner.');
 if(e.display){const n=e.species.slice(8).toLowerCase();check(f.has('graphics/pokemon/'+n+'/overworld.png')||f.has('graphics/pokemon/'+n+'/overworld.4bpp'),'No reviewed overworld sprite for the gift species.');}
 for(const m of e.rareMaps){const r=cat.rare.get(m);check(r?.length,'No ordinary land encounter table: '+m);check(!r.some(t=>t.mons.some(x=>x.species===e.species)),'Species already present in an ordinary land table before the gift: '+m);}
 return compiledGiftScript(f,e);
}
const object=(e,display=false)=>({local_id:display?displayID(e.slot):localID(e.slot),type:'object',graphics_id:display?'OBJ_EVENT_GFX_SPECIES('+e.species.slice(8)+')':e.gfx,x:display?e.display.x:e.x,y:display?e.display.y:e.y,elevation:3,movement_type:'MOVEMENT_TYPE_FACE_'+(display?'DOWN':e.facing.toUpperCase()),movement_range_x:0,movement_range_y:0,trainer_type:'TRAINER_TYPE_NONE',trainer_sight_or_berry_tree_id:'0',script:display?label(e.slot)+'_DisplayTalk':label(e.slot),flag:display?hex(e.slot):'0'});
function placement(f,e,d){
 const v=sourceMapView(f,e.map),rules=sourceMapWalkingCatalogue(f,e.map);check(v&&rules&&!d.shared_events_map&&!d.shared_scripts_map&&!d.object_events_no_include,'Shared event table is not a safe new gift target.');
 check(['object_events','warp_events','coord_events','bg_events'].every(k=>Array.isArray(d[k]))&&d.object_events.length+(e.display?2:1)<=64,'Native map object capacity or table shape differs.');
 const occupied=(x,y)=>['object_events','warp_events','coord_events','bg_events'].some(k=>d[k].some(o=>o.x===x&&o.y===y));
 const ordinary=(x,y)=>{if(x<0||y<0||x>=v.width||y>=v.height)return false;const b=v.blocks[y*v.width+x],r=rules.get(blockMetatile(b));return blockCollision(b)===0&&blockElevation(b)===3&&r?.behavior===0;};
 const trainerSight=(x,y)=>d.object_events.some(o=>{if(o.trainer_type!=='TRAINER_TYPE_NORMAL')return false;const n=Number(o.trainer_sight_or_berry_tree_id),dir=/^MOVEMENT_TYPE_FACE_(UP|DOWN|LEFT|RIGHT)$/.exec(o.movement_type)?.[1]?.toLowerCase();if(!int(n,1,10))return false;if(!dir)return Math.abs(x-o.x)+Math.abs(y-o.y)<=n;const [dx,dy]=delta[dir];for(let i=1;i<=n;i++)if(o.x+i*dx===x&&o.y+i*dy===y)return true;return false;});
 // Native BG1 covers object event sprites. Normal and split metatiles
 // put their upper plane on BG1; covered metatiles put it on BG2 below
 // sprites. A zero tile ID is the transparent plane in this profile.
 // Conservatively refuse nonzero upper art on the feet or head cell rather
 // than claim that collision-zero always means a visible gift character.
 const clearForeground=(x,y)=>{if(x<0||y<0||x>=v.width||y>=v.height)return false;const r=rules.get(blockMetatile(v.blocks[y*v.width+x]));if(!r)return false;if(r.layer===1)return true;if(![0,2].includes(r.layer))return false;const a=String(r.art??'').split(',').map(Number);return a.length===16&&a.every(n=>int(n,0,255))&&[8,10,12,14].every(i=>((a[i]|a[i+1]<<8)&1023)===0);};
 for(const p of [e,...(e.display?[e.display]:[])]){
  check(ordinary(p.x,p.y)&&!occupied(p.x,p.y)&&!trainerSight(p.x,p.y),'Gift object tile '+p.x+','+p.y+' is not vacant ordinary ground outside native trainer sight.');
  check(clearForeground(p.x,p.y)&&clearForeground(p.x,p.y-1),'Native upper artwork may hide the gift sprite at '+p.x+','+p.y+'. Choose a visible tile away from roofs or tree canopies.');
 }
 if(e.display)check(e.x!==e.display.x||e.y!==e.display.y,'Gift NPC and display Pokémon overlap.');
 const future=(x,y)=>occupied(x,y)||(e.display&&x===e.display.x&&y===e.display.y);
 check(Object.values(delta).some(([dx,dy])=>ordinary(e.x+dx,e.y+dy)&&!future(e.x+dx,e.y+dy)),'Gift NPC has no walkable interaction approach.');
}
function inspectProfile(f,profile){
 for(const[p,h]of Object.entries(profile.files))check(hash(f.get(p))===h,'Unsupported native source file: '+p);
 const wild=originalGiftWildSource(read(f,WILD_RUNTIME_PATH));check(hash(sourceBytes(wild.source))===profile.wild,'Native wild encounter runtime differs.');
 const c=read(f,CAMP);check(/#define PY_PROGRESSION_FLAG_BASE\s+0xE70\b/i.test(c)&&/#define PY_PROGRESSION_FLAG_BYTES\s+64\b/.test(c),'Reviewed append-only progression flag space differs.');
 const installed=wild.installed;for(const p of [GIFT_META_PATH,GIFT_RUNTIME_HEADER_PATH,GIFT_RUNTIME_C_PATH,GIFT_DATA_PATH])check(f.has(p)===installed,'Incomplete installed gift extension.');
 if(!installed)return {entries:[],installed};
 check(read(f,GIFT_RUNTIME_HEADER_PATH)===GIFT_RUNTIME_HEADER&&read(f,GIFT_RUNTIME_C_PATH)===GIFT_RUNTIME_C,'Native gift helper changed.');
 const meta=doc(f,GIFT_META_PATH);check(meta.version===1&&meta.profile===profile.id&&Array.isArray(meta.entries)&&meta.entries.length<=MAX_GIFTS,'Unknown installed gift registry.');
 const entries=meta.entries.map(validatePlan);check(same(entries,meta.entries)&&entries.every((e,i)=>e.slot===i)&&new Set(entries.map(e=>e.species)).size===entries.length,'Installed gift registry is noncanonical or IDs were reassigned.');
 check(read(f,GIFT_DATA_PATH)===nativeData(entries),'Native gift registry differs from its metadata.');
 const cat={species:species(f),gfx:graphics(f),badges:badges(f),maps:maps(f),rare:rareMaps(f)};
 for(const e of entries){const script=entryData(f,e,cat),d=doc(f,mapPath(e.map));for(const display of [false,...(e.display?[true]:[])]){const expected=object(e,display);check(d.object_events.filter(o=>o.local_id===expected.local_id&&Object.keys(expected).every(k=>same(o[k],expected[k]))).length===1,'Installed gift object changed: '+e.name);}
 for(const p of paths(f,e.map))check(read(f,p).split(script).length===2,'Installed gift script drift: '+e.name);}
 return {entries,installed};
}
const entrySet=entries=>{const seen=new Set(),sp=new Set();for(const e of entries){check(!sp.has(e.species),'One gift per species in this reviewed registry.');sp.add(e.species);for(const m of e.rareMaps){check(!seen.has(m),'This reviewed overlay supports only one rare gift species per map: '+m);seen.add(m);}}};
const bindings=(files,plans)=>[...new Set([WILD,SCRIPT,...plans.flatMap(e=>[mapPath(e.map),...paths(files,e.map)]),...(files.has(GIFT_META_PATH)?[GIFT_META_PATH]:[])])].sort().map(p=>({path:p,digest:hash(files.get(p))}));
export function validateSourceGiftSettings(s){const q=s?.sourceGiftEvents;if(q===undefined)return;check(q&&q.version===1&&typeof q.profile==='string'&&Array.isArray(q.entries)&&q.entries.length>=1&&q.entries.length<=MAX_GIFTS&&Array.isArray(q.bindings)&&q.bindings.every(b=>typeof b.path==='string'&&/^[a-f0-9]{64}$/.test(b.digest)),'Invalid queued gift settings.');q.entries.forEach(e=>check(same(validatePlan(e),e),'Noncanonical gift plan.'));entrySet(q.entries);}
export function giftTools(profile){
 const available=(f,engine)=>{try{return engine==='pokeemerald'&&f instanceof Map&&f.has(CAMP)&&hash(sourceBytes(originalGiftWildSource(read(f,WILD_RUNTIME_PATH)).source))===profile.wild;}catch{return false;}};
 function inspect(f,engine){if(!available(f,engine))return null;const p=inspectProfile(f,profile),closure=fullEventClosure(f);reservedCheck(f,p.entries,closure);entrySet(p.entries);return {...p,catalog:{species:species(f),gfx:graphics(f),badges:badges(f),maps:maps(f),rare:rareMaps(f)},remaining:MAX_GIFTS-p.entries.length};}
 function queue(f,engine,plans){const v=inspect(f,engine);check(v,'This exact native source profile is not reviewed.');const entries=plans.map(validatePlan);check(entries.length&&entries.length<=v.remaining&&entries.every((e,i)=>e.slot===v.entries.length+i),'Use only the next unallocated native gift flags.');entrySet([...v.entries,...entries]);let docs=new Map();for(const e of entries){entryData(f,e,v.catalog);const p=mapPath(e.map),d=docs.get(p)||doc(f,p);placement(f,e,d);d.object_events.push(object(e));if(e.display)d.object_events.push(object(e,true));docs.set(p,d);}
 const q={version:1,profile:profile.id,entries,bindings:bindings(f,entries)};validateSourceGiftSettings({sourceGiftEvents:q});return q;}
 function apply(original,files,engine,s){validateSourceGiftSettings(s);const q=s?.sourceGiftEvents;if(!q)return files;const expected=queue(original,engine,q.entries);check(same(expected,q),'Queued gift bindings changed. Reopen gift authoring.');check(same(bindings(files,q.entries),q.bindings),'Other source edits changed the gift map, scripts or wild tables. Export and reattach first.');const v=inspect(files,engine);check(v,'Native gift runtime drifted during export.');let out=new Map(files),docs=new Map(),scripts=new Map();for(const e of q.entries){const p=mapPath(e.map),d=docs.get(p)||doc(files,p);placement(files,e,d);d.object_events.push(object(e));if(e.display)d.object_events.push(object(e,true));docs.set(p,d);const t=entryData(files,e,v.catalog);for(const p of paths(files,e.map)){const old=scripts.get(p)||read(files,p);check(!old.includes(label(e.slot)),'Native gift script identity already exists.');scripts.set(p,old+t);}}
 for(const [p,d]of docs)out.set(p,sourceBytes(JSON.stringify(d,null,2)+'\n'));for(const[p,t]of scripts)out.set(p,sourceBytes(t));
 const entries=[...v.entries,...q.entries];entrySet(entries);
 if(!v.installed){out.set(WILD_RUNTIME_PATH,sourceBytes(installGiftWildHook(read(files,WILD_RUNTIME_PATH))));out.set(GIFT_RUNTIME_HEADER_PATH,sourceBytes(GIFT_RUNTIME_HEADER));out.set(GIFT_RUNTIME_C_PATH,sourceBytes(GIFT_RUNTIME_C));}
 out.set(GIFT_META_PATH,sourceBytes(JSON.stringify({version:1,profile:profile.id,entries},null,2)+'\n'));out.set(GIFT_DATA_PATH,sourceBytes(nativeData(entries)));check(inspect(out,engine)?.entries.length===entries.length,'Independent native gift export validation failed.');return out;}
 return {available,inspect,queue,apply};
}
const reviewed=giftTools(REVIEWED_GIFT_PROFILE);
export const sourceGiftToolAvailable=reviewed.available,inspectSourceGifts=reviewed.inspect,queueSourceGifts=reviewed.queue,applySourceGifts=reviewed.apply;
