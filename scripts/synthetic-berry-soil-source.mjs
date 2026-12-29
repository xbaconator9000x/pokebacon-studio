// Synthetic ordinary source tiles only; no user map, game art or native campaign code.
import {sourceArtworkFixture} from './synthetic-source-metatile-banks.mjs';
export function berrySoilFixture({supported=true,occupied=false,occupiedAt=0,wrongElevation=false}={}){
 const f=sourceArtworkFixture(),enc=s=>new TextEncoder().encode(s),str=x=>new TextDecoder().decode(x),edit=(p,fn)=>f.set(p,enc(fn(str(f.get(p)))));
 edit('src/data/tilesets/headers.h',s=>s.replaceAll('gTileset_Secondary','gTileset_Lab_Frlg'));
 edit('data/layouts/layouts.json',s=>s.replaceAll('gTileset_Secondary','gTileset_Lab_Frlg').replace('"layout_version":"emerald"','"layout_version":"hns"'));
 edit('include/global.fieldmap.h',s=>s+'\n#define METATILE_ATTR_BEHAVIOR_MASK_FRLG 0x1ff\n#define METATILE_ATTR_LAYER_MASK_FRLG 0x60000000\n#define METATILE_ATTR_BEHAVIOR_MASK 0xff\n#define METATILE_ATTR_LAYER_MASK 0xf000\n');
 edit('src/fieldmap.c',s=>s+'\nif (gMapHeader.mapLayout->secondaryTileset == &gTileset_Lab_Frlg) { attribute = attributes[metatile]; attribute = (attribute & METATILE_ATTR_BEHAVIOR_MASK) | ((attribute & METATILE_ATTR_LAYER_MASK) << (METATILE_ATTR_LAYER_SHIFT_FRLG - METATILE_ATTR_LAYER_SHIFT)); }\nstatic const u32 attrs[] = { [METATILE_ATTRIBUTE_ENCOUNTER_TYPE] = 0x07000000 };\nu32 GetAttributeByMetatileIdAndMapLayout(u16 metatile,u8 attributeType,u8 layoutVersion){if (layoutVersion == LAYOUT_VERSION_FRLG) return GetAttributeByMetatileIdAndMapLayoutFrlg(metatile,attributeType);return 0;}\n');
 const p='data/tilesets/secondary/synthetic/';f.set(p+'metatile_attributes.bin',Uint8Array.of(0,0x20,9,0,0x23,0));const tiles=new Uint8Array(48),v=new DataView(tiles.buffer);for(let i=0;i<4;i++)v.setUint16(i*2,640|(7<<12),true);f.set(p+'metatiles.bin',tiles);
 f.set('data/layouts/EarlyTown/map.bin',Uint8Array.of(128,wrongElevation?0x22:0x32,129,0x32,130,0x32,1,0x30));
 f.set('include/constants/metatile_behaviors_frlg.h',enc('#define MB_FRLG_NORMAL 0\n#define MB_FRLG_TALL_GRASS 2\n'));
 f.set('include/constants/metatile_behaviors.h',enc('#define MB_NORMAL 0\n'+(supported?'#define MB_BERRY_TREE_SOIL 0xA0\n':'')));
 if(supported)f.set('src/metatile_behavior.c',enc('bool8 MetatileBehavior_IsBerryTreeSoil(u8 b) {return b==MB_BERRY_TREE_SOIL;}\n'));
 if(occupied){if(occupiedAt===1){const b=f.get('data/layouts/EarlyTown/map.bin');b[2]=128;b[3]=0x32;}const p='data/maps/EarlyTown/map.json',m=JSON.parse(str(f.get(p)));m.coord_events=[{x:occupiedAt,y:0,elevation:3,type:'trigger',var:'VAR_TEMP_1',var_value:'1',script:'SyntheticEvent'}];f.set(p,enc(JSON.stringify(m)));}
 return f;
}
