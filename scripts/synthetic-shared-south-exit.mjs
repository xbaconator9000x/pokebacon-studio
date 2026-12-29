import {sourceArtworkFixture} from './synthetic-source-metatile-banks.mjs';
const t='data/tilesets/primary/synthetic/metatiles.bin',a='data/tilesets/primary/synthetic/metatile_attributes.bin',q='data/tilesets/secondary/synthetic/metatiles.bin',r='data/tilesets/secondary/synthetic/metatile_attributes.bin',bp='data/layouts/EarlyTown/map.bin',dest='data/layouts/EmeraldTown/map.bin',src='data/maps/EarlyTown/map.json',dst='data/maps/EmeraldTown/map.json',lp='data/layouts/layouts.json';
const enc=s=>new TextEncoder().encode(s),str=b=>new TextDecoder().decode(b),u16=a=>Uint8Array.from(a.flatMap(x=>[x&255,x>>8])),json=(f,p,fn)=>{const j=JSON.parse(str(f.get(p)));fn(j);f.set(p,enc(JSON.stringify(j)));};
export function sharedSouthFixture(){
 const f=sourceArtworkFixture();
 json(f,lp,j=>{j.layouts[0].width=3;j.layouts[1].layout_version='frlg';j.layouts[1].game_version='frlg';j.layouts.push({...j.layouts[1],id:'LAYOUT_EmeraldTownCopy',name:'EmeraldTownCopy_Layout',blockdata_filepath:'data/layouts/EmeraldTownCopy/map.bin',border_filepath:'data/layouts/EmeraldTownCopy/border.bin'});});
 f.set('include/global.fieldmap.h',enc(str(f.get('include/global.fieldmap.h'))+'\n#define METATILE_ATTR_LAYER_MASK_FRLG 0x60000000\n#define METATILE_ATTR_BEHAVIOR_MASK_FRLG 0x1ff\n#define METATILE_ATTR_BEHAVIOR_SHIFT_FRLG 0\n#define METATILE_ATTR_LAYER_SHIFT_FRLG 29\n'));
 f.set('include/constants/metatile_behaviors_frlg.h',enc('#define MB_FRLG_NORMAL 0\n#define MB_FRLG_SOUTH_ARROW_WARP 0x65\n#define MB_FRLG_WARP_DOOR 0x69\n'));
 // Synthetic implementation contract matching only attribute reader, no maps/art.
 f.set('src/fieldmap.c',enc(str(f.get('src/fieldmap.c'))+`
static const u32 sMetatileAttrMasks[METATILE_ATTRIBUTE_COUNT] = {[METATILE_ATTRIBUTE_BEHAVIOR] = METATILE_ATTR_BEHAVIOR_MASK_FRLG,[METATILE_ATTRIBUTE_ENCOUNTER_TYPE] = 0x07000000,[METATILE_ATTRIBUTE_LAYER_TYPE] = METATILE_ATTR_LAYER_MASK_FRLG};
static const u8 sMetatileAttrShifts[METATILE_ATTRIBUTE_COUNT] = {[METATILE_ATTRIBUTE_BEHAVIOR] = METATILE_ATTR_BEHAVIOR_SHIFT_FRLG,[METATILE_ATTRIBUTE_LAYER_TYPE] = METATILE_ATTR_LAYER_SHIFT_FRLG};
u32 ExtractMetatileAttribute(u32 attributes,u8 attributeType,u8 layoutVersion){if(layoutVersion==LAYOUT_VERSION_FRLG)return (attributes & sMetatileAttrMasks[attributeType]) >> sMetatileAttrShifts[attributeType];return 0;}
static u32 GetAttributeByMetatileIdAndMapLayoutFrlg(u16 metatile,u8 attributeType){u32 attribute;if(metatile<GetNumMetatilesInPrimary(gMapHeader.mapLayout)){const u16 *attributes=(const u16*)gMapHeader.mapLayout->primaryTileset->metatileAttributes;attribute=(u32)attributes[metatile*2]|((u32)attributes[metatile*2+1]<<16);}
else if(metatile<NUM_METATILES_TOTAL){const u16 *attributes=(const u16*)gMapHeader.mapLayout->secondaryTileset->metatileAttributes;metatile-=GetNumMetatilesInPrimary(gMapHeader.mapLayout);if(gMapHeader.mapLayout->secondaryTileset == &gTileset_Lab_Frlg){attribute=attributes[metatile];attribute=(attribute&METATILE_ATTR_BEHAVIOR_MASK)|((attribute&METATILE_ATTR_LAYER_MASK)<<(METATILE_ATTR_LAYER_SHIFT_FRLG-METATILE_ATTR_LAYER_SHIFT));}else{attribute=(u32)attributes[metatile*2]|((u32)attributes[metatile*2+1]<<16);}}else{return MB_INVALID;}return ExtractMetatileAttribute(attribute,attributeType,LAYOUT_VERSION_FRLG);}
u32 GetAttributeByMetatileIdAndMapLayout(u16 metatile,u8 attributeType,u8 layoutVersion){if(layoutVersion == LAYOUT_VERSION_FRLG)return GetAttributeByMetatileIdAndMapLayoutFrlg(metatile,attributeType);return 0;}
`));
 const raw=new Uint8Array(640*4),v=new DataView(raw.buffer);v.setUint32(2*4,0x20000065,true);v.setUint32(3*4,0x20000000,true);v.setUint32(4*4,0x20000069,true);
 f.set(a,raw);const words=new Uint8Array(640*16);words[3*16+1]=4;f.set(t,words);
 f.set(bp,u16([0x3001,0x3001,0x3001,0x3003,0x3002,0x3003]));f.set(dest,u16([0x3404,0x3001,0x3001,0x3001]));
 json(f,src,j=>{j.warp_events=[{x:0,y:1,elevation:3,dest_map:'MAP_EmeraldTown',dest_warp_id:'0'},{x:1,y:1,elevation:3,dest_map:'MAP_EmeraldTown',dest_warp_id:'0'},{x:2,y:1,elevation:3,dest_map:'MAP_EmeraldTown',dest_warp_id:'0'}]});
 json(f,dst,j=>{j.warp_events=[{x:0,y:0,elevation:3,dest_map:'MAP_EarlyTown',dest_warp_id:'1'}]});
 const srcCopy=JSON.parse(str(f.get(src))),dstCopy=JSON.parse(str(f.get(dst)));
 srcCopy.id='MAP_EarlyTownCopy';srcCopy.name='EarlyTownCopy';srcCopy.warp_events.forEach(w=>w.dest_map='MAP_EmeraldTownCopy');
 dstCopy.id='MAP_EmeraldTownCopy';dstCopy.name='EmeraldTownCopy';dstCopy.layout='LAYOUT_EmeraldTownCopy';dstCopy.warp_events[0].dest_map='MAP_EarlyTownCopy';
 f.set('data/maps/EarlyTownCopy/map.json',enc(JSON.stringify(srcCopy)));f.set('data/maps/EmeraldTownCopy/map.json',enc(JSON.stringify(dstCopy)));
 f.set('data/layouts/EmeraldTownCopy/map.bin',f.get(dest).slice());f.set('data/layouts/EmeraldTownCopy/border.bin',new Uint8Array(8));
 json(f,'data/maps/map_groups.json',j=>j.gGroup.push('EarlyTownCopy','EmeraldTownCopy'));
 for(const n of ['EarlyTown','EarlyTownCopy','EmeraldTown','EmeraldTownCopy'])f.set('data/maps/'+n+'/scripts.inc',enc(n+'_MapScripts::\n\t.byte 0\n'));
 return f;
}
