import {crc32} from './zip.js';

// Reviewed combined FireRed / Heart & Soul source. Native FRLG sprite banks
// are already compiled in this campaign. Selecting them does not change
// game version, trainer identity, save structure, maps, or other NPCs.
const E='include/constants/event_objects.h',T='include/constants/trainers.h',
 P='src/pokemon.c',C='src/trainer_card.c',H='src/trainer_pokemon_sprites.c',
 R='src/region_map.c';
const enc=new TextEncoder(),dec=new TextDecoder();
const read=(files,path)=>files.has(path)?dec.decode(files.get(path)):'';
const pins={
 [E]:[44794,0x89325f90],[T]:[29970,0xb03921a2],[P]:[345284,0x5bb642d8],
 [C]:[64939,0x1b1748d7],[H]:[11932,0x23d57abe],[R]:[128121,0xd18ff468],
};
// Exact pre-catch tutorial version differs only by the additive Oak
// enum and its three reviewed graphics declarations/table entry.
const preOak={ [T]:[29937,0x5eb882f0], 'src/data/graphics/trainers.h':[77943,0x1e7ec3eb] };
const assets={
 'src/data/object_events/object_event_graphics_info.h':[277148,0xca1dd033],
 'src/data/object_events/object_event_pic_tables.h':[212470,0x4a77d20a],
 'src/data/graphics/trainers.h':[78302,0x1ed6cc4],
};
const rules={
 [E]:[
 ['(IS_HNS ? OBJ_EVENT_GFX_GOLD_NORMAL_HNS     : IS_FRLG ? OBJ_EVENT_GFX_RED_NORMAL','(IS_PIKAYELLOW ? OBJ_EVENT_GFX_RED_NORMAL : IS_HNS ? OBJ_EVENT_GFX_GOLD_NORMAL_HNS     : IS_FRLG ? OBJ_EVENT_GFX_RED_NORMAL'],
 ['(IS_HNS ? OBJ_EVENT_GFX_KRIS_NORMAL_HNS     : IS_FRLG ? OBJ_EVENT_GFX_GREEN_NORMAL','(IS_PIKAYELLOW ? OBJ_EVENT_GFX_GREEN_NORMAL : IS_HNS ? OBJ_EVENT_GFX_KRIS_NORMAL_HNS     : IS_FRLG ? OBJ_EVENT_GFX_GREEN_NORMAL'],
 ],
 [T]:[
 ['(IS_HNS ? TRAINER_PIC_BACK_GOLD_HNS','(IS_PIKAYELLOW ? TRAINER_PIC_BACK_RED : IS_HNS ? TRAINER_PIC_BACK_GOLD_HNS'],
 ['(IS_HNS ? TRAINER_PIC_BACK_KRIS_HNS','(IS_PIKAYELLOW ? TRAINER_PIC_BACK_LEAF : IS_HNS ? TRAINER_PIC_BACK_KRIS_HNS'],
 ],
 [P]:[
 ['FacilityClassToPicIndex(IS_HNS ? FACILITY_CLASS_GOLD_HNS','FacilityClassToPicIndex(IS_PIKAYELLOW ? FACILITY_CLASS_RED : IS_HNS ? FACILITY_CLASS_GOLD_HNS'],
 ['FacilityClassToPicIndex(IS_HNS ? FACILITY_CLASS_KRIS_HNS','FacilityClassToPicIndex(IS_PIKAYELLOW ? FACILITY_CLASS_LEAF : IS_HNS ? FACILITY_CLASS_KRIS_HNS'],
 ],
 [C]:[
 ['[MALE]   = FACILITY_CLASS_GOLD_HNS,','[MALE]   = IS_PIKAYELLOW ? FACILITY_CLASS_RED : FACILITY_CLASS_GOLD_HNS,'],
 ['[FEMALE] = FACILITY_CLASS_KRIS_HNS','[FEMALE] = IS_PIKAYELLOW ? FACILITY_CLASS_LEAF : FACILITY_CLASS_KRIS_HNS'],
 ],
 [H]:[
 ['[IS_HNS ? FACILITY_CLASS_GOLD_HNS','[IS_PIKAYELLOW ? FACILITY_CLASS_RED : IS_HNS ? FACILITY_CLASS_GOLD_HNS'],
 ['[IS_HNS ? FACILITY_CLASS_KRIS_HNS','[IS_PIKAYELLOW ? FACILITY_CLASS_LEAF : IS_HNS ? FACILITY_CLASS_KRIS_HNS'],
 ],
 [R]:[
 ['    #if IS_HNS\n    if (gSaveBlock2Ptr->playerGender == FEMALE)\n    {\n        sheet.data = sRegionMapPlayerIcon_KrisGfx;',
  '    #if IS_HNS && !IS_PIKAYELLOW\n    if (gSaveBlock2Ptr->playerGender == FEMALE)\n    {\n        sheet.data = sRegionMapPlayerIcon_KrisGfx;'],
 ['    #elif IS_FRLG\n    if (gSaveBlock2Ptr->playerGender == FEMALE)\n    {\n        sheet.data = sRegionMapPlayerIcon_LeafGfx;',
  '    #elif IS_FRLG || IS_PIKAYELLOW\n    if (gSaveBlock2Ptr->playerGender == FEMALE)\n    {\n        sheet.data = sRegionMapPlayerIcon_LeafGfx;'],
 ],
};
function matches(b,p){return !!b&&b.length===p[0]&&crc32(b)===p[1];}
function rewrite(s,rs,reverse=false){
 for(const row of rs){const [a,b]=reverse?[row[1],row[0]]:row;
  if(s.split(a).length!==2)return null;
  s=s.replace(a,b);
 }
 return s;
}
export function inspectPlayerAppearance(files,engine){
 if(engine!=='pokeemerald'||!files.has('include/constants/pikayellow_campaign.h')||
 !/^\s*BUILD_NAME\s*:=\s*pikayellow\s*$/m.test(read(files,'Makefile'))||
 !Object.entries(assets).every(([path,p])=>path==='src/data/graphics/trainers.h'||matches(files.get(path),p)))return null;
 const art='src/data/graphics/trainers.h';
 const variant=matches(files.get(art),assets[art])?'postOak':matches(files.get(art),preOak[art])?'preOak':null;
 if(!variant)return null;
 let current=null;
 for(const [path,postPin] of Object.entries(pins)){
  const p=path===T&&variant==='preOak'?preOak[T]:postPin;
  const raw=files.get(path);
  const original=matches(raw,p);
  const reversed=!original&&rewrite(read(files,path),rules[path],true);
  if(!original&&(!reversed||!matches(enc.encode(reversed),p)))return null;
  const value=original?'native':'kanto';
  if(current&&current!==value)return null;
  current=value;
 }
 // Validate the complete linked frontend/back/overworld source art exists.
 for(const path of ['graphics/trainers/front_pics/red.png','graphics/trainers/front_pics/leaf.png',
  'graphics/trainers/back_pics/red.png','graphics/trainers/back_pics/leaf.png',
  'graphics/pokenav/region_map/red_icon.png','graphics/pokenav/region_map/leaf_icon.png',
  'graphics/object_events/pics/people/red/red_normal.png','graphics/object_events/pics/people/red/red_surf_run.png',
  'graphics/object_events/pics/people/leaf/green_normal.png','graphics/object_events/pics/people/leaf/green_surf_run.png'])
  if(!files.get(path)?.length)return null;
 return {current,profile:'pikayellow-r7',variant,choices:['native','kanto']};
}
export function validatePlayerAppearance(s){
 if(s.playerAppearance!==undefined&&!['native','kanto'].includes(s.playerAppearance))throw Error('Invalid player appearance selection.');
}
export function applyPlayerAppearance(original,files,engine,s){
 if(s.playerAppearance===undefined)return files;
 validatePlayerAppearance(s);
 const a=inspectPlayerAppearance(original,engine),b=inspectPlayerAppearance(files,engine);
 if(!a||!b||a.current!==b.current)throw Error('Player appearance is not supported by this exact source configuration.');
 if(a.current===s.playerAppearance)return files;
 const out=new Map(files);
 for(const [path,rs] of Object.entries(rules)){
  const changed=rewrite(read(files,path),rs,s.playerAppearance==='native');
  if(changed===null)throw Error('Player appearance anchor changed: '+path);
  out.set(path,enc.encode(changed));
 }
 if(inspectPlayerAppearance(out,engine)?.current!==s.playerAppearance)throw Error('Player appearance readback failed.');
 return out;
}
