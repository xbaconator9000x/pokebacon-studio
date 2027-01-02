import {sourceArtworkFixture} from './synthetic-source-metatile-banks.mjs';
const b=s=>new TextEncoder().encode(s),t=bs=>new TextDecoder().decode(bs);
const A='EarlyTown',B='EmeraldTown',mp=n=>'data/maps/'+n+'/map.json',sp=n=>'data/maps/'+n+'/scripts.inc',gp=n=>'data/layouts/'+n+'/map.bin';
const read=(f,p)=>JSON.parse(t(f.get(p))),json=(f,p,o)=>f.set(p,b(JSON.stringify(o)));
export function fixture(){
 const f=sourceArtworkFixture(),append=(p,s)=>f.set(p,b(t(f.get(p))+s));
 append('include/global.fieldmap.h','\n#define METATILE_ATTR_BEHAVIOR_MASK_FRLG 0x1ff\n#define METATILE_ATTR_LAYER_MASK_FRLG 0x60000000\n#define METATILE_ATTR_BEHAVIOR_MASK 0xff\n#define METATILE_ATTR_LAYER_MASK 0xf000\n');
 append('src/fieldmap.c','\nstatic const u32 attrs[] = { [METATILE_ATTRIBUTE_ENCOUNTER_TYPE] = 0x07000000 };\nu32 GetAttributeByMetatileIdAndMapLayout(u16 metatile,u8 attributeType,u8 layoutVersion){if (layoutVersion == LAYOUT_VERSION_FRLG) return GetAttributeByMetatileIdAndMapLayoutFrlg(metatile,attributeType);return 0;}\n');
 f.set('include/constants/metatile_behaviors_frlg.h',b('#define MB_FRLG_NORMAL 0\n#define MB_FRLG_WARP_DOOR 1\n'));
 const attr=f.get('data/tilesets/primary/synthetic/metatile_attributes.bin');new DataView(attr.buffer,attr.byteOffset,attr.byteLength).setUint32(2*4,1,true);
 const lp='data/layouts/layouts.json',l=read(f,lp);for(const d of l.layouts)Object.assign(d,{width:8,height:8,layout_version:'frlg',game_version:'frlg'});json(f,lp,l);
 for(const n of [A,B]){
  const grid=new Uint8Array(8*8*2),v=new DataView(grid.buffer);for(let i=0;i<64;i++)v.setUint16(i*2,0x3001,true);v.setUint16(2,0x3002,true);
  f.set(gp(n),grid);
  const j=read(f,mp(n));j.warp_events=[{x:0,y:0,elevation:3,dest_map:n===A?'MAP_'+B:'MAP_'+A,dest_warp_id:'0'}];
  if(n===B)j.object_events=[{type:'object',graphics_id:'OBJ_EVENT_GFX_TEST',x:4,y:4,elevation:3,movement_type:'MOVEMENT_TYPE_FACE_DOWN',movement_range_x:0,movement_range_y:0,trainer_type:'TRAINER_TYPE_NONE',trainer_sight_or_berry_tree_id:'0',script:'OldEvent',flag:'0'}];
  j.custom={kept:true};json(f,mp(n),j);f.set(sp(n),b(n+'_MapScripts::\n\t.byte 0\n'));
 }
 const fixtures={
  'data/event_scripts.s':[A,B].map(n=>'\t.include "'+sp(n)+'"\n').join(''),
  'include/constants/species.h':'#define SPECIES_TESTMON 1\n#define SPECIES_MISSING 2\n',
  'graphics/pokemon/testmon/overworld.4bpp':'synthetic artwork envelope',
  'include/constants/event_objects.h':'#define OBJ_EVENT_GFX_SPECIES(name) (SPECIES_##name + OBJ_EVENT_MON)\n',
  'include/config/overworld.h':'#define OW_POKEMON_OBJECT_EVENTS TRUE\n',
  'include/constants/sound.h':'#define CRY_MODE_NORMAL 0\n',
  'asm/macros/event.inc':String.raw`    .macro playmoncry species:req, mode:req
    .byte SCR_OP_PLAYMONCRY
    .2byte \species
    .2byte \mode
    .endm
    .macro waitmoncry
    .byte SCR_OP_WAITMONCRY
    .endm
`,
  'data/specials.inc':'\tdef_special SetSeenMon\n',
  'src/field_specials.c':'void SetSeenMon(void) { GetSetPokedexFlag(SpeciesToNationalPokedexNum(gSpecialVar_0x8004), 2); }\n',
  'include/constants/flags.h':'#define FLAG_SYS_POKEDEX_GET 2\n',
  'include/constants/global.h':'#define OBJECT_EVENT_TEMPLATES_COUNT 16\n',
  'include/constants/event_object_movement.h':['WANDER_AROUND','WANDER_UP_AND_DOWN','WANDER_LEFT_AND_RIGHT'].map((n,i)=>'#define MOVEMENT_TYPE_'+n+' '+(i+2)+'\n').join('')
 };for(const [p,value]of Object.entries(fixtures))f.set(p,b(value));return f;
}
