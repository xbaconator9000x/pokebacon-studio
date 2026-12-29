// Reviewed native PikaYellow berry garden. No donor pixels embedded; reads the
// attached project, reserves existing orphan tree slots, preserves save size.
import{crc32}from'./zip.js';
import{sourceBytes,sourceText}from'./source-archive.js';
import{readIndexedPNG}from'./ui-game-assets.js';
import{sourceMapNames,blockCollision,blockElevation}from'./decomp-project.js';
const src='data/tilesets/primary/general/',dst='data/tilesets/secondary/pallet_town_frlg/',mapName='PalletTown_Frlg',ids=[57,107,109,112],old=['UNUSED','LUM_2','SITRUS_2','POMEG_3'],berries=['ORAN','CHERI','PECHA','CHESTO'],donors=[2,3,251,252,267,268,283,284,299,300],soil=[0x14b,0x14c,0x14d,0x113,0x114,0x115],flag='FLAG_PY_STUDIO_BERRY_PATCH_INITIALIZED';
const fixed={'include/constants/berry.h':0xbfea94ad,'include/constants/pikayellow_campaign.h':0x52be10bb,'src/event_data.c':0x42c7dc42,'src/event_object_movement.c':0x1236e93e,'data/scripts/new_game.inc':0xe2890436,[src+'tiles.png']:0x50c0f9f4,[dst+'tiles.png']:0x12cdae35,[src+'metatiles.bin']:0xe06005d0,[src+'palettes/02.pal']:0xe0d2b66c,[src+'palettes/03.pal']:0x79619a0a,[dst+'palettes/07.pal']:0x28faeecf};
const fail=m=>{throw Error('Berry patch: '+m);},check=(f,p,c)=>{const b=f.get(p);if(!b||crc32(b)!==c)fail('Native profile differs: '+p);return b;};
const b64=b=>btoa(String.fromCharCode(...b)),un64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
export async function prepareSourceBerryPatchArt(f){
 const a=await readIndexedPNG(check(f,dst+'tiles.png',fixed[dst+'tiles.png'])),b=await readIndexedPNG(check(f,src+'tiles.png',fixed[src+'tiles.png']));
 if(a.width!==128||a.height!==40||b.width!==128||b.height!==256)fail('Unreviewed tile image dimensions.');
 const d=Uint8Array.from(donors.flatMap(i=>Array.from({length:64},(_,j)=>b.pixels[((i>>4)*8+(j>>3))*128+(i%16)*8+j%8])));
 if(crc32(a.pixels)!==0xbc917c4a||crc32(d)!==0xac75f703)fail('Decoded native tile indices differ.');
 return{target:b64(a.pixels),donor:b64(d)};
}
function cat(...parts){const b=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let i=0;for(const p of parts){b.set(p,i);i+=p.length;}return b;}
const u32=n=>Uint8Array.of(n>>>24,n>>>16,n>>>8,n);
function png(w,h,p){const raw=new Uint8Array(h*(w/2+1));for(let y=0;y<h;y++)for(let x=0;x<w;x+=2)raw[y*(w/2+1)+1+x/2]=p[y*w+x]*16+p[y*w+x+1];let a=1,b=0;for(const x of raw){a=(a+x)%65521;b=(b+a)%65521;}const n=raw.length,zip=cat(Uint8Array.of(0x78,1,1,n&255,n>>8,(~n)&255,((~n)>>>8)&255),raw,u32((b<<16)|a));const chunk=(name,body)=>{const d=cat(sourceBytes(name),body);return cat(u32(body.length),d,u32(crc32(d)));};return cat(Uint8Array.of(137,80,78,71,13,10,26,10),chunk('IHDR',cat(u32(w),u32(h),Uint8Array.of(4,3,0,0,0))),chunk('PLTE',Uint8Array.from([255,238,222,205,189,172,156,139,115,98,82,65,49,32,16,0].flatMap(i=>[i,i,i]))),chunk('IDAT',zip),chunk('IEND',new Uint8Array()));}
export function validateSourceBerryPatch(q){if(!q||q.map!==mapName||!Number.isInteger(q.x)||!Number.isInteger(q.y)||q.x<1||q.x>507||q.y<1||q.y>510||!Array.isArray(q.types)||q.types.length!==4||new Set(q.types).size!==4||q.types.some(x=>!berries.includes(x))||typeof q.art?.target!=='string'||q.art.target.length!==6828||typeof q.art.donor!=='string'||q.art.donor.length!==856)fail('Choose four different basic berries and a first-plant cell.');}
const replace=(s,a,b)=>{if(s.split(a).length!==2)fail('Native source anchor changed: '+a);return s.replace(a,b);};
export function applySourceBerryPatch(f,q){
 validateSourceBerryPatch(q);for(const[p,c]of Object.entries(fixed))check(f,p,c);
 const target=un64(q.art.target),donor=un64(q.art.donor);if(crc32(target)!==0xbc917c4a||crc32(donor)!==0xac75f703)fail('Queued native art differs.');
 const names=sourceMapNames(f),reservedNames=new RegExp('\\bBERRY_TREE_(?:'+old.join('|')+')\\b'),path=n=>'data/maps/'+n+'/map.json',text=p=>sourceText(f.get(p));
 if(names.length<1400||[...f.keys()].filter(p=>p.startsWith('data/')&&p.endsWith('.inc')).length<2009||[...f.keys()].filter(p=>/^(src|include)\/.*\.[ch]$/.test(p)).length<1030)fail('Attach the complete reviewed source to audit all berry IDs.');
 const owners=[];for(const n of names){const m=JSON.parse(text(path(n)));if(m.layout==='LAYOUT_PALLET_TOWN')owners.push(n);for(const e of m.object_events||[]){const v=String(e.trainer_sight_or_berry_tree_id);if(old.some(a=>v==='BERRY_TREE_'+a)||(e.movement_type==='MOVEMENT_TYPE_BERRY_TREE_GROWTH'&&ids.includes(Number(v))))fail('A proposed tree ID is already in use: '+n);}}
 for(const[p,b]of f){if(!/^(data|src|include)\/.*\.(inc|[ch]|s)$/.test(p))continue;const s=sourceText(b);if(s.includes(flag)||/\b0[xX]0?BFF\b/i.test(s)&&p.startsWith('data/'))fail('Reserved initialization flag already occurs: '+p);if(p!=='include/constants/berry.h'&&p!=='data/scripts/new_game.inc'&&reservedNames.test(s))fail('Tree ID referenced: '+p);}
 // Avoid sourceMapView's full structural JSON span index for ~1,500
 // neighboring maps. All maps have already been audited above; bind this tool
 // to the reviewed native FRLG Pallet layout and its sole block owner.
 const p=path(q.map),j=JSON.parse(text(p)),layouts=JSON.parse(text('data/layouts/layouts.json')).layouts;
 const candidates=layouts.filter(l=>l?.id===j.layout),l=candidates[0],blockdata='data/layouts/PalletTown_Frlg/map.bin',grid=f.get(blockdata);
 if(j.layout!=='LAYOUT_PALLET_TOWN'||candidates.length!==1||l.primary_tileset!=='gTileset_General_Frlg'||l.secondary_tileset!=='gTileset_PalletTown'||l.layout_version!=='frlg'||l.blockdata_filepath!==blockdata||layouts.filter(x=>x?.blockdata_filepath===blockdata||x?.border_filepath===blockdata).length!==1||owners.length!==1||owners[0]!==q.map||!Number.isInteger(l.width)||!Number.isInteger(l.height)||l.width<6||l.height<2||l.width>512||l.height>512||grid?.length!==l.width*l.height*2||j.shared_events_map||j.shared_scripts_map||j.object_events_no_include||j.object_events.length+4>64)fail('Unknown, shared or full native map layout.');
 const gv=new DataView(grid.buffer,grid.byteOffset,grid.byteLength),v={width:l.width,height:l.height,blockdata,blocks:Array.from({length:grid.length/2},(_,i)=>gv.getUint16(i*2,true))};
 for(const k of ['object_events','warp_events','coord_events','bg_events'])if(!Array.isArray(j[k])||j[k].some(e=>!Number.isInteger(e.x)||!Number.isInteger(e.y)||e.x<0||e.y<0||e.x>=v.width||e.y>=v.height))fail('Unknown event coordinates.');
 for(let y=q.y;y<=q.y+1;y++)for(let x=q.x-1;x<=q.x+4;x++){const b=v.blocks[y*v.width+x];if(x<0||x>=v.width||y>=v.height||blockCollision(b)!==0||blockElevation(b)!==3||['object_events','warp_events','coord_events','bg_events'].some(k=>j[k].some(e=>e.x===x&&e.y===y)))fail('Soil would replace a blocked or occupied cell '+x+','+y);}
 const out=new Map(f),put=(p,s)=>out.set(p,sourceBytes(s)),raw=f.get(dst+'metatiles.bin'),attr=f.get(dst+'metatile_attributes.bin'),dm=f.get(src+'metatiles.bin');
 if(raw.length%16||attr.length!==raw.length/4||raw.length/16+6>384)fail('Invalid native bank capacity.');
 const view=new DataView(raw.buffer,raw.byteOffset,raw.byteLength);for(let i=0;i<raw.length;i+=2)if((view.getUint16(i,true)>>>12)===7)fail('Palette slots already used.');
 // Slot 7 is the sole unused *loaded* outdoor BG palette (slots 13+ are reserved).
 const colours=['0 0 0','164 230 197','115 205 164','65 180 139','189 148 139','156 115 115','131 90 90','98 65 82'];
 const idxMap2={12:1,13:2,14:3},idxMap3={11:4,12:5,13:6,14:7,15:2};
 let pixels=new Uint8Array(128*48);pixels.set(target);for(let i=0;i<10;i++)for(let y=0;y<8;y++)for(let x=0;x<8;x++){const idx=donor[i*64+y*8+x],n=(i<2?idxMap2:idxMap3)[idx];if(n===undefined)fail('Unexpected donor pixel index.');pixels[(40+y)*128+i*8+x]=n;}
 out.set(dst+'tiles.png',png(128,48,pixels));
 put(dst+'palettes/07.pal','JASC-PAL\r\n0100\r\n16\r\n'+[...colours,...Array(8).fill('0 0 0')].join('\r\n')+'\r\n');
 let m=new Uint8Array(96),mv=new DataView(m.buffer),dview=new DataView(dm.buffer,dm.byteOffset,dm.byteLength);for(let i=0;i<soil.length;i++)for(let k=0;k<4;k++){const w=dview.getUint16(soil[i]*16+k*2,true),idx=donors.indexOf(w&1023),pal=(w>>>12);if(idx<0||![2,3].includes(pal))fail('Native donor record differs.');mv.setUint16(i*16+k*2,720+idx+(w&0xc00)+(7<<12),true);}
 const first=640+raw.length/16;out.set(dst+'metatiles.bin',cat(raw,m));out.set(dst+'metatile_attributes.bin',cat(attr,new Uint8Array(24)));
 // The native tool itself paints the reviewed grid; avoid re-parsing 1,500
 // neighboring maps during the export after the sole owner/bounds check above.
 const blocks=f.get(v.blockdata).slice(),bv=new DataView(blocks.buffer,blocks.byteOffset,blocks.byteLength);
 if(blocks.length!==v.width*v.height*2)fail('Source grid size changed.');
 for(let row=0;row<2;row++)for(let i=0;i<6;i++){const index=row*3+(i===0?0:i===5?2:1);bv.setUint16(2*((q.y+row)*v.width+q.x-1+i),0x3000+(row===0&&i>0&&i<5?0x400:0)+first+index,true);}
 out.set(v.blockdata,blocks);const applied=out;
 const j2=JSON.parse(sourceText(applied.get(p)));for(let i=0;i<4;i++)j2.object_events.push({type:'object',graphics_id:'OBJ_EVENT_GFX_BERRY_TREE',x:q.x+i,y:q.y,elevation:3,movement_type:'MOVEMENT_TYPE_BERRY_TREE_GROWTH',movement_range_x:0,movement_range_y:0,trainer_type:'TRAINER_TYPE_NONE',trainer_sight_or_berry_tree_id:'BERRY_TREE_PB_PATCH_'+(i+1),script:'BerryTreeScript',flag:'0'});applied.set(p,sourceBytes(JSON.stringify(j2,null,2)+'\n'));
 function modify(p,a,b){applied.set(p,sourceBytes(replace(sourceText(applied.get(p)),a,b)));}
 let h=text('include/constants/berry.h');for(let i=0;i<4;i++)h=replace(h,'BERRY_TREE_'+old[i],'BERRY_TREE_PB_PATCH_'+(i+1));applied.set('include/constants/berry.h',sourceBytes(h));
 let ng=text('data/scripts/new_game.inc');for(const o of old.slice(1)){const line=ng.split('\n').filter(l=>l.includes('setberrytree BERRY_TREE_'+o+','));if(line.length!==1)fail('Orphan seed changed.');ng=replace(ng,line[0]+'\n','');}applied.set('data/scripts/new_game.inc',sourceBytes(ng));
 modify('include/constants/pikayellow_campaign.h','#define FLAG_PY_STUDIO_RIVAL_TOOK_EEVEE 0xBFE','#define FLAG_PY_STUDIO_RIVAL_TOOK_EEVEE 0xBFE\n#define '+flag+' 0xBFF');modify('src/event_data.c','id <= FLAG_PY_STUDIO_RIVAL_TOOK_EEVEE','id <= '+flag);
 const script='data/pikayellow/maps/'+mapName+'/scripts.inc';modify(script,'PalletTown_OnTransition::','PalletTown_OnTransition::\n\tcall_if_unset '+flag+', PB_BerryPatchInit');
 applied.set(script,sourceBytes(sourceText(applied.get(script))+'\nPB_BerryPatchInit::\n'+q.types.map((t,i)=>'\tsetberrytree BERRY_TREE_PB_PATCH_'+(i+1)+', ITEM_TO_BERRY(ITEM_'+t+'_BERRY), BERRY_STAGE_BERRIES').join('\n')+'\n\tsetflag '+flag+'\n\treturn\n'));
 const c='src/event_object_movement.c',anchor='#include "data/object_events/berry_tree_graphics_tables.h"',decl=['Dirt','Sprout',...berries].map(n=>'static const u32 sPB'+n+'[] = INCBIN_U32("graphics/object_events/pics/berry_trees/'+(n==='Dirt'?'dirt_pile':n.toLowerCase())+'.4bpp");').join('\n')+'\n'+berries.map(t=>'static const struct SpriteFrameImage sPB'+t+'Frames[] = {\n    overworld_frame(sPBDirt, 2, 2, 0),\n    overworld_frame(sPBSprout, 2, 2, 0),\n    overworld_frame(sPBSprout, 2, 2, 1),\n'+Array.from({length:6},(_,k)=>'    overworld_frame(sPB'+t+', 2, 4, '+k+'),').join('\n')+'\n};').join('\n');
 modify(c,anchor,anchor+'\n#if IS_PIKAYELLOW\n'+decl+'\n#endif');
 const loc='    struct Sprite *sprite = &gSprites[objectEvent->spriteId];\n#if IS_HNS\n    {\n        static const u16 sHnsBerryPalTags[]';
 modify(c,loc,'    struct Sprite *sprite = &gSprites[objectEvent->spriteId];\n    const struct SpriteFrameImage *pbFrames = NULL;\n#if IS_PIKAYELLOW\n    if ('+ids.map((_,i)=>'objectEvent->trainerRange_berryTreeId == BERRY_TREE_PB_PATCH_'+(i+1)).join(' || ')+') {\n        switch (berryId) {\n'+berries.map(t=>'        case ITEM_TO_BERRY(ITEM_'+t+'_BERRY)-1: pbFrames=sPB'+t+'Frames; break;').join('\n')+'\n        }\n    }\n    if (pbFrames) {\n        u8 slot = berryStage == 0 ? 3 : berryStage == 1 ? 4 : (pbFrames == sPBCHERIFrames || pbFrames == sPBPECHAFrames ? 4 : 2);\n        UpdateSpritePalette(&sObjectEventSpritePalettes[slot-2], sprite);\n    } else\n#endif\n#if IS_HNS\n    {\n        static const u16 sHnsBerryPalTags[]');
 modify(c,'    sprite->images = gBerryTreePicTablePointers[berryId];','    sprite->images = pbFrames ? pbFrames : gBerryTreePicTablePointers[berryId];');return applied;
}
