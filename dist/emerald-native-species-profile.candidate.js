export const PROFILE_FILES={
  "include/constants/species.h": [
    55257,
    490257743
  ],
  "include/constants/pokedex.h": [
    39624,
    1566629944
  ],
  "include/constants/moves.h": [
    27904,
    3344438975
  ],
  "include/constants/abilities.h": [
    10151,
    3925295158
  ],
  "include/constants/pokemon.h": [
    15671,
    1205213847
  ],
  "include/constants/tms_hms.h": [
    1246,
    1727912809
  ],
  "include/config/species_enabled.h": [
    34092,
    1792188646
  ],
  "include/config/pokemon.h": [
    10537,
    912685845
  ],
  "include/config/overworld.h": [
    17566,
    2804425978
  ],
  "include/global.h": [
    37182,
    1939292431
  ],
  "src/pokemon.c": [
    238018,
    1155525793
  ],
  "src/daycare.c": [
    48543,
    2617805367
  ],
  "src/data/pokemon/species_info.h": [
    10974,
    1719437017
  ],
  "src/data/pokemon/pokedex_orders.h": [
    120196,
    3162726871
  ],
  "src/data/graphics/pokemon.h": [
    1968070,
    363218779
  ],
  "src/data/object_events/object_event_pic_tables_followers.h": [
    234439,
    2815555613
  ],
  "tools/learnset_helpers/make_teachables.py": [9179, 4110546842],
  "src/graphics.c": [
    168215,
    79904521
  ],
  "src/data/pokemon/species_info/gen_1_families.h": [
    785373,
    2724521350
  ],
  "src/data/pokemon/species_info/gen_2_families.h": [
    331777,
    60621652
  ],
  "src/data/pokemon/species_info/gen_3_families.h": [
    503657,
    902968424
  ],
  "src/data/pokemon/species_info/gen_4_families.h": [
    287478,
    612138152
  ],
  "src/data/pokemon/species_info/gen_5_families.h": [
    505490,
    148784691
  ],
  "src/data/pokemon/species_info/gen_6_families.h": [
    295871,
    1220566259
  ],
  "src/data/pokemon/species_info/gen_7_families.h": [
    303686,
    2068009830
  ],
  "src/data/pokemon/species_info/gen_8_families.h": [
    323141,
    3965645715
  ],
  "src/data/pokemon/species_info/gen_9_families.h": [
    317262,
    3089185919
  ],
  "graphics/pokemon/icon_palettes/pal0.pal": [
    214,
    2848137863
  ],
  "graphics/pokemon/icon_palettes/pal1.pal": [
    214,
    1297049927
  ],
  "graphics/pokemon/icon_palettes/pal2.pal": [
    215,
    985413404
  ],
  "graphics/pokemon/icon_palettes/pal3.pal": [
    214,
    3622416238
  ],
  "graphics/pokemon/icon_palettes/pal4.pal": [
    214,
    2735088679
  ],
  "graphics/pokemon/icon_palettes/pal5.pal": [
    213,
    216488258
  ]
};
// Reviewed source-export candidate; native binary and on-device build remain guarded.
import {parseSpeciesPack,speciesPackJSON} from './species-pack.js';
import {crc32} from './zip.js';
import {sourceBytes,sourceText} from './source-archive.js';
import {spritePNG} from './source-assets.js';
import {applyEmeraldRegisteredAbilities,emeraldCustomAbilitySymbol} from './emerald-source-ability.js';
import {HELD_FORM_ITEMS} from './source-held-form.js';
export const EMERALD_SPECIES_PIN='79dd436920845ebc145577649de624f65298c209';
const require=(ok,msg)=>{if(!ok)throw Error(msg);};
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const stat=['hp','attack','defense','speed','specialAttack','specialDefense'];
const fields=['HP','Attack','Defense','Speed','SpAttack','SpDefense'];
const symbol=(base,v)=>{require(typeof v==='string','Missing native reference');const s=v.toUpperCase().replace(/[^A-Z0-9]+/g,'_').replace(/^_+|_+$/g,'');return s.startsWith(base+'_')?s:base+'_'+s;};
const rgb555=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)>>3).join(',');
const palMatch=(a,b)=>a.every((v,i)=>rgb555(v)===rgb555(b[i]));
// The published browser gbagfx rejects LF-only JASC palettes. CRLF is accepted by both native and WASI tools.
const palFile=p=>sourceBytes('JASC-PAL\r\n0100\r\n16\r\n'+p.map(c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)).join(' ')).join('\r\n')+'\r\n');
const lit=(s,max,label)=>{require(typeof s==='string'&&s.length>0&&s.length<=max&&/^[A-Za-z0-9 ,.!?'-]+$/.test(s),label+' must use reviewed plain game characters and fit '+max+' characters');return JSON.stringify(s);};
const png=(v,layout)=>{const n=v.frames.length,w=v.width,h=v.height,vertical=layout!=='horizontal';const data=vertical?v.frames.flat():Array.from({length:h},(_,y)=>v.frames.flatMap(p=>p.slice(y*w,(y+1)*w))).flat();return spritePNG(data,vertical?w:w*n,vertical?h*n:h,v.normal);};
function wrapDex(s){lit(s,90,'Dex entry');const lines=[];let line='';for(const word of s.split(' ')){require(word.length<=28,'Dex word too long');if((line+' '+word).trim().length>28){lines.push(line);line=word;}else line=(line+' '+word).trim();}if(line)lines.push(line);require(lines.length<=4,'Dex entry exceeds four reviewed handheld lines');return 'COMPOUND_STRING('+lines.map((l,i)=>JSON.stringify(l+(i===lines.length-1?'':'\n'))).join(' ')+')';}
export function compileEmeraldSpeciesCandidate(files,packInput,{heldFormItem,original=files,starterAbility}={}){
 for(const [path,[len,crc]] of Object.entries(PROFILE_FILES)){const b=files.get(path);require(b?.length===len&&crc32(b)===crc,'Reviewed Emerald source differs: '+path);}
 const p=parseSpeciesPack(typeof packInput==='string'?packInput:speciesPackJSON(packInput));
 let rows=p.species;
 require(rows.length<=2,'Initial native candidate supports one or two species only');
 const alternate=rows.find(r=>r.kind==='alternate');
 let heldPair=null;
 if(alternate||heldFormItem!==undefined){
   require(rows.length===2&&alternate,'A held-item form requires exactly one new base and its alternate form');
   const base=rows.find(r=>r.key===alternate.parent&&r.kind==='new');
   require(base&&base!==alternate&&!base.parent,'A held-item form must reference its selected new base');
   require(Object.hasOwn(HELD_FORM_ITEMS,heldFormItem),'Choose a reviewed held-item trigger for the alternate form');
   if(alternate.formCriteria)require(alternate.formCriteria.method==='heldItem'&&[HELD_FORM_ITEMS[heldFormItem],HELD_FORM_ITEMS[heldFormItem].replace(/ \(new item\)$/,'')].some(n=>n.toLowerCase()===alternate.formCriteria.item.toLowerCase()),'Selected held item differs from the portable form criterion');
   require(Array.isArray(base.evolutions)&&base.evolutions.length===0&&Array.isArray(alternate.evolutions)&&alternate.evolutions.length===0,'Initial held-item forms cannot also have level evolutions');
   require(base.growthRate===alternate.growthRate&&base.breeding?.genderRatio===alternate.breeding?.genderRatio&&eq(base.breeding?.eggGroups,alternate.breeding?.eggGroups)&&base.breeding?.eggCycles===alternate.breeding?.eggCycles,'Held-item forms must preserve growth and breeding identity');
   require(['primary','secondary','hidden'].every(k=>Boolean(base.abilities?.[k])===Boolean(alternate.abilities?.[k])),'Held-item forms must preserve available ability slots');
   // Base first makes the canonical National Dex lookup unambiguous.
   rows=[base,alternate];heldPair={base:base.key,target:alternate.key,item:heldFormItem};
 }
 const result=new Map(),get=path=>sourceText(files.get(path)),set=(path,value)=>result.set(path,typeof value==='string'?sourceBytes(value):value);
 const replace=(path,anchor,value)=>{const s=result.has(path)?sourceText(result.get(path)):get(path);require(s.split(anchor).length===2,'Native source anchor changed: '+path);set(path,s.replace(anchor,value));};
 const native=(prefix,v,path)=>{const sym=symbol(prefix,v);require(new RegExp('\\b'+sym+'\\b').test(get(path)),'Unknown native reference: '+sym);return sym;};
 const designs=new Map();
 for(const r of rows)for(const slot of ['primary','secondary','hidden']){
   const key=r.abilities?.[slot]?.custom;if(!key)continue;
   const design=r.abilityDesigns.find(a=>a.key===key),prior=designs.get(key);
   require(!prior||JSON.stringify(prior.design)===JSON.stringify(design),'Conflicting portable ability recipe: '+key);
   const record=prior??{design,bindings:[]};
   record.bindings.push({species:r.key,slot});designs.set(key,record);
 }
 const sorted=[...designs.keys()].sort();
 const abilities=new Map(sorted.map((key,i)=>{
   const index=i+Number(!!starterAbility);
   return [key,{...designs.get(key),symbol:emeraldCustomAbilitySymbol(index),id:320+index}];
 }));
 const moves=v=>native('MOVE',v,'include/constants/moves.h'),ability=v=>v===null?'ABILITY_NONE':v?.custom?abilities.get(v.custom).symbol:native('ABILITY',v,'include/constants/abilities.h');
 const con=(prefix,v)=>native(prefix,v,'include/constants/pokemon.h');
 const tms=get('include/constants/tms_hms.h'),tm=new Set([...tms.split('#define FOREACH_HM')[0].matchAll(/F\(([A-Z_0-9]+)\)/g)].map(x=>'MOVE_'+x[1])),hm=new Set([...tms.split('#define FOREACH_HM')[1].split('#define FOREACH_TMHM')[0].matchAll(/F\(([A-Z_0-9]+)\)/g)].map(x=>'MOVE_'+x[1])),tutor=new Set(["MOVE_BODY_SLAM", "MOVE_COUNTER", "MOVE_DEFENSE_CURL", "MOVE_DOUBLE_EDGE", "MOVE_DREAM_EATER", "MOVE_DYNAMIC_PUNCH", "MOVE_ENDURE", "MOVE_EXPLOSION", "MOVE_FIRE_PUNCH", "MOVE_FURY_CUTTER", "MOVE_ICE_PUNCH", "MOVE_ICY_WIND", "MOVE_MEGA_KICK", "MOVE_MEGA_PUNCH", "MOVE_METRONOME", "MOVE_MIMIC", "MOVE_MUD_SLAP", "MOVE_PSYCH_UP", "MOVE_ROCK_SLIDE", "MOVE_ROLLOUT", "MOVE_SEISMIC_TOSS", "MOVE_SLEEP_TALK", "MOVE_SNORE", "MOVE_SOFT_BOILED", "MOVE_SUBSTITUTE", "MOVE_SWAGGER", "MOVE_SWIFT", "MOVE_SWORDS_DANCE", "MOVE_THUNDER_PUNCH", "MOVE_THUNDER_WAVE"]);
 const iconPals=Array.from({length:6},(_,i)=>get('graphics/pokemon/icon_palettes/pal'+i+'.pal').trim().split(/\r?\n/).slice(3).map(l=>l.trim().split(/\s+/).map(Number).map(n=>n>>3).join(',')));
 const defs=rows.map((r,i)=>({r,id:'PB_'+r.key.toUpperCase().replace(/[^A-Z0-9]/g,'_'),slot:1573+i,dex:1026+(heldPair?0:i)}));
 for(const d of defs)d.dexSymbol=heldPair?defs[0].id:d.id;
 const dexDefs=heldPair?[defs[0]]:defs;
 const formTag=heldPair?'PbHeld_'+defs[0].id.slice(3):null;
 const formTables=heldPair?`\nstatic const u16 s${formTag}Species[] = { SPECIES_${defs[0].id}, SPECIES_${defs[1].id}, FORM_SPECIES_END };\nstatic const struct FormChange s${formTag}Changes[] = { {FORM_CHANGE_ITEM_HOLD, SPECIES_${defs[0].id}, ITEM_NONE}, {FORM_CHANGE_ITEM_HOLD, SPECIES_${defs[1].id}, ${heldPair.item}}, {FORM_CHANGE_TERMINATOR} };\n`:'';

 require(new Set(defs.map(x=>x.id)).size===defs.length,'Species symbols collide');
 const bykey=new Map(defs.map(d=>[d.r.key,d]));
 let declarations='',learnsets='',pics='',records='';
 for(const d of defs){const {r,id}=d,tag='Pb'+id.slice(3),root='graphics/pokemon/pb_'+id.slice(3).toLowerCase();
   require(['new','evolution'].includes(r.kind)||heldPair&&r.kind==='alternate','Only new base species, direct level evolutions or a reviewed held-item alternate form supported');
   require(!r.parent||['evolution','alternate'].includes(r.kind)&&bykey.has(r.parent),'Native parent must be in this pack');
   require(r.kind!=='evolution'||r.parent&&bykey.get(r.parent)?.r.evolutions?.some(e=>e.target===r.key),'Missing native parent evolution');
   require(r.types?.length&&stat.every(k=>r.stats?.[k]!=null&&r.evYield?.[k]!=null),'Missing complete stats / EV yield');
   require(stat.reduce((n,k)=>n+r.evYield[k],0)<=3,'Native EV yield cannot exceed 3');
   require(r.abilities&&['primary','secondary','hidden'].every(k=>Object.hasOwn(r.abilities,k))&&r.abilities.primary,'Missing ability slots');
   require(r.learnsets&&['levelUp','tm','hm','tutor','egg'].every(k=>Array.isArray(r.learnsets[k])),'Missing learnset category');
   require(r.learnsets.levelUp.length&&r.learnsets.levelUp.every((e,i,a)=>e.level>=1&&e.level<=100&&(!i||e.level>=a[i-1].level)),'Level-up moves must be sorted and levels 1–100');
   require(r.learnsets.levelUp.some(e=>e.level===1),'At least one level-1 move required');
   const nativeMoves={tm:r.learnsets.tm.map(moves),hm:r.learnsets.hm.map(moves),tutor:r.learnsets.tutor.map(moves)};
   const sets={tm,hm,tutor};for(const k of Object.keys(sets))for(const m of nativeMoves[k])require(sets[k].has(m),'Not a native '+k+' move: '+m);
   const teach=[...new Set(Object.values(nativeMoves).flat())].sort();for(const m of teach)for(const k of Object.keys(sets))if(sets[k].has(m))require(nativeMoves[k].includes(m),'Native shared teachability would enable '+m+' in '+k+' too');
   require(r.breeding?.eggGroups?.length&&r.breeding.eggCycles!=null&&r.breeding.genderRatio!=null,'Missing breeding data');
   const base=r.parent||r.key;require(!r.breeding.hatchSpecies||r.breeding.hatchSpecies===base,'Hatch override unsupported');
   require(r.heldItems?.length===0,'Held-item odds are not yet supported');
   require(!r.drops?.length,'Custom item drops require a native adapter');
   require(!r.formCriteria||heldPair&&r.kind==='alternate','Unsupported portable form criterion');
   require([r.catchRate,r.baseExperience,r.friendship].every(Number.isInteger)&&r.catchRate>0,'Missing catch/experience/friendship');
   require(r.growthRate&&r.dex?.heightDm>0&&r.dex?.weightHg>0,'Missing growth / dex metadata');
   require(r.dex.nationalNumber==null||r.dex.nationalNumber===d.dex,'Native national number differs from requested number');
   require(r.dex.regionalNumber==null,'Custom regional order not supported yet');
   const name=lit(r.name,12,'Species name'),category=lit(r.dex.category,12,'Dex category'),desc=wrapDex(r.dex.entry);
   const evol=r.evolutions;require(Array.isArray(evol)&&evol.length<=1,'Only one level evolution supported');
   const e=evol[0];if(e)require(e.method.toLowerCase()==='level'&&e.level&&bykey.get(e.target)?.r.parent===r.key&&e.target!==r.key&&!e.item&&!e.condition,'Unsupported or invalid level evolution');
   require(!e||!bykey.get(e.target).r.evolutions?.length,'Only a two-stage line supported');
   const {front,back,icon,follower}=r.art;require(!r.art.overworld,'Candidate requires a native 32x32 six-frame follower sheet, not human overworld frames');
   const art=[['front',front,64,64,[1,2]],['back',back,64,64,[1]],['icon',icon,32,32,[2]],['follower',follower,32,32,[6]]];
   for(const [k,v,w,h,n] of art)require(v?.width===w&&v.height===h&&n.includes(v.frames.length)&&v.shiny&&v.frames.every(f=>f.some(Boolean)),k+' art must be complete native dimensions and frame count');
   require(palMatch(front.normal,back.normal)&&palMatch(front.shiny,back.shiny),'Native battle front and back must share normal and shiny palettes');
   const used=new Set(icon.frames.flat());let ip=iconPals.findIndex(p=>[...used].every(i=>i===0||p[i]===rgb555(icon.normal[i])&&p[i]===rgb555(icon.shiny[i])));require(ip>=0,'Menu icon must match one native shared icon palette, without unique shiny icon');
   const battleFront={...front,frames:front.frames.length===1?[front.frames[0],front.frames[0]]:front.frames};
   const assets={'anim_front.png':png(battleFront,'vertical'),'back.png':png(back,'vertical'),'icon.png':png(icon,'vertical'),'overworld.png':png(follower,'horizontal'),'normal.pal':palFile(front.normal),'shiny.pal':palFile(front.shiny),'overworld_normal.pal':palFile(follower.normal),'overworld_shiny.pal':palFile(follower.shiny)};
   for(const [f,b] of Object.entries(assets)){const path=root+'/'+f;require(!files.has(path)&&!result.has(path),'Existing asset would be overwritten: '+path);set(path,b);}
   declarations+=`\nconst u32 gMonFrontPic_${tag}[] = INCGFX_U32("${root}/anim_front.png", ".4bpp.smol");\nconst u32 gMonBackPic_${tag}[] = INCGFX_U32("${root}/back.png", ".4bpp.smol");\nconst u16 gMonPalette_${tag}[] = INCGFX_U16("${root}/normal.pal", ".gbapal");\nconst u16 gMonShinyPalette_${tag}[] = INCGFX_U16("${root}/shiny.pal", ".gbapal");\nconst u8 gMonIcon_${tag}[] = INCGFX_U8("${root}/icon.png", ".4bpp");\nconst u32 gObjectEventPic_${tag}[] = INCGFX_COMP("${root}/overworld.png", ".4bpp", "-mwidth 4 -mheight 4");\nconst u16 gOverworldPalette_${tag}[] = INCGFX_U16("${root}/overworld_normal.pal", ".gbapal");\nconst u16 gShinyOverworldPalette_${tag}[] = INCGFX_U16("${root}/overworld_shiny.pal", ".gbapal");\n`;
   pics+=`\nstatic const struct SpriteFrameImage sPicTable_${tag}[] = { overworld_ascending_frames(gObjectEventPic_${tag}, 4, 4), };\n`;
   learnsets+=`\nstatic const struct LevelUpMove s${tag}LevelUpLearnset[] = { ${r.learnsets.levelUp.map(e=>'LEVEL_UP_MOVE('+e.level+', '+moves(e.move)+')').join(', ')}, LEVEL_UP_END };\nstatic const u16 s${tag}TeachableLearnset[] = { ${teach.map(m=>m+', ').join('')}MOVE_UNAVAILABLE };\nstatic const u16 s${tag}EggMoveLearnset[] = { ${r.learnsets.egg.map(m=>moves(m)+', ').join('')}MOVE_UNAVAILABLE };\n`;
   const stats=stat.map((k,i)=>'.base'+fields[i]+' = '+r.stats[k]+', .evYield_'+fields[i]+' = '+r.evYield[k]+',').join('\n');
   const groups=r.breeding.eggGroups.map(x=>con('EGG_GROUP',x));if(groups.length===1)groups.push(groups[0]);
   const types=r.types.map(x=>con('TYPE',x));if(types.length===1)types.push(types[0]);
   const gender=r.breeding.genderRatio==='genderless'?'MON_GENDERLESS':r.breeding.genderRatio===0?'MON_MALE':r.breeding.genderRatio===100?'MON_FEMALE':'PERCENT_FEMALE('+r.breeding.genderRatio+')';
   const color='BODY_COLOR_BLACK'; // candidate does not yet infer Pokédex colour
   records+=`\n    [SPECIES_${id}] = {\n${stats}\n.types = MON_TYPES(${types.join(', ')}), .catchRate = ${r.catchRate}, .expYield = ${r.baseExperience},\n.genderRatio = ${gender}, .eggCycles = ${r.breeding.eggCycles}, .friendship = ${r.friendship}, .growthRate = ${con('GROWTH',r.growthRate)}, .eggGroups = MON_EGG_GROUPS(${groups.join(', ')}), .abilities = { ${['primary','secondary','hidden'].map(k=>ability(r.abilities[k])).join(', ')} },\n.bodyColor = ${color}, .speciesName = _(${name}), .cryId = CRY_NONE, .natDexNum = NATIONAL_DEX_${d.dexSymbol}, .categoryName = _(${category}), .height = ${r.dex.heightDm}, .weight = ${r.dex.weightHg}, .description = ${desc}, .pokemonScale=256, .trainerScale=256,\n.frontPic = gMonFrontPic_${tag}, .frontPicSize = MON_COORDS_SIZE(64,64), .frontAnimFrames = ANIM_FRAMES(ANIMCMD_FRAME(0,30), ANIMCMD_FRAME(${front.frames.length-1},30),), .frontAnimId = ANIM_V_JUMPS_H_JUMPS, .backPic = gMonBackPic_${tag}, .backPicSize = MON_COORDS_SIZE(64,64), .backPicYOffset=0, .backAnimId = BACK_ANIM_NONE, .palette = gMonPalette_${tag}, .shinyPalette = gMonShinyPalette_${tag}, .iconSprite = gMonIcon_${tag}, .iconPalIndex = ${ip}, FOOTPRINT(QuestionMark)\nOVERWORLD(sPicTable_${tag}, SIZE_32x32, SHADOW_SIZE_M, TRACKS_FOOT, sAnimTable_Following, gOverworldPalette_${tag}, gShinyOverworldPalette_${tag})\n.levelUpLearnset = s${tag}LevelUpLearnset, .teachableLearnset = s${tag}TeachableLearnset, .eggMoveLearnset = s${tag}EggMoveLearnset, ${heldPair?' .formSpeciesIdTable = s'+formTag+'Species, .formChangeTable = s'+formTag+'Changes,':''} ${e?' .evolutions = EVOLUTION({EVO_LEVEL, '+e.level+', SPECIES_'+bykey.get(e.target).id+'}),':''}\n    },\n`;
 }
 replace('include/constants/species.h','    SPECIES_CUSTOM_END,',defs.map(d=>'    SPECIES_'+d.id+',').join('\n')+'\n    SPECIES_CUSTOM_END,');
 replace('include/constants/pokedex.h','    NATIONAL_DEX_PECHARUNT,\n};','    NATIONAL_DEX_PECHARUNT,\n'+dexDefs.map(d=>'    NATIONAL_DEX_'+d.id+',').join('\n')+'\n};');
 replace('include/constants/pokedex.h','#define NATIONAL_DEX_COUNT  NATIONAL_DEX_PECHARUNT','#define NATIONAL_DEX_COUNT  NATIONAL_DEX_'+dexDefs.at(-1).id);
 // Keep every stock entry in its original order, insert the new entries by native metadata.
 const dexMeta=new Map();
 for(let i=1;i<=9;i++){const src=get('src/data/pokemon/species_info/gen_'+i+'_families.h');for(const m of src.matchAll(/\.natDexNum\s*=\s*(NATIONAL_DEX_[A-Z0-9_]+)/g)){const before=src.slice(Math.max(0,m.index-500),m.index),after=src.slice(m.index,m.index+900),names=[...before.matchAll(/\.speciesName\s*=\s*_\("([^"]+)"\)/g)],h=after.match(/\.height\s*=\s*(\d+)/),w=after.match(/\.weight\s*=\s*(\d+)/);if(names.length&&h&&w&&!dexMeta.has(m[1]))dexMeta.set(m[1],{Alphabetical:names.at(-1)[1].toUpperCase(),Height:Number(h[1]),Weight:Number(w[1])});}}
 // Minior's weight is form-specific; pinned order explicitly lists CORE_RED (3 hg).
 dexMeta.set('NATIONAL_DEX_MINIOR',{Alphabetical:'MINIOR',Height:3,Weight:3});
 for(const d of dexDefs)dexMeta.set('NATIONAL_DEX_'+d.id,{Alphabetical:d.r.name.toUpperCase(),Height:d.r.dex.heightDm,Weight:d.r.dex.weightHg});
 const order='src/data/pokemon/pokedex_orders.h';let tableCount=0;
 set(order,get(order).replace(/(const u16 gPokedexOrder_(Alphabetical|Weight|Height)\[\] =\n\{)([\s\S]*?)(\n\};)/g,(_all,head,mode,body,end)=>{tableCount++;const matches=[...body.matchAll(/^([ \t]*)(NATIONAL_DEX_[A-Z0-9_]+),.*$/gm)];require(matches.length===1025,'Native Pokédex order count changed');require(matches.every(m=>dexMeta.has(m[2])),'Missing native sort metadata: '+matches.filter(m=>!dexMeta.has(m[2])).map(m=>m[2]).join(', '));const insertions=[];for(const d of dexDefs){const sym='NATIONAL_DEX_'+d.id,v=dexMeta.get(sym)[mode];const pos=matches.find(m=>dexMeta.has(m[2])&&dexMeta.get(m[2])[mode]>v)?.index??body.length;insertions.push({pos,sym,v});}insertions.sort((a,b)=>b.pos-a.pos||(a.v<b.v?1:a.v>b.v?-1:0));for(const x of insertions)body=body.slice(0,x.pos)+(x.pos===body.length?'\n':'')+'    '+x.sym+',\n'+body.slice(x.pos);return head+body+end;}));require(tableCount===3,'Native Pokédex ordering tables missing');
 set('src/data/graphics/pokemon.h',get('src/data/graphics/pokemon.h')+declarations);
 set('src/data/object_events/object_event_pic_tables_followers.h',get('src/data/object_events/object_event_pic_tables_followers.h')+pics);
 replace('src/pokemon.c','#include "data/pokemon/species_info.h"',learnsets+formTables+'\n#include "data/pokemon/species_info.h"');
 replace('src/data/pokemon/species_info.h','    /* You may add any custom species below this point based on the following structure: */',records+'\n    /* You may add any custom species below this point based on the following structure: */');
 if(abilities.size||starterAbility){
   const recipes=[...(starterAbility?[starterAbility.recipe]:[]),...Array.from(abilities.values(),a=>a.design)];
   // Generate registration from the unmodified hooks only once.
   const registered=applyEmeraldRegisteredAbilities(files,'pokeemerald',recipes,original,starterAbility?.species,{exact:!!abilities.size});
   for(const [path,b] of registered)if(b!==files.get(path)){
     require(!result.has(path),'Custom ability writes overlap native Pokémon source: '+path);result.set(path,b);
   }
 }
 const list=[...abilities.values()].map(({design,symbol,id,bindings})=>({key:design.key,name:design.name,symbol,id,bindings}));
 const singleton=list.length===1?{key:list[0].key,name:list[0].name,symbol:list[0].symbol,bindings:list[0].bindings}:null;
 return{changes:result,...(list.length?{customAbilities:list}:{}),...(singleton?{customAbility:singleton}:{}),species:defs.map(({r,id,slot,dex})=>({key:r.key,symbol:'SPECIES_'+id,slot,dex})),profile:EMERALD_SPECIES_PIN,...(heldPair?{heldForm:{...heldPair,baseSlot:defs[0].slot,targetSlot:defs[1].slot,sharedDex:defs[0].dex}}:{}),limitations:['Candidate only: no existing-save compatibility claim','National Dex listing verified; alternative sort modes still need runtime tests','Cry/footprint use explicit native placeholders','Follower assets supplied, engine follower system off by default','No distinct shiny icon (native shared palette)','No regional dex, held-item odds, arbitrary forms or other evolutions']};
}
