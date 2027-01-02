// Reviewed scripted-pair campaign for the installed PikaYellow Mt Moon scene.
// All artwork is supplied by the creator; no game sprite content is bundled.
import {sourceText, sourceBytes, readSourceZip} from './source-archive.js';
import {readRawSourceSprite,spritePNG} from './source-assets.js';
import {encodeSpritePalette,encodeSprite4bpp} from './native-sprites.js';
import {readIndexedPNG} from './ui-game-assets.js';
import {readFieldDialogueMetrics,fitFieldDialogue} from './native-dialogue-composer.js';

const BASE='data/pikayellow/maps/', MAP='data/maps/', PARTY='src/data/trainers_pikayellow.party';
const CAMP='include/constants/pikayellow_campaign.h', GFX='include/constants/event_objects.h', OBJ='src/data/object_events/';
const GRAPHICS=OBJ+'object_event_graphics.h',PICS=OBJ+'object_event_pic_tables.h',INFO=OBJ+'object_event_graphics_info.h',PTR=OBJ+'object_event_graphics_info_pointers.h';
const MOV='src/event_object_movement.c',OV='src/overworld.c',LAYOUT='data/layouts/layouts.json';
const HEROES=['Jessie','James','Meowth'];
const MAPS=['MtMoon_B2F_Frlg','RocketHideout_B4F_Frlg','PokemonTower_7F_Frlg','SilphCo_11F_Frlg'];
const mapPath=n=>MAP+n+'/map.json', scriptPath=n=>BASE+n+'/scripts.inc';
export const ROCKET_PAIR_STAGES=Object.freeze([
 {name:'Mt. Moon',id:'TRAINER_PY_STUDIO_MOON_PAIR',species:['Ekans','Koffing','Meowth'],levels:[16,16,16]},
 {name:'Celadon Rocket Hideout',id:'TRAINER_PY_STUDIO_HIDEOUT_PAIR',species:['Arbok','Koffing','Meowth'],levels:[25,26,25]},
 {name:'Pokémon Tower',id:'TRAINER_PY_FRLG_TEAM_ROCKET_GRUNT_21',species:['Arbok','Koffing','Meowth'],levels:[29,30,29]},
 {name:'Silph Co.',id:'TRAINER_PY_STUDIO_SILPH_PAIR',species:['Arbok','Weezing','Meowth'],levels:[42,43,42]},
]);
const own=(v,k)=>Object.hasOwn(v,k);
const read=(f,p)=>{if(!f.has(p))throw Error('Missing reviewed pair source: '+p);return sourceText(f.get(p));};
const edit=(f,p,fn)=>f.set(p,sourceBytes(fn(read(f,p))));
function one(s,a,b){const i=s.indexOf(a);if(i<0||s.indexOf(a,i+a.length)>=0)throw Error('Paired campaign anchor changed: '+a.slice(0,80));return s.slice(0,i)+b+s.slice(i+a.length);}
function must(s,a){one(s,a,a);}
function append(f,p,s){edit(f,p,v=>v+'\n'+s+'\n');}
const byteArray=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(x=>Number.isInteger(x)&&x>=0&&x<=255);
function validActor(a){return a&&Object.keys(a).length===2&&byteArray(a.raw,4608)&&byteArray(a.palette,32)&&a.palette.every((v,i)=>i%2===0||v<128)&&a.raw.some(x=>x!==0);}
export function validateRocketPairSettings(s){
 const q=s.sourceRocketPairCampaign;if(q===undefined)return;
 if(!q||q.version!==1||Object.keys(q).some(k=>!['version','actors','levels'].includes(k))||!q.actors||Object.keys(q.actors).length!==3||!HEROES.every(n=>validActor(q.actors[n]))||!Array.isArray(q.levels)||q.levels.length!==4||!q.levels.every(row=>Array.isArray(row)&&row.length===3&&row.every(n=>Number.isInteger(n)&&n>=1&&n<=100)))throw Error('Pair campaign: import the three native actor sheets and select valid team levels.');
}
export async function importRocketPairActors(zip){
 if(zip.length>2*1024*1024)throw Error('Import a small ZIP containing exact three native sheets and palette bytes.');
 const e=await readSourceZip(zip),actors={};
 for(const n of HEROES){
  const raw=e.get(n+'/source.4bpp')??e.get(n+'/'+n+'_source_9frames_32x32.4bpp');
  const pal=e.get(n+'/palette.pal')??e.get(n+'/'+n+'_palette.pal');
  let palette=null;if(pal){const l=sourceText(pal).trim().split(/\r?\n/);if(l.length===19&&l[0]==='JASC-PAL'&&l[1]==='0100'&&l[2]==='16'){const rgb=l.slice(3).map(x=>x.trim().split(/\s+/).map(Number));if(rgb.every(v=>v.length===3&&v.every(x=>Number.isInteger(x)&&x>=0&&x<=255)))palette=encodeSpritePalette(rgb.map(c=>'#'+c.map(v=>v.toString(16).padStart(2,'0')).join('')));}}
  const a=raw&&palette?{raw:[...raw],palette:[...palette]}:null;
  if(!validActor(a))throw Error('Missing or invalid 9-frame 32×32, 16-colour '+n+' artwork.');
  actors[n]=a;
 }
 return actors;
}
// Reattaching an exported campaign should not force a second artwork import.
export async function readInstalledRocketPairActors(files){
 const result={};
 for(const n of HEROES){
  const key='pb_moon_'+n.toLowerCase();
  const png=files.get('graphics/object_events/pics/people/'+key+'.png');
  if(!png)throw Error('The installed actor '+n+' has no native sheet.');
  const p=await readIndexedPNG(png);
  if(p.width!==32||p.height!==288||p.palette.length>16)throw Error('Installed actor dimensions or palette changed.');
  const colors=p.palette.slice();while(colors.length<16)colors.push('#000000');
  const a={raw:[...encodeSprite4bpp(p.pixels,32,288)],palette:[...encodeSpritePalette(colors)]};
  if(!validActor(a))throw Error('Installed actor bytes are invalid: '+n);result[n]=a;
 }
 return result;
}
const pairObject=(local,n,x,y,face,script,flag)=>({local_id:local,type:'object',graphics_id:'OBJ_EVENT_GFX_PB_MOON_'+n.toUpperCase(),x,y,elevation:3,movement_type:'MOVEMENT_TYPE_FACE_'+face,movement_range_x:0,movement_range_y:0,trainer_type:'TRAINER_TYPE_NONE',trainer_sight_or_berry_tree_id:'0',script,flag});
const trigger=(x,y,script,v='VAR_TEMP_2')=>({type:'trigger',x,y,elevation:3,var:v,var_value:'0',script});
function loadMap(f,n){const j=JSON.parse(read(f,mapPath(n)));if(j.shared_events_map||j.shared_scripts_map||j.object_events_no_include||!Array.isArray(j.object_events)||j.object_events.length>61)throw Error('Shared or full map not supported: '+n);return j;}
function cell(f,j,x,y){const l=JSON.parse(read(f,LAYOUT)).layouts.find(v=>v.id===j.layout);if(!l||x<0||y<0||x>=l.width||y>=l.height)throw Error('Map layout changed: '+j.id);const b=f.get(l.blockdata_filepath);if(b?.length!==2*l.width*l.height)throw Error('Missing exact native layout: '+j.id);return new DataView(b.buffer,b.byteOffset,b.byteLength).getUint16(2*(y*l.width+x),true);}
function safe(f,j,x,y,ignore=[]){
 const b=cell(f,j,x,y);if((b&0xc00)||b>>>12!==3)throw Error('Pair actor/trigger is obstructed: '+j.id+' '+x+','+y);
 for(const k of ['object_events','warp_events','coord_events','bg_events'])if((j[k]||[]).some((o,i)=>o.x===x&&o.y===y&&!(k==='object_events'&&ignore.includes(i))))throw Error('Pair actor/trigger overlaps a native event: '+j.id+' '+x+','+y);
}
function putMap(f,n,j){f.set(mapPath(n),sourceBytes(JSON.stringify(j,null,2)+'\n'));}
function row(id,stage,levels){
 return '=== '+id+' ===\nName: DUO\nClass: Team Rocket Frlg\nPic: PB Moon Pair\nGender: Male\nMusic: Aqua\nDouble Battle: Yes\nAI: Check Bad Move / Try To Faint / Check Viability\n\n'+stage.species.map((n,i)=>n+'\nLevel: '+levels[i]+'\nIVs: 0 HP / 0 Atk / 0 Def / 0 SpA / 0 SpD / 0 Spe\n').join('\n')+'\n\n';
}
function replaceRow(s,id,repl){
 const tag='=== '+id+' ===\n',at=s.indexOf(tag);
 if(at<0||s.indexOf(tag,at+tag.length)>=0)throw Error('Missing/duplicate native trainer: '+id);
 const next=s.indexOf('\n=== ',at+tag.length);return s.slice(0,at)+repl+(next<0?'':s.slice(next+1));
}
function editTeams(f,levels,installed){
 edit(f,PARTY,s=>{
  for(let i=0;i<4;i++){const stage=ROCKET_PAIR_STAGES[i],r=row(stage.id,stage,levels[i]);if(!installed&&(i===1||i===3)){if(s.includes('=== '+stage.id+' ==='))throw Error('Trainer slot already assigned.');s+='\n'+r;}
   else if(installed){
    const existing=s.split('=== '+stage.id+' ===\n')[1]?.split('\n=== ')[0];
    if(!existing||!existing.includes('Double Battle: Yes')||!stage.species.every((n,j)=>[...existing.matchAll(/^([A-Za-z]+)(?: @ [^\n]+)?\nLevel: (\d+)$/gm)][j]?.[1]===n)||[...existing.matchAll(/^Level: (\d+)$/gm)].length!==3)throw Error('Existing pair trainer record has changed; edit its full party separately.');
    let j=0;const updated=existing.replace(/^Level: \d+$/gm,()=> 'Level: '+levels[i][j++]);s=replaceRow(s,stage.id,'=== '+stage.id+' ===\n'+updated+'\n');
   }else s=replaceRow(s,stage.id,r);}
  return s;
 });
}
function asset(f,name,a){
 const p=readRawSourceSprite(Uint8Array.from(a.raw),Uint8Array.from(a.palette),{width:32,height:32,frames:9});
 const base='pb_moon_'+name.toLowerCase(),png='graphics/object_events/pics/people/'+base+'.png',pal='graphics/object_events/palettes/'+base+'.pal';
 f.set(png,spritePNG(p.frames.flat(),32,288,p.palette));
 // Retain exact native BGR555 entries: expand as the existing source codec does.
 f.set(pal,sourceBytes('JASC-PAL\n0100\n16\n'+p.palette.map(c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)).join(' ')).join('\n')+'\n'));
}
const gId='OBJ_EVENT_GFX_PB_MOON_MEOWTH',pId='OBJ_EVENT_PAL_TAG_PB_MOON_MEOWTH';
function installThirdActor(f){
 edit(f,GFX,s=>{
  if(/^\s*#define\s+OBJ_EVENT_GFX_\w+\s+(?:390|0x186)\b/im.test(s)||/^\s*#define\s+OBJ_EVENT_PAL_TAG_\w+\s+0x119f\b/im.test(s))throw Error('Meowth graphics or palette slot allocated.');
  return one(s,'#define NUM_OBJ_EVENT_GFX                        548','#define '+gId+' 390\n#define '+pId+' 0x119F\n#define NUM_OBJ_EVENT_GFX                        548');
 });
 append(f,GRAPHICS,'const u16 gObjectEventPic_PBMoonMeowth[] = INCBIN_U16("graphics/object_events/pics/people/pb_moon_meowth.4bpp");\nconst u16 gObjectEventPal_PBMoonMeowth[] = INCBIN_U16("graphics/object_events/palettes/pb_moon_meowth.gbapal");');
 append(f,PICS,'static const struct SpriteFrameImage sPicTable_PBMoonMeowth[] = {\n'+Array.from({length:9},(_,i)=>'    overworld_frame(gObjectEventPic_PBMoonMeowth, 4, 4, '+i+'),').join('\n')+'\n};');
 append(f,INFO,'const struct ObjectEventGraphicsInfo gObjectEventGraphicsInfo_PBMoonMeowth = {\n    .tileTag = TAG_NONE, .paletteTag = '+pId+', .reflectionPaletteTag = OBJ_EVENT_PAL_TAG_NONE,\n    .size = 512, .width = 32, .height = 32, .paletteSlot = PALSLOT_NPC_4, .shadowSize = SHADOW_SIZE_M,\n    .inanimate = FALSE, .compressed = FALSE, .tracks = TRACKS_FOOT,\n    .oam = &gObjectEventBaseOam_32x32, .subspriteTables = sOamTables_32x32, .anims = sAnimTable_Standard,\n    .images = sPicTable_PBMoonMeowth, .affineAnims = gDummySpriteAffineAnimTable,\n};');
 edit(f,PTR,s=>one(s,'const struct ObjectEventGraphicsInfo *const gObjectEventGraphicsInfoPointers[NUM_OBJ_EVENT_GFX] = {','extern const struct ObjectEventGraphicsInfo gObjectEventGraphicsInfo_PBMoonMeowth;\nconst struct ObjectEventGraphicsInfo *const gObjectEventGraphicsInfoPointers[NUM_OBJ_EVENT_GFX] = {\n    ['+gId+'] = &gObjectEventGraphicsInfo_PBMoonMeowth,'));
 edit(f,MOV,s=>one(s,'    {NULL,                                  OBJ_EVENT_PAL_TAG_NONE},','    {gObjectEventPal_PBMoonMeowth, '+pId+'},\n    {NULL,                                  OBJ_EVENT_PAL_TAG_NONE},'));
}
const moonMeowth='LOCALID_PB_MOON_MEOWTH', hJ='LOCALID_PB_HIDEOUT_JESSIE',hK='LOCALID_PB_HIDEOUT_JAMES',hM='LOCALID_PB_HIDEOUT_MEOWTH';
const tJ='LOCALID_POKEMON_TOWER_GRUNT3', tK='LOCALID_PB_TOWER_JAMES',tM='LOCALID_PB_TOWER_MEOWTH';
const sJ='LOCALID_PB_SILPH_JESSIE',sK='LOCALID_PB_SILPH_JAMES',sM='LOCALID_PB_SILPH_MEOWTH';
const hideID=ROCKET_PAIR_STAGES[1].id,silphID=ROCKET_PAIR_STAGES[3].id,towerID=ROCKET_PAIR_STAGES[2].id;
const oldHide=['TRAINER_PY_FRLG_TEAM_ROCKET_GRUNT_16','TRAINER_PY_FRLG_TEAM_ROCKET_GRUNT_17'];
const ready='PLAYER_HAS_TWO_USABLE_MONS';
function textBlock(f,label,text){
 const metrics=readFieldDialogueMetrics(f);if(!metrics)throw Error('Missing native dialogue metrics.');
 const wrapped=fitFieldDialogue(text,metrics);
 return label+'::\n\t.string "'+wrapped+'$"\n';
}
function hideActors(ids){return ids.map(id=>'\tremoveobject '+id+'\n').join('');}
function alertActors(ids,label){return '\tplayse SE_PIN\n'+ids.map(id=>'\tapplymovement '+id+', '+label+'Alert\n').join('')+'\twaitmovement 0\n';}
function talk(prefix,key){return '\tmsgbox '+prefix+'_Text_'+key+'\n';}
function commonText(f,p,lines){
 return '\n'+Object.entries(lines).map(([k,v])=>textBlock(f,p+'_Text_'+k,v)).join('\n')+'\n'+p+'Alert::\n\temote_exclamation_mark\n\tstep_end\n';
}
function moon(f){
 const n=MAPS[0],j=loadMap(f,n);if(j.object_events.length!==13||j.object_events[11].local_id!=='LOCALID_PB_MOON_JESSIE'||j.object_events[12].local_id!=='LOCALID_PB_MOON_JAMES')throw Error('Installed Mt Moon actor layout changed.');
 safe(f,j,5,8);j.object_events.push(pairObject(moonMeowth,'Meowth',5,8,'UP','PBPairMoon_Done','FLAG_TEMP_A'));putMap(f,n,j);
 edit(f,scriptPath(n),s=>{
  s=one(s,'\tlockall\n\tclearflag FLAG_TEMP_A\n','\tlockall\n\tspecial HasEnoughMonsForDoubleBattle\n\tgoto_if_ne VAR_RESULT, '+ready+', PBPairMoon_NeedTwo\n\tclearflag FLAG_TEMP_A\n');
  s=one(s,'\taddobject LOCALID_PB_MOON_JAMES\n','\taddobject LOCALID_PB_MOON_JAMES\n\taddobject '+moonMeowth+'\n');
  s=one(s,'\tmsgbox PBPairMoon_Text_james\n','\tmsgbox PBPairMoon_Text_james\n\tmsgbox PBPairMoon_Text_meowth\n');
  s=one(s,'\tremoveobject LOCALID_PB_MOON_JAMES\n','\tremoveobject LOCALID_PB_MOON_JAMES\n\tremoveobject '+moonMeowth+'\n');
  return s+'\nPBPairMoon_NeedTwo::\n\tmsgbox PBPairMoon_Text_needTwo\n\tclosemessage\n\tapplymovement LOCALID_PLAYER, PBPairMoon_BackNorth\n\twaitmovement 0\n\treleaseall\n\tend\n\nPBPairMoon_BackNorth::\n\twalk_up\n\tstep_end\n\n'+textBlock(f,'PBPairMoon_Text_needTwo','You will need two Pokémon that can battle before taking us on!')+'\n'+textBlock(f,'PBPairMoon_Text_meowth','MEOWTH: And you had better listen!');
 });
}
function hideout(f){
 const n=MAPS[1],j=loadMap(f,n);if(j.object_events.length!==9||j.object_events[4].script!=='RocketHideout_B4F_EventScript_Grunt3'||j.object_events[5].script!=='RocketHideout_B4F_EventScript_Grunt2')throw Error('Hideout guard slots changed.');
 safe(f,j,18,15);safe(f,j,17,14);safe(f,j,18,14);
 j.object_events[4]=pairObject(hK,'James',19,14,'LEFT','PBPairHideout_Start','FLAG_TEMP_A');
 j.object_events[5]=pairObject(hJ,'Jessie',16,14,'RIGHT','PBPairHideout_Start','FLAG_TEMP_A');
 j.object_events.push(pairObject(hM,'Meowth',18,15,'UP','PBPairHideout_Start','FLAG_TEMP_A'));
 j.coord_events.push(trigger(17,14,'PBPairHideout_Start'),trigger(18,14,'PBPairHideout_Start'));putMap(f,n,j);
 edit(f,scriptPath(n),s=>{
  s=one(s,'\tmap_script MAP_SCRIPT_ON_LOAD, RocketHideout_B4F_OnLoad\n','\tmap_script MAP_SCRIPT_ON_TRANSITION, PBPairHideout_OnTransition\n\tmap_script MAP_SCRIPT_ON_LOAD, RocketHideout_B4F_OnLoad\n');
  // Original legacy trainer flags still own the barrier; winning the pair sets both.
  return s+'\nPBPairHideout_OnTransition::\n\tcall_if_set FLAG_PY_FRLG_HIDE_CELADON_ROCKETS, PBPairHideout_HideFlag\n\tcall_if_defeated '+hideID+', PBPairHideout_HideFlag\n\tgoto_if_not_defeated '+oldHide[0]+', PBPairHideout_TransDone\n\tcall_if_defeated '+oldHide[1]+', PBPairHideout_HideFlag\nPBPairHideout_TransDone::\n\tend\nPBPairHideout_HideFlag::\n\tsetflag FLAG_TEMP_A\n\treturn\n\nPBPairHideout_Start::\n\tgoto_if_set FLAG_TEMP_A, PBPairHideout_Done\n\tlockall\n\tspecial HasEnoughMonsForDoubleBattle\n\tgoto_if_ne VAR_RESULT, '+ready+', PBPairHideout_NeedTwo\n'+alertActors([hJ,hK],'PBPairHideout')+talk('PBPairHideout','jessie')+talk('PBPairHideout','james')+talk('PBPairHideout','meowth')+'\tclosemessage\n\tsetvar VAR_LAST_TALKED, '+hJ+'\n\ttrainerbattle_no_intro '+hideID+', PBPairHideout_Text_defeat\n\tgoto_if_not_defeated '+hideID+', PBPairHideout_Release\n\tsettrainerflag '+oldHide[0]+'\n\tsettrainerflag '+oldHide[1]+'\n'+talk('PBPairHideout','retreat')+'\tclosemessage\n'+hideActors([hJ,hK,hM])+'\tsetflag FLAG_TEMP_A\n\tcall RocketHideout_B4F_EventScript_RemoveBarrier\n\tcall RocketHideout_B4F_EventScript_DrawMapForBarrierRemoval\nPBPairHideout_Release::\n\treleaseall\nPBPairHideout_Done::\n\tend\nPBPairHideout_NeedTwo::\n\tmsgbox PBPairHideout_Text_needTwo\n\treleaseall\n\tend\n'+commonText(f,'PBPairHideout',{jessie:'JESSIE: You again! How did you find our hideout?',james:'JAMES: Our boss is not going to be happy if we let you through!',meowth:'MEOWTH: So let us get rid of this twerp!',defeat:'Not again!',retreat:'JESSIE: Fine! You can deal with the boss!\\pJAMES: We are out of here!',needTwo:'Come back when you have two Pokémon that can battle!'});
 });
}
function tower(f){
 const n=MAPS[2],j=loadMap(f,n);if(j.object_events.length!==4||j.object_events[3].local_id!==tJ)throw Error('Tower final guard slot changed.');
 for(const[x,y] of [[13,6],[12,5],[10,7],[11,7],[12,7]])safe(f,j,x,y);
 j.object_events[3]=pairObject(tJ,'Jessie',9,6,'DOWN','PBPairTower_Start','FLAG_PY_FRLG_HIDE_TOWER_ROCKET_3');
 j.object_events.push(pairObject(tK,'James',13,6,'DOWN','PBPairTower_Start','FLAG_PY_FRLG_HIDE_TOWER_ROCKET_3'),pairObject(tM,'Meowth',12,5,'DOWN','PBPairTower_Start','FLAG_PY_FRLG_HIDE_TOWER_ROCKET_3'));
 for(const x of [10,11,12])j.coord_events.push(trigger(x,7,'PBPairTower_Start'));putMap(f,n,j);
 edit(f,scriptPath(n),s=>one(s,'PokemonTower_7F_EventScript_Grunt3::\n\ttrainerbattle_single TRAINER_PY_FRLG_TEAM_ROCKET_GRUNT_21, PokemonTower_7F_Text_Grunt3Intro, PokemonTower_7F_Text_Grunt3Defeat, PokemonTower_7F_EventScript_DefeatedGrunt3\n\tmsgbox PokemonTower_7F_Text_Grunt3PostBattle, MSGBOX_AUTOCLOSE\n\tend','PokemonTower_7F_EventScript_Grunt3::\n\tgoto PBPairTower_Start\n\tend')+'\nPBPairTower_Start::\n\tgoto_if_defeated '+towerID+', PBPairTower_Done\n\tlockall\n\tspecial HasEnoughMonsForDoubleBattle\n\tgoto_if_ne VAR_RESULT, '+ready+', PBPairTower_NeedTwo\n'+alertActors([tJ,tK],'PBPairTower')+talk('PBPairTower','jessie')+talk('PBPairTower','james')+talk('PBPairTower','meowth')+'\tclosemessage\n\tsetvar VAR_LAST_TALKED, '+tJ+'\n\ttrainerbattle_no_intro '+towerID+', PBPairTower_Text_defeat\n\tgoto_if_not_defeated '+towerID+', PBPairTower_Release\n'+talk('PBPairTower','retreat')+'\tclosemessage\n'+hideActors([tJ,tK,tM])+'\tsetflag FLAG_PY_FRLG_HIDE_TOWER_ROCKET_3\nPBPairTower_Release::\n\treleaseall\nPBPairTower_Done::\n\tend\nPBPairTower_NeedTwo::\n\tmsgbox PBPairTower_Text_needTwo\n\tclosemessage\n\tgetplayerxy VAR_0x8004, VAR_0x8005\n\tgoto_if_ne VAR_0x8005, 7, PBPairTower_Release\n\tgoto_if_lt VAR_0x8004, 10, PBPairTower_Release\n\tgoto_if_gt VAR_0x8004, 12, PBPairTower_Release\n\tapplymovement LOCALID_PLAYER, PBPairTower_BackSouth\n\twaitmovement 0\n\tgoto PBPairTower_Release\n\nPBPairTower_BackSouth::\n\twalk_down\n\tstep_end\n'+commonText(f,'PBPairTower',{jessie:'JESSIE: So much for a quiet evening!',james:'JAMES: You are not taking our prisoner!',meowth:'MEOWTH: This time we have you outnumbered!',defeat:'How do you keep doing that?',retreat:'JESSIE: Come on, James!\\pMEOWTH: We know when to make an exit!',needTwo:'You need two Pokémon ready to battle. Come back when you are ready!'}));
}
function silph(f){
 const n=MAPS[3],j=loadMap(f,n);if(j.object_events.length!==6||j.coord_events.length!==2||j.coord_events[0].script!=='SilphCo_11F_EventScript_GiovanniTriggerLeft'||j.coord_events[1].script!=='SilphCo_11F_EventScript_GiovanniTriggerRight')throw Error('Silph Giovanni trigger layout changed.');
 for(const[x,y] of [[7,14],[8,14],[9,14]])safe(f,j,x,y);
 j.object_events.push(pairObject(sJ,'Jessie',7,14,'DOWN','PBPairSilph_Talk','FLAG_TEMP_A'),pairObject(sK,'James',8,14,'DOWN','PBPairSilph_Talk','FLAG_TEMP_A'),pairObject(sM,'Meowth',9,14,'DOWN','PBPairSilph_Talk','FLAG_TEMP_A'));
 putMap(f,n,j);
 edit(f,scriptPath(n),s=>{
  s=one(s,'\tmap_script MAP_SCRIPT_ON_LOAD, SilphCo_11F_OnLoad\n','\tmap_script MAP_SCRIPT_ON_TRANSITION, PBPairSilph_OnTransition\n\tmap_script MAP_SCRIPT_ON_LOAD, SilphCo_11F_OnLoad\n');
  for(const side of ['Left','Right']){
   const key='SilphCo_11F_EventScript_GiovanniTrigger'+side+'::\n\tlockall\n';
   s=one(s,key,key+'\tgoto_if_defeated '+silphID+', PBPairSilph_Giovanni'+side+'\n\tspecial HasEnoughMonsForDoubleBattle\n\tgoto_if_ne VAR_RESULT, '+ready+', PBPairSilph_NeedTwo\n\tcall PBPairSilph_Battle\n\tgoto_if_not_defeated '+silphID+', PBPairSilph_Release\nPBPairSilph_Giovanni'+side+'::\n');
  }
  return s+'\nPBPairSilph_OnTransition::\n\tcall_if_set FLAG_PY_FRLG_HIDE_SAFFRON_ROCKETS, PBPairSilph_HideFlag\n\tcall_if_defeated '+silphID+', PBPairSilph_HideFlag\n\tend\nPBPairSilph_HideFlag::\n\tsetflag FLAG_TEMP_A\n\treturn\n\nPBPairSilph_Talk::\n\tgoto_if_set FLAG_TEMP_A, PBPairSilph_Done\n\tlockall\n\tspecial HasEnoughMonsForDoubleBattle\n\tgoto_if_ne VAR_RESULT, '+ready+', PBPairSilph_NeedTwoTalk\n\tcall PBPairSilph_Battle\nPBPairSilph_Release::\n\treleaseall\nPBPairSilph_Done::\n\tend\n\nPBPairSilph_NeedTwoTalk::\n\tmsgbox PBPairSilph_Text_needTwo\n\treleaseall\n\tend\nPBPairSilph_NeedTwo::\n\tmsgbox PBPairSilph_Text_needTwo\n\tclosemessage\n\tapplymovement LOCALID_PLAYER, PBPairSilph_BackSouth\n\twaitmovement 0\n\treleaseall\n\tend\nPBPairSilph_BackSouth::\n\twalk_down\n\tstep_end\n\nPBPairSilph_Battle::\n'+alertActors([sJ,sK],'PBPairSilph')+talk('PBPairSilph','jessie')+talk('PBPairSilph','james')+talk('PBPairSilph','meowth')+'\tclosemessage\n\tsetvar VAR_LAST_TALKED, '+sJ+'\n\ttrainerbattle_no_intro '+silphID+', PBPairSilph_Text_defeat\n\tgoto_if_not_defeated '+silphID+', PBPairSilph_Return\n'+talk('PBPairSilph','retreat')+'\tclosemessage\n'+hideActors([sJ,sK,sM])+'\tsetflag FLAG_TEMP_A\nPBPairSilph_Return::\n\treturn\n'+commonText(f,'PBPairSilph',{jessie:'JESSIE: There is that troublemaker again!',james:'JAMES: We cannot let you ruin the boss plans this time!',meowth:'MEOWTH: Prepare yourselves!',defeat:'We cannot catch a break!',retreat:'JESSIE: This is not over, twerp!\\pJAMES: The boss is all yours!',needTwo:'You need two Pokémon ready to battle. We will be waiting!'});
 });
}
// Old Continue refreshes only scripts, so migrate the few reviewed static actor slots.
// Do not touch any other map or saved coordinates / moved NPCs.
function validatePairLocalLabels(f){
 for(const n of MAPS){
  const sc=read(f,scriptPath(n));
  const definitions=new Set([...sc.matchAll(/^(PBPair\w+)::?$/gm)].map(m=>m[1]));
  for(const line of sc.split('\n')){
   if(!/^\s+(?:msgbox|trainerbattle_no_intro|goto(?:_if_\w+)?|call(?:_if_\w+)?|applymovement)\b/.test(line))continue;
   for(const label of line.match(/\bPBPair\w+\b/g)||[])if(!definitions.has(label))throw Error('Unresolved scripted-pair label: '+n+' '+label);
  }
 }
}
function migration(f){
 const m=read(f,OV);
 const anchor='&& gMapHeader.events->objectEventCount == 13\n        && mapHeaderObjTemplates[11].localId == 12 && mapHeaderObjTemplates[12].localId == 13)';
 let s=one(m,anchor,'&& gMapHeader.events->objectEventCount == 14\n        && mapHeaderObjTemplates[11].localId == 12 && mapHeaderObjTemplates[12].localId == 13 && mapHeaderObjTemplates[13].localId == 14)');
 s=one(s,'        FlagSet(FLAG_TEMP_A);\n    }\n#endif\n}',`        if (savObjTemplates[13].localId == 0)
            savObjTemplates[13] = mapHeaderObjTemplates[13];
        FlagSet(FLAG_TEMP_A);
    }
    else if (gSaveBlock1Ptr->location.mapGroup == MAP_GROUP(MAP_ROCKET_HIDEOUT_B4F)
        && gSaveBlock1Ptr->location.mapNum == MAP_NUM(MAP_ROCKET_HIDEOUT_B4F)
        && gMapHeader.events->objectEventCount == 10)
    {
        savObjTemplates[4] = mapHeaderObjTemplates[4];
        savObjTemplates[5] = mapHeaderObjTemplates[5];
        if (savObjTemplates[9].localId == 0)
            savObjTemplates[9] = mapHeaderObjTemplates[9];
        if (FlagGet(PY_TRAINER_FLAG(TRAINER_PY_STUDIO_HIDEOUT_PAIR))
            || FlagGet(FLAG_PY_FRLG_HIDE_CELADON_ROCKETS)
            || (FlagGet(PY_TRAINER_FLAG(TRAINER_PY_FRLG_TEAM_ROCKET_GRUNT_16))
                && FlagGet(PY_TRAINER_FLAG(TRAINER_PY_FRLG_TEAM_ROCKET_GRUNT_17))))
            FlagSet(FLAG_TEMP_A);
    }
    else if (gSaveBlock1Ptr->location.mapGroup == MAP_GROUP(MAP_POKEMON_TOWER_7F)
        && gSaveBlock1Ptr->location.mapNum == MAP_NUM(MAP_POKEMON_TOWER_7F)
        && gMapHeader.events->objectEventCount == 6)
    {
        savObjTemplates[3] = mapHeaderObjTemplates[3];
        if (savObjTemplates[4].localId == 0)
            savObjTemplates[4] = mapHeaderObjTemplates[4];
        if (savObjTemplates[5].localId == 0)
            savObjTemplates[5] = mapHeaderObjTemplates[5];
        if (FlagGet(PY_TRAINER_FLAG(TRAINER_PY_FRLG_TEAM_ROCKET_GRUNT_21)))
            FlagSet(FLAG_PY_FRLG_HIDE_TOWER_ROCKET_3);
    }
    else if (gSaveBlock1Ptr->location.mapGroup == MAP_GROUP(MAP_SILPH_CO_11F)
        && gSaveBlock1Ptr->location.mapNum == MAP_NUM(MAP_SILPH_CO_11F)
        && gMapHeader.events->objectEventCount == 9)
    {
        for (i = 6; i <= 8; i++)
            if (savObjTemplates[i].localId == 0)
                savObjTemplates[i] = mapHeaderObjTemplates[i];
        if (FlagGet(PY_TRAINER_FLAG(TRAINER_PY_STUDIO_SILPH_PAIR))
            || FlagGet(FLAG_PY_FRLG_HIDE_SAFFRON_ROCKETS))
            FlagSet(FLAG_TEMP_A);
    }
#endif
}`);
 f.set(OV,sourceBytes(s));
}
export function inspectRocketPairCampaign(f,engine){
 try{
  if(engine!=='pokeemerald'||!read(f,'Makefile').includes('BUILD_NAME := pikayellow')||!read(f,scriptPath(MAPS[0])).includes('PBPairMoon_Start::'))return null;
  const installed=read(f,CAMP).includes('#define '+hideID+' 859')&&read(f,CAMP).includes('#define '+silphID+' 860');
  if(installed){for(const [i,n] of MAPS.entries()){const j=loadMap(f,n);if(!j.object_events.some(x=>x.graphics_id===gId)||!read(f,scriptPath(n)).includes('trainerbattle_no_intro '+ROCKET_PAIR_STAGES[i].id))return null;}}
  return {installed,stages:ROCKET_PAIR_STAGES.map((v,i)=>{
   const party=read(f,PARTY),r=party.split('=== '+v.id+' ===\n')[1]?.split('\n=== ')[0];
   const levels=r?[...r.matchAll(/^Level: (\d+)$/gm)].map(m=>Number(m[1])):[];
   return {...v,levels:installed&&levels.length===3?levels:v.levels};
  })};
 }catch{return null;}
}
export function applyRocketPairCampaign(original,files,engine,s){
 validateRocketPairSettings(s);
 const q=s.sourceRocketPairCampaign;if(!q)return files;
 if(s.sourcePairedBattle)throw Error('Queue the existing-pair campaign separately from creation.');
 const profile=inspectRocketPairCampaign(original,engine);
 if(!profile)throw Error('Attach the reviewed installed Mt Moon PikaYellow source.');
 const out=new Map(files);
 if(!profile.installed){
  for(const n of MAPS)for(const p of [mapPath(n),scriptPath(n)])if(read(original,p)!==read(files,p))throw Error('Pair scene already has a queued map/script edit: '+n);
  const all=[CAMP,'include/constants/opponents.h','include/constants/opponents_frlg.h','include/constants/opponents_hns.h'].map(p=>read(files,p)).join('\n');
  // Reserved non-donor trainer IDs; do not overwrite an existing project trainer.
  if(/^\s*#define\s+TRAINER_\w+\s+(?:859|860|0x35[bBcC])\b/im.test(all)||all.includes(hideID)||all.includes(silphID))throw Error('Pair IDs 859/860 already allocated.');
  for(const [path,b] of files)if(/^data\/.*\.(?:inc|s)$/.test(path)&&/\b(?:trainerbattle(?:_\w+)?|goto_if_(?:not_)?defeated|settrainerflag|cleartrainerflag)\s+(?:859|860|0x35[bBcC])\b/i.test(sourceText(b)))throw Error('Pair IDs referenced by '+path);
  edit(out,CAMP,v=>one(v,'#define PY_TRAINER_BASE 864','#define '+hideID+' 859\n#define '+silphID+' 860\n#define PY_TRAINER_BASE 864'));
  installThirdActor(out);moon(out);hideout(out);tower(out);silph(out);migration(out);
 }
 for(const name of HEROES)asset(out,name,q.actors[name]);
 editTeams(out,q.levels,profile.installed);
 validatePairLocalLabels(out);
 return out;
}
