// Source-only reviewed paired trainer encounter. No donor art is bundled;
// imports are explicit, exact native frame and palette data are retained.
import {sourceText,sourceBytes,readSourceZip} from './source-archive.js';
import {readRawSourceSprite,spritePNG} from './source-assets.js';
import {encodeSpritePalette,encodeSprite4bpp} from './native-sprites.js';
import {readIndexedPNG} from './ui-game-assets.js';
import {validateDialogueText} from './source-map-dialogue.js';
import {readFieldDialogueMetrics,fitFieldDialogue,measureFieldDialogue} from './native-dialogue-composer.js';
export const PAIR_MAP='data/maps/MtMoon_B2F_Frlg/map.json';
export const PAIR_SCRIPT='data/pikayellow/maps/MtMoon_B2F_Frlg/scripts.inc';
const CELLS='data/layouts/MtMoon_B2F_Frlg/map.bin',LAYOUT='data/layouts/layouts.json';
const CAMP='include/constants/pikayellow_campaign.h',OPP=['include/constants/opponents.h','include/constants/opponents_frlg.h','include/constants/opponents_hns.h',CAMP];
const PARTY='src/data/trainers_pikayellow.party',GFX='include/constants/event_objects.h',OBJ='src/data/object_events/';
const GRAPHICS=OBJ+'object_event_graphics.h',PICS=OBJ+'object_event_pic_tables.h',INFO=OBJ+'object_event_graphics_info.h',PTR=OBJ+'object_event_graphics_info_pointers.h';
const MOV='src/event_object_movement.c',OV='src/overworld.c',TP='include/constants/trainers.h',TPG='src/data/graphics/trainers.h';
const BASE='PBPairMoon_',TRAINER='TRAINER_PY_STUDIO_MOON_PAIR',PID='TRAINER_PIC_FRONT_PB_MOON_PAIR';
const GIDS=[388,389],TID=863,FLAGS='FLAG_TEMP_A',V='VAR_TEMP_1';
const ACTORS=[{name:'Jessie',x:3,y:8,id:12,graphic:388,pal:0x119d},{name:'James',x:4,y:8,id:13,graphic:389,pal:0x119e}];
const TRIGGERS=[[3,6],[4,6]],TEAM=[['Ekans',14],['Meowth',14],['Koffing',14]];
export const PAIR_TEAM=TEAM;
export const PAIR_DIALOGUE=[['jessie','Jessie challenges the player','JESSIE: Hold it right there!\\pThat fossil is ours!'],['james','James challenges the player','JAMES: Hand it over, or you will have to battle us!'],['defeat','Trainer defeat','How did we lose?'],['retreat','After victory','JESSIE: We will not forget this!\\pJAMES: Let us get out of here!']];
const read=(f,p)=>{if(!f.has(p))throw Error('Missing paired scene source: '+p);return sourceText(f.get(p));};
const change=(f,p,fn)=>f.set(p,sourceBytes(fn(read(f,p))));
function one(s,a,b){const p=s.indexOf(a);if(p<0||s.indexOf(a,p+a.length)>=0)throw Error('Paired scene source anchor changed: '+a.slice(0,60));return s.slice(0,p)+b+s.slice(p+a.length);}
function requireOne(s,a){one(s,a,a)}
function append(f,p,s){change(f,p,v=>v+'\n'+s+'\n')}
const hex=n=>n.toString(16).toUpperCase(),symbol=a=>'PBMoon'+a.name,oid=a=>'LOCALID_PB_MOON_'+a.name.toUpperCase(),gid=a=>'OBJ_EVENT_GFX_PB_MOON_'+a.name.toUpperCase(),paltag=a=>'OBJ_EVENT_PAL_TAG_PB_MOON_'+a.name.toUpperCase();
const allKeys=[PAIR_MAP,PAIR_SCRIPT,CELLS,LAYOUT,CAMP,PARTY,GFX,GRAPHICS,PICS,INFO,PTR,MOV,OV,TP,TPG,'Makefile','include/constants/global.h','include/constants/flags.h','data/event_scripts.s',...OPP];
const raw8=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(v=>Number.isInteger(v)&&v>=0&&v<=255);
function palValid(p){return raw8(p,32)&&p.every((v,i)=>i%2===0||v<128);}
function assetValid(a,w,h,n){return a&&Object.keys(a).every(k=>['raw','palette'].includes(k))&&raw8(a.raw,w*h*n/2)&&palValid(a.palette)&&a.raw.some(v=>v!==0);}
export function validatePairedBattleSettings(s){const r=s.sourcePairedBattle;if(r===undefined)return;
 if(!r||r.version!==1||Object.keys(r).some(k=>!['version','actors','portrait','dialogue'].includes(k))||!r.actors||Object.keys(r.actors).length!==2||!ACTORS.every(a=>assetValid(r.actors[a.name],32,32,9))||!assetValid(r.portrait,64,64,1)||!r.dialogue||Object.keys(r.dialogue).length!==PAIR_DIALOGUE.length||!PAIR_DIALOGUE.every(([k])=>typeof r.dialogue[k]==='string'&&r.dialogue[k].length>0&&r.dialogue[k].length<=1024))throw Error('Incomplete or invalid paired battle. Import both native actor sheets and a reviewed 64×64 indexed portrait.');
}
export async function importPairActors(zip){
 if(zip.length>2*1024*1024)throw Error('Choose a small ZIP containing the two native actor sheets and palettes.');
 const entries=await readSourceZip(zip),out={};
 for(const a of ACTORS){const n=a.name,raw=entries.get(n+'/'+n+'_source_9frames_32x32.4bpp'),p=entries.get(n+'/'+n+'_palette.pal');
 if(!raw||!p)throw Error('Expected '+n+' nine-frame 32×32 4bpp and JASC palette.');
 const lines=sourceText(p).trim().split(/\r?\n/);if(lines.length!==19||lines[0]!=='JASC-PAL'||lines[1]!=='0100'||lines[2]!=='16')throw Error('Use exactly 16 JASC palette slots.');
 const rgb=lines.slice(3).map(l=>l.trim().split(/\s+/).map(Number));if(rgb.some(c=>c.length!==3||c.some(v=>!Number.isInteger(v)||v<0||v>255)))throw Error('Invalid native actor palette.');
 const palette=encodeSpritePalette(rgb.map(c=>'#'+c.map(v=>v.toString(16).padStart(2,'0')).join('')));
 out[n]={raw:[...raw],palette:[...palette]};if(!assetValid(out[n],32,32,9))throw Error('Wrong actor frame size or palette.');}
 return out;
}
export async function importPairPortrait(b){
 if(b.length>256*1024)throw Error('Choose a small indexed 64×64 portrait.');
 // Existing indexed decoder deliberately does not interpret alpha for source
 // tiles. In a portrait, enforce index zero transparency and no partial alpha.
 const v=new DataView(b.buffer,b.byteOffset,b.byteLength);let alpha=null;
 for(let at=8;at+12<=b.length;){const n=v.getUint32(at),t=String.fromCharCode(...b.subarray(at+4,at+8));if(at+12+n>b.length)throw Error('Truncated portrait PNG.');if(t==='tRNS'){if(alpha)throw Error('Duplicate transparency chunk.');alpha=b.slice(at+8,at+8+n);}at+=12+n;if(t==='IEND')break;}
 const p=await readIndexedPNG(b);if(p.width!==64||p.height!==64||p.palette.length>16||!alpha||alpha[0]!==0||[...alpha.slice(1)].some(a=>a!==255)||!p.pixels.some(x=>x===0)||[...p.pixels].some(x=>x>=p.palette.length))throw Error('Portrait needs 64×64, no more than 16 palette entries, index 0 fully transparent and all other entries opaque. Review any palette merges in Sprite Workshop first.');
 const pal=p.palette.slice();while(pal.length<16)pal.push('#000000');
 const rgb5=encodeSpritePalette(pal);
 return {raw:[...encodeSprite4bpp(p.pixels,64,64)],palette:[...rgb5]};
}
function cells(f){const l=JSON.parse(read(f,LAYOUT)).layouts.find(l=>l.id==='LAYOUT_MT_MOON_B2F');if(!l||l.width!==48||l.height!==40||l.blockdata_filepath!==CELLS)throw Error('Paired scene map layout differs.');const b=f.get(CELLS);if(b.length!==48*40*2)throw Error('Invalid native paired scene layout.');const v=new DataView(b.buffer,b.byteOffset,b.byteLength);return(x,y)=>v.getUint16(2*(y*48+x),true);}
function exactMap(f){
 const j=JSON.parse(read(f,PAIR_MAP)),cell=cells(f);if(j.id!=='MAP_MT_MOON_B2F'||j.layout!=='LAYOUT_MT_MOON_B2F'||j.shared_events_map||j.shared_scripts_map||j.object_events_no_include||j.object_events.length!==11||j.coord_events.length!==1||j.coord_events[0].script!=='MtMoon_B2F_EventScript_MiguelTrigger'||j.warp_events.length!==4||j.warp_events[3].x!==5||j.warp_events[3].y!==10)throw Error('Source map event table differs from reviewed Mt Moon.');
 // Both adjacent path cells are the only southward crossing into the exit.
 // No native warp, item, object or script is displaced.
 for(const [x,y] of [...TRIGGERS,...ACTORS.map(a=>[a.x,a.y]),[3,7],[4,7],[3,9],[4,9]]){
  const b=cell(x,y);if((b&0xc00)!==0||b>>>12!==3||['object_events','warp_events','coord_events','bg_events'].some(k=>j[k].some(o=>o.x===x&&o.y===y)))throw Error('Paired scene tile unsafe: '+x+','+y);
 }
 for(let x=0;x<21;x++)if(![3,4,13,14].includes(x)&&!(cell(x,7)&0xc00))throw Error('Reviewed exit chokepoint changed.');
 return j;
}
function assertUnused(f){
 const all=OPP.map(p=>read(f,p)).join('\n');if(/^\s*#define\s+TRAINER_\w+\s+(?:863|0x35f)\b/im.test(all)||all.includes(TRAINER)||!/\(id\) < PY_TRAINER_BASE \? TRAINER_FLAGS_START \+ \(id\)/.test(read(f,'include/constants/flags.h'))||!/#define\s+PY_TRAINER_BASE\s+864\b/.test(all)||!/#define\s+PY_TRAINER_COUNT\s+1488\b/.test(all))throw Error('Reserved native trainer 863 is no longer available. No existing trainer will be replaced.');
 const g=read(f,GFX);for(const a of ACTORS){if(new RegExp('^\\s*#define\\s+OBJ_EVENT_GFX_\\w+\\s+(?:'+a.graphic+'|0x'+a.graphic.toString(16)+')\\b','im').test(g)||new RegExp('^\\s*#define\\s+OBJ_EVENT_PAL_TAG_\\w+\\s+0x'+a.pal.toString(16)+'\\b','im').test(g))throw Error('Reserved actor graphics or palette tag already used.');}
 if(read(f,PARTY).includes(TRAINER)||read(f,TP).includes(PID))throw Error('Paired trainer or portrait already exists.');
 // Reject literal native slot references in map events; symbolic references are
 // already rejected if a definition claims a slot.
 for(const [path,bytes] of f){
  if(/^data\/maps\/[^/]+\/map\.json$/.test(path)&&/"graphics_id"\s*:\s*(?:"(?:388|389)"|(?:388|389)\b)/.test(sourceText(bytes)))throw Error('Actor graphics slot is referenced numerically.');
  if(/^include\/constants\/opponents[^/]*\.h$/.test(path)&&/^\s*#define\s+TRAINER_\w+\s+(?:863|0x35f)\b/im.test(sourceText(bytes)))throw Error('Reserved native trainer 863 is claimed by '+path+'.');
  if(/^data\/.*\.(?:inc|s)$/.test(path)&&/\b(?:trainerbattle(?:_\w+)?|goto_if_(?:not_)?defeated|checktrainerflag|settrainerflag|cleartrainerflag)\s+(?:863|0x35f)\b/i.test(sourceText(bytes)))throw Error('Reserved native trainer 863 is referenced by '+path+'.');
 }
}
export function validatePairedBattleProfile(f){
 exactMap(f);assertUnused(f);const script=read(f,PAIR_SCRIPT);
 requireOne(script,'MtMoon_B2F_OnTransition::\n');if((script.match(/\tsetflag FLAG_PY_FRLG_GOT_FOSSIL_FROM_MT_MOON\b/g)||[]).length!==2)throw Error('Native fossil award contract differs.');
 if(!read(f,'Makefile').includes('BUILD_NAME := pikayellow')||!read(f,'data/event_scripts.s').includes('.include "'+PAIR_SCRIPT+'"')||!/OBJECT_EVENT_TEMPLATES_COUNT\s+64/.test(read(f,'include/constants/global.h'))||!/NUM_OBJ_EVENT_GFX\s+548/.test(read(f,GFX))||script.includes(BASE)||!readFieldDialogueMetrics(f))throw Error('Only the reviewed PikaYellow source profile supports this pair scene.');
 requireOne(read(f,OV),'    for (i = 0; i < OBJECT_EVENT_TEMPLATES_COUNT; i++)\n        savObjTemplates[i].script = mapHeaderObjTemplates[i].script;\n}');
}
export function inspectPairedBattle(f,engine){
 if(!f||engine!=='pokeemerald'||!allKeys.every(p=>f.has(p)))return null;
 try{if(read(f,PAIR_SCRIPT).includes(BASE+'Start::')&&read(f,CAMP).includes(TRAINER))return {installed:true};validatePairedBattleProfile(f);return{map:'Mt Moon B2F',trigger:TRIGGERS,actors:ACTORS.map(({name,x,y})=>({name,x,y})),team:TEAM};}catch{return null;}
}
export function defaultPairDialogue(f){const m=readFieldDialogueMetrics(f);if(!m)throw Error('Native text metrics unavailable.');return Object.fromEntries(PAIR_DIALOGUE.map(([k,,v])=>[k,fitFieldDialogue(v,m)]));}
function dialogueValidation(f,d){const m=readFieldDialogueMetrics(f);if(!m)throw Error('Native text metrics unavailable.');for(const[k] of PAIR_DIALOGUE){validateDialogueText(d[k],read(f,'charmap.txt'));for(const line of d[k].split(/\\[nlp]/))if(measureFieldDialogue(line,m)>m.width)throw Error('Dialogue too wide: '+k+'. Auto-fit before queuing.');}}
export function pairPreview(asset,w,h,n=1){const p=readRawSourceSprite(Uint8Array.from(asset.raw),Uint8Array.from(asset.palette),{width:w,height:h,frames:n});return spritePNG(p.frames.flat(),w,h*n,p.palette);}
function assetFiles(out,a,w,h,n,base,palBase){
 const p=readRawSourceSprite(Uint8Array.from(a.raw),Uint8Array.from(a.palette),{width:w,height:h,frames:n}),png=spritePNG(p.frames.flat(),w,h*n,p.palette),pal='JASC-PAL\n0100\n16\n'+p.palette.map(c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)).join(' ')).join('\n')+'\n';
 if(out.has(base+'.png')||out.has(palBase+'.pal'))throw Error('Paired graphics path already exists.');out.set(base+'.png',png);out.set(palBase+'.pal',sourceBytes(pal));
}
const msg=k=>'\tmsgbox '+BASE+'Text_'+k+'\n';
function buildScripts(d){
 return '\n'+BASE+'Start::\n\tgoto_if_unset FLAG_PY_FRLG_GOT_FOSSIL_FROM_MT_MOON, '+BASE+'Done\n\tgoto_if_defeated '+TRAINER+', '+BASE+'Done\n\tlockall\n\tclearflag '+FLAGS+'\n'+ACTORS.map(a=>'\taddobject '+oid(a)+'\n').join('')+
 '\tapplymovement LOCALID_PLAYER, Common_Movement_FaceDown\n\twaitmovement 0\n'+ACTORS.map(a=>'\tapplymovement '+oid(a)+', '+BASE+'Approach\n').join('')+'\twaitmovement 0\n\tplayse SE_PIN\n'+ACTORS.map(a=>'\tapplymovement '+oid(a)+', '+BASE+'Alert\n').join('')+'\twaitmovement 0\n'+msg('jessie')+msg('james')+'\tclosemessage\n\tsetvar VAR_LAST_TALKED, '+oid(ACTORS[0])+'\n\ttrainerbattle_no_intro '+TRAINER+', '+BASE+'Text_defeat\n\tgoto_if_not_defeated '+TRAINER+', '+BASE+'Cleanup\n'+msg('retreat')+'\tclosemessage\n'+ACTORS.map(a=>'\tapplymovement '+oid(a)+', '+BASE+'Exit\n').join('')+'\twaitmovement 0\n'+BASE+'Cleanup::\n'+ACTORS.map(a=>'\tremoveobject '+oid(a)+'\n').join('')+'\tsetflag '+FLAGS+'\n\treleaseall\n'+BASE+'Done::\n\tend\n\n'+BASE+'Approach::\n\twalk_up\n\tface_up\n\tstep_end\n'+BASE+'Alert::\n\temote_exclamation_mark\n\tstep_end\n'+BASE+'Exit::\n\twalk_down\n\tstep_end\n\n'+Object.entries(d).map(([k,v])=>BASE+'Text_'+k+'::\n\t.string "'+v+'$"\n').join('\n');
}
export function applyPairedBattle(original,files,engine,s){
 validatePairedBattleSettings(s);const q=s.sourcePairedBattle;if(!q)return files;
 if(engine!=='pokeemerald')throw Error('Paired battle requires reviewed PikaYellow source.');
 // Validate applied map edits too; queued geometry/object edits cannot silently
 // move the entrance, consume the native trainer reservation, or overlap actors.
 validatePairedBattleProfile(original);validatePairedBattleProfile(files);dialogueValidation(files,q.dialogue);
 const out=new Map(files),j=exactMap(files);
 for(const a of ACTORS)j.object_events.push({local_id:oid(a),type:'object',graphics_id:gid(a),x:a.x,y:a.y,elevation:3,movement_type:'MOVEMENT_TYPE_FACE_UP',movement_range_x:0,movement_range_y:0,trainer_type:'TRAINER_TYPE_NONE',trainer_sight_or_berry_tree_id:'0',script:BASE+'Done',flag:FLAGS});
 for(const[x,y]of TRIGGERS)j.coord_events.push({type:'trigger',x,y,elevation:3,var:V,var_value:'0',script:BASE+'Start'});
 out.set(PAIR_MAP,sourceBytes(JSON.stringify(j,null,2)+'\n'));
 change(out,PAIR_SCRIPT,v=>one(v,'MtMoon_B2F_OnTransition::\n','MtMoon_B2F_OnTransition::\n\tsetflag '+FLAGS+'\n')+buildScripts(q.dialogue));
 change(out,CAMP,v=>one(v,'#define PY_TRAINER_BASE 864','#define '+TRAINER+' '+TID+'\n#define PY_TRAINER_BASE 864'));
 // Reserve existing graphics IDs; do not shift any established native/dynamic IDs.
 change(out,GFX,v=>one(v,'#define NUM_OBJ_EVENT_GFX                        548',ACTORS.map(a=>'#define '+gid(a)+' '+a.graphic+'\n#define '+paltag(a)+' 0x'+hex(a.pal)).join('\n')+'\n#define NUM_OBJ_EVENT_GFX                        548'));
 for(const a of ACTORS){
 const sym=symbol(a),p='graphics/object_events/pics/people/pb_moon_'+a.name.toLowerCase(),pal='graphics/object_events/palettes/pb_moon_'+a.name.toLowerCase();
 assetFiles(out,q.actors[a.name],32,32,9,p,pal);
 append(out,GRAPHICS,'const u16 gObjectEventPic_'+sym+'[] = INCBIN_U16("'+p+'.4bpp");\nconst u16 gObjectEventPal_'+sym+'[] = INCBIN_U16("'+pal+'.gbapal");');
 append(out,PICS,'static const struct SpriteFrameImage sPicTable_'+sym+'[] = {\n'+Array.from({length:9},(_,i)=>'    overworld_frame(gObjectEventPic_'+sym+', 4, 4, '+i+'),').join('\n')+'\n};');
 append(out,INFO,'const struct ObjectEventGraphicsInfo gObjectEventGraphicsInfo_'+sym+' = {\n    .tileTag = TAG_NONE, .paletteTag = '+paltag(a)+', .reflectionPaletteTag = OBJ_EVENT_PAL_TAG_NONE,\n    .size = 512, .width = 32, .height = 32, .paletteSlot = PALSLOT_NPC_4, .shadowSize = SHADOW_SIZE_M,\n    .inanimate = FALSE, .compressed = FALSE, .tracks = TRACKS_FOOT,\n    .oam = &gObjectEventBaseOam_32x32, .subspriteTables = sOamTables_32x32, .anims = sAnimTable_Standard,\n    .images = sPicTable_'+sym+', .affineAnims = gDummySpriteAffineAnimTable,\n};');
 change(out,PTR,v=>one(v,'const struct ObjectEventGraphicsInfo *const gObjectEventGraphicsInfoPointers[NUM_OBJ_EVENT_GFX] = {','extern const struct ObjectEventGraphicsInfo gObjectEventGraphicsInfo_'+sym+';\nconst struct ObjectEventGraphicsInfo *const gObjectEventGraphicsInfoPointers[NUM_OBJ_EVENT_GFX] = {\n    ['+gid(a)+'] = &gObjectEventGraphicsInfo_'+sym+','));
 change(out,MOV,v=>one(v,'    {NULL,                                  OBJ_EVENT_PAL_TAG_NONE},','    {gObjectEventPal_'+sym+', '+paltag(a)+'},\n    {NULL,                                  OBJ_EVENT_PAL_TAG_NONE},'));
 }
 // Append portrait after existing back IDs (preserve their numeric identities).
 change(out,TP,v=>one(v,'    TRAINER_PIC_COUNT,\n    TRAINER_PIC_BACK_COUNT = (TRAINER_PIC_COUNT - TRAINER_PIC_FRONT_COUNT),','    '+PID+', // appended after established back IDs\n    TRAINER_PIC_COUNT,\n    TRAINER_PIC_BACK_COUNT = ('+PID+' - TRAINER_PIC_FRONT_COUNT),'));
 const p='graphics/trainers/front_pics/pb_moon_pair',pal='graphics/trainers/palettes/pb_moon_pair';assetFiles(out,q.portrait,64,64,1,p,pal);
 change(out,TPG,v=>one(v,'const struct TrainerSprite gTrainerSprites[] =\n{','const u32 gTrainerFrontPic_PBMoonPair[] = INCBIN_U32("'+p+'.4bpp.smol");\nconst u16 gTrainerPalette_PBMoonPair[] = INCBIN_U16("'+pal+'.gbapal");\n\nconst struct TrainerSprite gTrainerSprites[] =\n{\n    TRAINER_SPRITE('+PID+', gTrainerFrontPic_PBMoonPair, gTrainerPalette_PBMoonPair),'));
 append(out,PARTY,'=== '+TRAINER+' ===\nName: DUO\nClass: Team Rocket Frlg\nPic: PB Moon Pair\nGender: Male\nMusic: Aqua\nDouble Battle: No\nAI: Check Bad Move\n\n'+TEAM.map(([n,l])=>n+'\nLevel: '+l+'\nIVs: 0 HP / 0 Atk / 0 Def / 0 SpA / 0 SpD / 0 Spe\n').join('\n'));
 // Old saves in this exact map have only eleven object templates. The normal
 // Continue path refreshes script pointers but not appended templates. Copy
 // only the two reviewed missing slots, leaving the fossil state and Miguel's
 // moved coordinates intact. Temp hide applies before actors can spawn.
 change(out,OV,v=>one(v,'    for (i = 0; i < OBJECT_EVENT_TEMPLATES_COUNT; i++)\n        savObjTemplates[i].script = mapHeaderObjTemplates[i].script;\n}','    for (i = 0; i < OBJECT_EVENT_TEMPLATES_COUNT; i++)\n        savObjTemplates[i].script = mapHeaderObjTemplates[i].script;\n#if IS_PIKAYELLOW\n    if (gSaveBlock1Ptr->location.mapGroup == MAP_GROUP(MAP_MT_MOON_B2F)\n        && gSaveBlock1Ptr->location.mapNum == MAP_NUM(MAP_MT_MOON_B2F)\n        && gMapHeader.events->objectEventCount == 13\n        && mapHeaderObjTemplates[11].localId == 12 && mapHeaderObjTemplates[12].localId == 13)\n    {\n        if (savObjTemplates[11].localId == 0 && savObjTemplates[12].localId == 0)\n        {\n            savObjTemplates[11] = mapHeaderObjTemplates[11];\n            savObjTemplates[12] = mapHeaderObjTemplates[12];\n        }\n        FlagSet(FLAG_TEMP_A);\n    }\n#endif\n}'));
 return out;
}
