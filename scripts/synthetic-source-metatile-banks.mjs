// Synthetic two-layout source envelope, no game artwork or source copied.
export function sourceMetatileFixture(){
 const enc=s=>new TextEncoder().encode(s),files=new Map(),put=(p,s)=>files.set(p,typeof s==='string'?enc(s):s),json=(p,v)=>put(p,JSON.stringify(v));
 put('Makefile','TITLE := Synthetic\n# pokeemerald-expansion\n');put('src/main.c','');put('include/global.h','');put('include/config/battle.h','');
 put('include/global.fieldmap.h','#define MAPGRID_METATILE_ID_MASK 0x3FF\n#define MAPGRID_COLLISION_MASK 0xC00\n#define MAPGRID_ELEVATION_MASK 0xF000\n');
 put('include/fieldmap.h','// #define NUM_METATILES_IN_PRIMARY 512\n/* #define NUM_METATILES_IN_PRIMARY 123 */\n#define NUM_METATILES_IN_PRIMARY 640\n#define NUM_METATILES_IN_PRIMARY_EMERALD 512\n#define NUM_METATILES_TOTAL 1024\n#define NUM_TILES_PER_METATILE 8\n');
 put('src/fieldmap.c','u32 GetNumMetatilesInPrimary(struct MapLayout const *mapLayout) { switch (mapLayout->layoutVersion) { case LAYOUT_VERSION_FRLG: return NUM_METATILES_IN_PRIMARY; case LAYOUT_VERSION_HNS: return NUM_METATILES_IN_PRIMARY; default: return NUM_METATILES_IN_PRIMARY_EMERALD; } }\n');
 const names=['EarlyTown','EmeraldTown'],layouts=[];
 json('data/maps/map_groups.json',{group_order:['gGroup'],gGroup:names});
 for(const [i,name] of names.entries()){
  const root='data/layouts/'+name,layout='LAYOUT_'+name;
  layouts.push({id:layout,name:name+'_Layout',width:2,height:2,layout_version:i?'emerald':'frlg',game_version:i?'emerald':'frlg',primary_tileset:'gTileset_Primary',secondary_tileset:'gTileset_Secondary',border_width:2,border_height:2,border_filepath:root+'/border.bin',blockdata_filepath:root+'/map.bin'});
  json('data/maps/'+name+'/map.json',{id:'MAP_'+name,name,layout,map_type:'MAP_TYPE_TOWN',connections:null,object_events:[],warp_events:[],coord_events:[],bg_events:[]});
  put(root+'/map.bin',Uint8Array.from([1,0x30,2,0x30,3,0x30,1,0x30]));put(root+'/border.bin',new Uint8Array(8));
 }
 json('data/layouts/layouts.json',{layouts_table_label:'gMapLayouts',layouts});
 put('src/data/tilesets/headers.h','const struct Tileset gTileset_Primary = { .isSecondary = FALSE, .metatiles = gMetatiles_Primary, .metatileAttributes = gAttrs_Primary, };\nconst struct Tileset gTileset_Secondary = { .isSecondary = TRUE, .metatiles = gMetatiles_Secondary, .metatileAttributes = gAttrs_Secondary, };\n');
 let decl='';
 for(const [kind,name,count] of [['primary','Primary',32],['secondary','Secondary',3]]){
  const path='data/tilesets/'+kind+'/synthetic';
  put(path+'/metatiles.bin',new Uint8Array(count*16));put(path+'/metatile_attributes.bin',new Uint8Array(count*4));
  decl+='const u16 gMetatiles_'+name+'[] = INCBIN_U16("'+path+'/metatiles.bin");\nconst u16 gAttrs_'+name+'[] = INCBIN_U16("'+path+'/metatile_attributes.bin");\n';
 }
 put('src/data/tilesets/metatiles.h',decl);
 return files;
}
