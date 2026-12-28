import {deflateSync} from 'node:zlib';import {crc32} from '../dist/zip.js';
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
function indexedTile(index){
 const chunk=(type,body)=>{const head=Buffer.alloc(8);head.writeUInt32BE(body.length);head.write(type,4);const data=Buffer.concat([Buffer.from(type),body]),crc=Buffer.alloc(4);crc.writeUInt32BE(crc32(data));return Buffer.concat([head,body,crc]);};
 const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(8,0);ihdr.writeUInt32BE(8,4);ihdr[8]=4;ihdr[9]=3;
 const raw=Buffer.alloc(40);for(let y=0;y<8;y++)raw.fill(index<<4|index,y*5+1,(y+1)*5);
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('PLTE',Buffer.alloc(48)),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);
}
export function sourceArtworkFixture(){
 const files=sourceMetatileFixture(),enc=s=>new TextEncoder().encode(s),get=p=>new TextDecoder().decode(files.get(p)),put=(p,s)=>files.set(p,typeof s==='string'?enc(s):s);
 put('include/fieldmap.h',get('include/fieldmap.h')+'\n#define NUM_TILES_IN_PRIMARY 640\n#define NUM_TILES_IN_PRIMARY_EMERALD 512\n#define NUM_TILES_TOTAL 1024\n#define NUM_PALS_IN_PRIMARY 7\n#define NUM_PALS_IN_PRIMARY_EMERALD 6\n#define NUM_PALS_TOTAL 13\n');
 put('src/fieldmap.c',get('src/fieldmap.c')+'\nu32 GetNumTilesInPrimary(struct MapLayout const *mapLayout) { switch(mapLayout->layoutVersion) { case LAYOUT_VERSION_FRLG: case LAYOUT_VERSION_HNS: return NUM_TILES_IN_PRIMARY; default: return NUM_TILES_IN_PRIMARY_EMERALD; } }\nu32 GetNumPalsInPrimary(struct MapLayout const *mapLayout) { switch(mapLayout->layoutVersion) { case LAYOUT_VERSION_FRLG: return NUM_PALS_IN_PRIMARY; case LAYOUT_VERSION_HNS: return NUM_PALS_IN_PRIMARY; default: return NUM_PALS_IN_PRIMARY_EMERALD; } }\n');
 put('src/data/tilesets/headers.h',get('src/data/tilesets/headers.h').replace('.metatiles = gMetatiles_Primary,','.tiles = gTiles_Primary, .palettes = gPals_Primary, .metatiles = gMetatiles_Primary,').replace('.metatiles = gMetatiles_Secondary,','.tiles = gTiles_Secondary, .palettes = gPals_Secondary, .metatiles = gMetatiles_Secondary,'));
 const p='data/tilesets/primary/synthetic',q='data/tilesets/secondary/synthetic';
 const palette=(color,index)=>'JASC-PAL\r\n0100\r\n16\r\n'+Array.from({length:16},(_,i)=>i===index?color:'0 0 0').join('\r\n')+'\r\n';
 for(const [root,label,format,index] of [[p,'Primary','smol',1],[q,'Secondary','fastSmol',2]]){
  put(root+'/tiles.png',indexedTile(index));
  const pal=Array.from({length:16},(_,i)=>'INCBIN_U16("'+root+'/'+String(i).padStart(2,'0')+'.gbapal")').join(',\n');
  put('src/data/tilesets/graphics.h',(files.has('src/data/tilesets/graphics.h')?get('src/data/tilesets/graphics.h'):'')+'const u32 gTiles_'+label+'[] = INCBIN_U32("'+root+'/tiles.4bpp.'+format+'");\nconst u16 ALIGNED(4) gPals_'+label+'[][16] = {\n'+pal+',\n};\n');
 }
 put(p+'/00.pal',palette('255 0 0',1));
 put(q+'/06.pal',palette('0 0 255',2));put(q+'/07.pal',palette('0 255 0',2));put(q+'/00.pal',palette('255 0 255',2)); // trap: wrong secondary index.
 const primary=files.get(p+'/metatiles.bin'),data=new DataView(primary.buffer,primary.byteOffset,primary.byteLength);
 for(let j=0;j<8;j++){data.setUint16(13*16+j*2,640|(7<<12),true);data.setUint16(14*16+j*2,512|(6<<12),true);}
 return files;
}


// Independently generated artwork with the exact inverse selector/compiler ABI
// of the Upgrade Project's pinned Expansion c9a7ce3. Each layout gets separate
// native 4-byte FRLG / 2-byte Emerald metatile attributes. Nothing from a ROM.
export function converterArtworkFixture(){
 const files=sourceArtworkFixture(),enc=s=>new TextEncoder().encode(s),get=p=>new TextDecoder().decode(files.get(p)),put=(p,s)=>files.set(p,typeof s==='string'?enc(s):s);
 const defs='#define NUM_METATILES_IN_PRIMARY_FRLG 640\n#define NUM_TILES_IN_PRIMARY_FRLG 640\n#define NUM_PALS_IN_PRIMARY_FRLG 7\n#define NUM_METATILES_IN_PRIMARY 512\n#define NUM_TILES_IN_PRIMARY 512\n#define NUM_PALS_IN_PRIMARY 6\n#define NUM_METATILES_TOTAL 1024\n#define NUM_TILES_TOTAL 1024\n#define NUM_PALS_TOTAL 13\n#define NUM_TILES_PER_METATILE 8\n';
 put('include/fieldmap.h',defs);
 put('include/global.fieldmap.h',get('include/global.fieldmap.h')+'\nstruct MapLayout { s32 width; s32 height; bool8 isFrlg; u8 borderWidth; u8 borderHeight; u8 padding; };\n#define METATILE_ATTR_BEHAVIOR_MASK 0x00FF\n#define METATILE_ATTR_LAYER_MASK 0xF000\n');
 put('src/fieldmap.c',[['Metatiles','METATILES'],['Tiles','TILES'],['Pals','PALS']].map(([label,key])=>'u32 GetNum'+label+'InPrimary(struct MapLayout const *mapLayout)\n{\n    return mapLayout->isFrlg ? NUM_'+key+'_IN_PRIMARY_FRLG : NUM_'+key+'_IN_PRIMARY;\n}\n').join(''));
 put('tools/mapjson/mapjson.cpp',String.raw`string generate_layout_headers_text(Json layouts_data) {
    string layout_version = json_to_string(layout, "layout_version", true);
    if (layout_version == "frlg")
        text << "\t.byte TRUE\n";
    else
        text << "\t.byte FALSE\n";
}`);
 put('src/data/tilesets/graphics.h',get('src/data/tilesets/graphics.h').replace(/INCBIN_U16\("([^"]+)\.gbapal"\)/g,'INCGFX_U16("$1.pal", ".gbapal")').replace(/INCBIN_U32\("([^"]+)\.4bpp\.(smol|fastSmol)"\)/g,'INCGFX_U32("$1.png", ".4bpp.$2")'));
 const layoutPath='data/layouts/layouts.json',doc=JSON.parse(get(layoutPath));
 doc.layouts[1].primary_tileset='gTileset_EmPrimary';doc.layouts[1].secondary_tileset='gTileset_EmSecondary';
 put(layoutPath,JSON.stringify(doc));
 for(const path of ['src/data/tilesets/headers.h','src/data/tilesets/metatiles.h','src/data/tilesets/graphics.h']){
  const text=get(path);put(path,text+'\n'+text.replace(/_Primary/g,'_EmPrimary').replace(/_Secondary/g,'_EmSecondary').replace(/\/synthetic\//g,'/synthetic_emerald/'));
 }
 for(const [path,bytes] of [...files])if(path.includes('/synthetic/')){
  const dest=path.replace('/synthetic/','/synthetic_emerald/');put(dest,path.endsWith('/metatile_attributes.bin')?new Uint8Array(bytes.length/2):new Uint8Array(bytes));
 }
 return files;
}
