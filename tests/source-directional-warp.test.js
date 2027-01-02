import test from 'node:test';import assert from 'node:assert/strict';
import {sourceMetatileFixture} from '../scripts/synthetic-source-metatile-banks.mjs';
import {applySourceDirectionalWarpPair,applySourceGroundDecoration,applySourceInvisibleWarpGround,sourceMapWalkingCatalogue,sourceSouthExitCloneCandidate,sourceMapView,applySourceLayerClones,snapshotSourceMapEdit,applySourceMapEdits} from '../dist/decomp-project.js';
const t='data/tilesets/primary/synthetic/metatiles.bin',a='data/tilesets/primary/synthetic/metatile_attributes.bin',q='data/tilesets/secondary/synthetic/metatiles.bin',r='data/tilesets/secondary/synthetic/metatile_attributes.bin',bp='data/layouts/EarlyTown/map.bin',dest='data/layouts/EmeraldTown/map.bin',src='data/maps/EarlyTown/map.json',dst='data/maps/EmeraldTown/map.json',lp='data/layouts/layouts.json';
const enc=s=>new TextEncoder().encode(s),str=b=>new TextDecoder().decode(b),u16=a=>Uint8Array.from(a.flatMap(x=>[x&255,x>>8])),json=(f,p,fn)=>{const j=JSON.parse(str(f.get(p)));fn(j);f.set(p,enc(JSON.stringify(j)));};
function fixture(){
 const f=sourceMetatileFixture();
 json(f,lp,j=>{j.layouts[1].layout_version='frlg'});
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
 f.set(a,raw);const words=new Uint8Array(640*16);words.set(Uint8Array.from({length:16},(_,i)=>i+1),3*16);f.set(t,words);
 f.set(bp,u16([0x3001,0x3001,0x3002,0x3003]));f.set(dest,u16([0x3404,0x3001,0x3001,0x3001]));
 json(f,src,j=>{j.warp_events=[{x:1,y:1,elevation:3,dest_map:'MAP_EmeraldTown',dest_warp_id:'0'},{x:0,y:1,elevation:3,dest_map:'MAP_EmeraldTown',dest_warp_id:'0'}]});
 json(f,dst,j=>{j.warp_events=[{x:0,y:0,elevation:3,dest_map:'MAP_EarlyTown',dest_warp_id:'1'}]});
 return f;
}

const q2='data/tilesets/secondary/synthetic2/metatiles.bin',r2='data/tilesets/secondary/synthetic2/metatile_attributes.bin';
const pair={east:{map:'EarlyTown',index:0,matCap:641},west:{map:'EmeraldTown',index:0}};
function directionFixture(){
 const f=fixture(),append=(p,s)=>f.set(p,enc(str(f.get(p))+s));
 append('include/constants/metatile_behaviors_frlg.h','\n#define MB_FRLG_EAST_ARROW_WARP 0x62\n#define MB_FRLG_WEST_ARROW_WARP 0x63\n');
 append('src/data/tilesets/headers.h','\nconst struct Tileset gTileset_Secondary2 = { .isSecondary = TRUE, .metatiles = gMetatiles_Secondary2, .metatileAttributes = gAttrs_Secondary2, };\n');
 append('src/data/tilesets/metatiles.h','\nconst u16 gMetatiles_Secondary2[] = INCBIN_U16("'+q2+'");\nconst u16 gAttrs_Secondary2[] = INCBIN_U16("'+r2+'");\n');
 json(f,lp,j=>{j.layouts[1].secondary_tileset='gTileset_Secondary2'});
 const art=new Uint8Array(48),d=new DataView(art.buffer);d.setUint16(16+10,15,true);d.setUint16(16+14,31,true);
 const attrs=new Uint8Array(12);new DataView(attrs.buffer).setUint32(4,0x65,true);f.set(q,art);f.set(r,attrs);f.set(q2,new Uint8Array(48));f.set(r2,new Uint8Array(12));
 f.set(bp,u16([0x3001,0x3280,0x3001,0x3001]));f.set(dest,u16([0x3280,0x3001,0x3001,0x3001]));
 json(f,src,j=>{j.warp_events=[{x:1,y:0,elevation:3,dest_map:'MAP_EmeraldTown',dest_warp_id:'0'}]});
 json(f,dst,j=>{j.warp_events=[{x:0,y:0,elevation:3,dest_map:'MAP_EarlyTown',dest_warp_id:'0'}]});
 return f;
}
test('directional pair appends reviewed east and west exit behavior; mat stays beneath sprites; original route and blocks unchanged',()=>{
 const f=directionFixture(),out=applySourceDirectionalWarpPair(f,pair);
 assert.deepEqual([...out].filter(([k,v])=>v!==f.get(k)).map(([k])=>k).sort(),[q,r,q2,r2,bp,dest].sort());
 assert.deepEqual(out.get(q).slice(0,48),f.get(q));assert.deepEqual(out.get(r).slice(0,12),f.get(r));
 assert.deepEqual(out.get(q2).slice(0,48),f.get(q2));assert.deepEqual(out.get(r2).slice(0,12),f.get(r2));
 assert.deepEqual([...out.get(q).slice(48)],[0,0,0,0,0,0,0,0,0,0,15,0,0,0,15,8]);
 assert.deepEqual([...out.get(r).slice(12)],[0x62,0,0,0x20]);
 assert.deepEqual([...out.get(r2).slice(12)],[0x63,0,0,0]);
 assert.deepEqual(out.get(bp),u16([0x3001,0x3283,0x3001,0x3001]));
 assert.deepEqual(out.get(dest),u16([0x3283,0x3001,0x3001,0x3001]));
 assert.equal(sourceMapWalkingCatalogue(out,'EarlyTown').get(643).behavior,0x62);
 assert.equal(sourceMapWalkingCatalogue(out,'EmeraldTown').get(643).behavior,0x63);
});
test('directional pair refuses wrong direction, missing reciprocal route, occupied threshold, blocked approach and unsupported mat safely',()=>{
 let f=directionFixture();const old=[...f].map(([k,v])=>[k,v.slice()]);assert.throws(()=>applySourceDirectionalWarpPair(f,{east:pair.west,west:pair.east}),/blocked wall/);assert.deepEqual([...f],old);
 f=directionFixture();json(f,dst,j=>{j.warp_events[0].dest_warp_id='1'});assert.throws(()=>applySourceDirectionalWarpPair(f,pair),/reciprocal/);
 f=directionFixture();json(f,src,j=>{j.bg_events=[{x:1,y:0}]});assert.throws(()=>applySourceDirectionalWarpPair(f,pair),/occupies/);
 f=directionFixture();json(f,src,j=>{j.object_events=[{x:0,y:0}]});assert.throws(()=>applySourceDirectionalWarpPair(f,pair),/occupies/);
 f=directionFixture();f.set(bp,u16([0x3401,0x3280,0x3001,0x3001]));assert.throws(()=>applySourceDirectionalWarpPair(f,pair),/open same-elevation/);
 f=directionFixture();assert.throws(()=>applySourceDirectionalWarpPair(f,{...pair,east:{...pair.east,matCap:642}}),/native south mat/);
});

test('full side mat uses native vertical border and matching fill; corner-only compatibility retained',()=>{
 const f=directionFixture(),a=f.get(q),b=f.get(r),art=new Uint8Array(a.length+16),attrs=new Uint8Array(b.length+4);art.set(a);attrs.set(b);
 const av=new DataView(art.buffer);av.setUint16(16*3+12,79,true);av.setUint16(16*3+14,0x44f,true);new DataView(attrs.buffer).setUint32(12,0x65,true);f.set(q,art);f.set(r,attrs);
 const out=applySourceDirectionalWarpPair(f,{...pair,east:{...pair.east,matCenter:643}});
 assert.deepEqual([...out.get(q).slice(-8)],[31,0,79,0,31,0,79,0]);assert.deepEqual(out.get(q).slice(0,art.length),art);
 assert.throws(()=>applySourceDirectionalWarpPair(f,{...pair,east:{...pair.east,matCenter:642}}),/native south mat center/);
});
test('native ground base swap clones art without changing selected blocked decoration behavior or shared originals',()=>{
 const f=directionFixture(),primary='data/tilesets/primary/synthetic/metatiles.bin',a=f.get(primary),v=new DataView(a.buffer);
 for(let i=0;i<4;i++)v.setUint16(3*16+8+2*i,0x100+i,true);
 // Ground in the secondary bank has no overlay. Selected primary art stays unchanged.
 f.set(bp,u16([0x3403,0x3280,0x3001,0x3001]));const original=a.slice(),old=f.get(q).slice();
 const out=applySourceGroundDecoration(f,{map:'EarlyTown',x:0,y:0,ground:640});
 assert.deepEqual(out.get(primary),original);assert.deepEqual(out.get(q).slice(0,old.length),old);
 assert.deepEqual([...out.get(q).slice(-8)],[0,1,1,1,2,1,3,1]);
 assert.equal(new DataView(out.get(bp).buffer).getUint16(0,true)&0xfc00,0x3400);
 assert.throws(()=>applySourceGroundDecoration(f,{map:'EarlyTown',x:0,y:1,ground:640}),/blocked native decoration/);
});
test('two-cell mat appends an upper exit with same native destination, caps its visible ends, and preserves canonical return',()=>{
 const f=directionFixture(),a=f.get(q),b=f.get(r),art=new Uint8Array(a.length+16),attrs=new Uint8Array(b.length+4);art.set(a);attrs.set(b);
 const av=new DataView(art.buffer);av.setUint16(16*3+8,63,true);av.setUint16(16*3+10,0x43f,true);av.setUint16(16*3+12,79,true);av.setUint16(16*3+14,0x44f,true);new DataView(attrs.buffer).setUint32(12,0x65,true);f.set(q,art);f.set(r,attrs);
 f.set(bp,u16([0x3001,0x3280,0x3001,0x3280]));json(f,src,j=>{j.warp_events[0].y=1;});
 const request={...pair,east:{...pair.east,matCenter:643,matSpan:2}};
 const out=applySourceDirectionalWarpPair(f,request),after=JSON.parse(str(out.get(src))),before=JSON.parse(str(f.get(src)));
 assert.deepEqual(after.warp_events,[...before.warp_events,{...before.warp_events[0],y:0}]);
 assert.deepEqual(out.get(q).slice(0,art.length),art);assert.deepEqual([...out.get(q).slice(-24,-16)],[31,0,79,0,15,8,63,8]);assert.deepEqual([...out.get(q).slice(-8)],[15,0,63,0,31,0,79,0]);
 assert.deepEqual(out.get(bp),u16([0x3001,0x3285,0x3001,0x3284]));assert.equal(sourceMapWalkingCatalogue(out,'EarlyTown').get(644).behavior,0x62);assert.equal(sourceMapWalkingCatalogue(out,'EarlyTown').get(645).behavior,0x62);assert.deepEqual(out.get(dst),f.get(dst));
 json(f,src,j=>{j.object_events=[{x:1,y:0}]});assert.throws(()=>applySourceDirectionalWarpPair(f,request),/occupies the upper mat/);
});

test('invisible arrow restyles only selected native ground, preserves exact reciprocal event and all previous art',()=>{
 const f=directionFixture(),primary=f.get(t);new DataView(primary.buffer).setUint16(16,0x101,true);const beforePrimary=primary.slice();
 const linked=applySourceDirectionalWarpPair(f,pair),before=linked.get(q2).slice(),events=linked.get(dst).slice();
 const out=applySourceInvisibleWarpGround(linked,{map:'EmeraldTown',index:0,ground:1});
 assert.deepEqual(out.get(t),beforePrimary);assert.deepEqual(out.get(dst),events);assert.deepEqual(out.get(src),linked.get(src));
 assert.deepEqual(out.get(q2).slice(0,before.length),before);assert.equal(new DataView(out.get(q2).buffer).getUint16(before.length,true),0x101);
 assert.equal(sourceMapWalkingCatalogue(out,'EmeraldTown').get(644).behavior,0x63);assert.equal(new DataView(out.get(dest).buffer).getUint16(0,true),0x3284);
 assert.throws(()=>applySourceInvisibleWarpGround(linked,{map:'EarlyTown',index:0,ground:1}),/same drawing layer|undecorated/);
 assert.throws(()=>applySourceInvisibleWarpGround(linked,{map:'EmeraldTown',index:0,ground:643}),/ordinary ground/);
});

test('Map Maker visual link planner uses the reviewed native directional pair without changing warp identities',async()=>{const {planSourcePortal}=await import('../dist/source-portal-workshop.js');const f=directionFixture();const {fixture:capability}=await import('../scripts/source-map-additions-fixture.mjs');const cap=capability();for(const p of ['data/event_scripts.s','include/constants/species.h','graphics/pokemon/testmon/overworld.4bpp','include/constants/event_objects.h','include/config/overworld.h','include/constants/sound.h','asm/macros/event.inc','data/specials.inc','src/field_specials.c','include/constants/flags.h','include/constants/global.h','include/constants/event_object_movement.h'])f.set(p,cap.get(p));const from={map:'EarlyTown',x:1,y:0,direction:'east',matCap:641},to={map:'EmeraldTown',x:0,y:0,direction:'west'};const out=planSourcePortal(f,{engine:'pokeemerald'},{mode:'side',twoWay:true,from,to});const expected=applySourceDirectionalWarpPair(f,pair);for(const p of [q,r,q2,r2,bp,dest,src,dst])assert.deepEqual(out.files.get(p),expected.get(p));assert.throws(()=>planSourcePortal(f,{engine:'pokeemerald'},{mode:'side',twoWay:false,from,to}),/opposing reciprocal/);});
