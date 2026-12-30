// Native H&S Apricorn tree placement: fixed append-only save storage, daily
// calendar-boundary regeneration, no modified artwork or guessed item IDs.
import{crc32}from'./zip.js';
import{sourceText,sourceBytes}from'./source-archive.js';
import{sourceMapView,sourceMapWalkingCatalogue,blockCollision,blockElevation,blockMetatile}from'./decomp-project.js';
export const APRICORN_COLOURS=['RED','BLUE','YELLOW','GREEN','PINK','WHITE','BLACK'];
const MAX=32,H='include/constants/apricorn_tree.h',DATA='src/data/apricorns.h',C='src/apricorn_tree.c',API='include/apricorn_tree.h',CLOCK='src/clock.c',GLOBAL='include/global.h';
const exact={'data/scripts/apricorn_tree.inc':0x2bf09e40,'include/constants/event_objects.h':0x5ad7bd12,'src/save.c':0xb7b7ce3c,'src/load_save.c':0xd43d3e3d};
const stock={[H]:0x516ef3ed,[DATA]:0x5edd61fe,[C]:0x2547c046,[API]:0x95b26af1,[CLOCK]:0xe45ed1d7};
const MID='#if APRICORN_TREE_COUNT > 0\n    u8 apricornTrees[NUM_APRICORN_TREE_BYTES];\n#endif\n',TAIL='}; /* max size 1624 bytes */';
const ADD='    // PokeBacon: fixed append-only Apricorn storage; never resize by tree count.\n    u32 pbApricornVersion;\n    u8 pbApricornDays[32];\n';
const clean=s=>s.replace(/\r\n/g,'\n'),put=(f,p,s)=>f.set(p,sourceBytes(s)),read=(f,p)=>clean(sourceText(f.get(p))),hash=s=>crc32(sourceBytes(s)),eq=(f,p,x)=>f.has(p)&&crc32(f.get(p))===x;
const fail=m=>{throw Error('Apricorn tree: '+m);},integer=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;
const repl=(s,a,b)=>{if(s.split(a).length!==2)fail('Native source anchor changed.');return s.replace(a,b);};
const validName=v=>typeof v==='string'&&/^[A-Za-z][A-Za-z0-9_]{0,95}$/.test(v);
export function validateApricornPlan(q){
 if(!q||Object.keys(q).some(k=>!['trees','growth'].includes(k))||!Array.isArray(q.trees)||q.trees.length>MAX||q.trees.some(t=>!t||Object.keys(t).some(k=>!['map','x','y','colour'].includes(k))||!validName(t.map)||!integer(t.x,0,511)||!integer(t.y,0,511)||!APRICORN_COLOURS.includes(t.colour))||new Set(q.trees.map(t=>[t.map,t.x,t.y].join(':'))).size!==q.trees.length)fail('Choose unique outdoor planting positions and a colour.');
 if(q.growth!==undefined&&(!q.growth||Object.keys(q.growth).some(n=>!['ALL',...APRICORN_COLOURS].includes(n)||!integer(q.growth[n],0,255))))fail('Growth must be 0 (inherit) or 1–255 calendar day changes.');
}
const defaultConfig=()=>({colours:[],growth:{}});
const duration=(cfg,col)=>cfg.growth[col]||cfg.growth.ALL||1;
function renderData(cfg){
 return '/* PokeBacon Apricorn v1 '+JSON.stringify(cfg)+' */\n'+
 'struct ApricornTree { enum ApricornType type; u8 days; };\n'+
 'static const struct ApricornTree sPBApricornTrees[APRICORN_TREE_COUNT] = {\n'+
 cfg.colours.map((c,i)=>'    ['+(i+1)+'] = { APRICORN_'+c+', '+duration(cfg,c)+' },').join('\n')+'\n};\n';
}
export const renderApricornRuntime=()=>`#include "global.h"
#include "apricorn_tree.h"
#include "event_data.h"
#include "event_object_movement.h"
#include "event_scripts.h"
#include "item.h"
#include "string_util.h"
#include "data/apricorns.h"

#define PB_APRICORN_SAVE_TAG 0x50424131u
STATIC_ASSERT(sizeof(struct SaveBlock3) <= 1624, PBApricornSaveCapacity);

static void PBInitApricorn(void)
{
    if (gSaveBlock3Ptr->pbApricornVersion != PB_APRICORN_SAVE_TAG)
    {
        memset(gSaveBlock3Ptr->pbApricornDays, 0, sizeof(gSaveBlock3Ptr->pbApricornDays));
        gSaveBlock3Ptr->pbApricornVersion = PB_APRICORN_SAVE_TAG;
    }
}

static bool8 PBValidApricorn(u32 id)
{
    return id > 0 && id < APRICORN_TREE_COUNT && id <= 32;
}

void DailyResetApricornTrees(u16 daysSince)
{
    u32 i;
    PBInitApricorn();
    for (i = 0; i < 32; ++i)
    {
        u8 *days = &gSaveBlock3Ptr->pbApricornDays[i];
        *days = *days > daysSince ? *days - daysSince : 0;
    }
}

enum ApricornType GetApricornTypeByApricornTreeId(u32 id)
{
    return PBValidApricorn(id) ? sPBApricornTrees[id].type : 0;
}

bool8 IsApricornTreePicked(u32 id)
{
    PBInitApricorn();
    return !PBValidApricorn(id) || gSaveBlock3Ptr->pbApricornDays[id - 1] != 0;
}

u8 GetApricornCountByApricornTreeId(u32 id)
{
    return IsApricornTreePicked(id) ? 0 : 1;
}

void SetApricornTreePicked(u32 id)
{
    PBInitApricorn();
    if (PBValidApricorn(id))
        gSaveBlock3Ptr->pbApricornDays[id - 1] = sPBApricornTrees[id].days;
}

void ObjectEventInteractionGetApricornTreeData(void)
{
    u32 id = GetObjectEventApricornTreeId(gSelectedObjectEvent);
    gSpecialVar_0x8004 = GetApricornTypeByApricornTreeId(id);
    gSpecialVar_0x8005 = GetApricornCountByApricornTreeId(id);
    CopyItemNameHandlePlural(gSpecialVar_0x8004, gStringVar1, gSpecialVar_0x8005);
}

void ObjectEventInteractionPickApricornTree(void)
{
    u32 id = GetObjectEventApricornTreeId(gSelectedObjectEvent);
    enum ApricornType type = GetApricornTypeByApricornTreeId(id);
    gSpecialVar_0x8006 = FALSE;
    if (GetApricornCountByApricornTreeId(id) && CheckBagHasSpace((enum Item)type, 1) && AddBagItem((enum Item)type, 1))
    {
        SetApricornTreePicked(id);
        gSpecialVar_0x8006 = TRUE;
    }
    gSpecialVar_Result = GetItemPocket((enum Item)type);
}
`;
function profile(f,engine){
 if(engine!=='pokeemerald'||!Object.entries(exact).every(([p,h])=>eq(f,p,h)))return null;
 if(!/^\s*GAME_VERSION\s*:=\s*POKEMON_HNS\s*$/m.test(read(f,'Makefile')))return null;
 if(!/^\s*#define\s+OBJECT_EVENT_TEMPLATES_COUNT\s+64\s*$/m.test(read(f,'include/constants/global.h')))return null;
 if(!/u8 GetObjectEventApricornTreeId\(u8 objectEventId\)\n\{\n    return gObjectEvents\[objectEventId\].trainerRange_berryTreeId;\n\}/.test(read(f,'src/event_object_movement.c')))return null;
 const art=f.get('graphics/object_events/pics/misc/apricorn_tree.png'),binary=f.get('graphics/object_events/pics/misc/apricorn_tree.4bpp');
 if(!(binary?.length===128||art?.length>=33&&art[0]===137&&art[1]===80&&new DataView(art.buffer,art.byteOffset,art.byteLength).getUint32(16)===16&&new DataView(art.buffer,art.byteOffset,art.byteLength).getUint32(20)===16&&art[25]===3))return null;
 if(!/\[OBJ_EVENT_GFX_APRICORN_TREE\]\s*=\s*&gObjectEventGraphicsInfo_ApricornTree,/.test(read(f,'src/data/object_events/object_event_graphics_info_pointers.h'))||!read(f,'src/data/object_events/object_event_graphics_info.h').includes('.images = sPicTable_ApricornTree,')||!read(f,'src/data/object_events/object_event_pic_tables.h').includes('overworld_frame(gObjectEventPic_ApricornTree, 2, 2, 0)'))return null;
 const g=read(f,GLOBAL),a=g.indexOf('struct SaveBlock3\n{'),b=g.indexOf(TAIL,a);if(a<0||b<0)return null;
 const s=g.slice(a,b+TAIL.length),supported=x=>[0x697067d8,0x4c5a586b].includes(hash(x));
 if(Object.entries(stock).every(([p,h])=>eq(f,p,h))&&supported(s))return{cfg:defaultConfig(),g,s,initial:true};
 // Exact generated source may be reimported; convert its save layout and
 // clock/function declarations back to the original shapes for verification.
 if(!s.includes(ADD)||s.includes(MID)||!supported(s.replace(ADD,'').replace('    u8 dexNavChain;\n','    u8 dexNavChain;\n'+MID)))return null;
 try{
 const data=read(f,DATA),m=data.match(/^\/\* PokeBacon Apricorn v1 (.+) \*\//);if(!m)return null;
 const cfg=JSON.parse(m[1]);if(!cfg||Object.keys(cfg).sort().join(',')!=='colours,growth'||!Array.isArray(cfg.colours)||cfg.colours.length<1||cfg.colours.length>MAX||cfg.colours.some(c=>!APRICORN_COLOURS.includes(c)))return null;
 validateApricornPlan({trees:[],growth:cfg.growth});
 const header=read(f,H),clock=read(f,CLOCK),api=read(f,API);
 if(data!==renderData(cfg)||read(f,C)!==renderApricornRuntime()||hash(repl(header,'#define APRICORN_TREE_COUNT '+(cfg.colours.length+1),'#define APRICORN_TREE_COUNT 0'))!==stock[H]||hash(repl(api,'void DailyResetApricornTrees(u16 daysSince);','void DailyResetApricornTrees(void);'))!==stock[API]||hash(repl(clock,'DailyResetApricornTrees(daysSince);','DailyResetApricornTrees();'))!==stock[CLOCK])return null;
 return {cfg,g,s,initial:false};
 }catch{return null;}
}
export function sourceApricornSupported(f,engine){try{return !!profile(f,engine);}catch{return false;}}
export function sourceApricornTreeCount(f,engine){return profile(f,engine)?.cfg.colours.length||0;}
export function sourceApricornGrowth(f,engine){const p=profile(f,engine);return p?{...p.cfg.growth}:null;}
export function applySourceApricornPlan(f,engine,q){
 validateApricornPlan(q);
 if(!q.trees.length&&q.growth===undefined)return f;
 const p=profile(f,engine);if(!p)fail('Unsupported or modified native H&S harvest/save profile.');
 const cfg={colours:[...p.cfg.colours],growth:{...p.cfg.growth,...q.growth}};
 for(const n of Object.keys(cfg.growth))if(cfg.growth[n]===0)delete cfg.growth[n];
 if(!cfg.colours.length&&!q.trees.length)fail('Place an Apricorn tree first.');
 if(cfg.colours.length+q.trees.length>MAX)fail('Maximum 32 native Apricorn trees.');
 // Check every declared map event, including overlays; reject pre-existing or
 // orphaned native slots, never renumber old IDs.
 let counts=Array(cfg.colours.length+1).fill(0);
 for(const [path,bytes] of f){
  if(!/^data\/(?:pikayellow\/)?maps\/[^/]+\/map\.json$/.test(path))continue;
  const j=JSON.parse(sourceText(bytes));
  for(const e of j.object_events||[])if(e.graphics_id==='OBJ_EVENT_GFX_APRICORN_TREE'||Number(e.graphics_id)===242||e.script==='ApricornTreeScript'){
   const id=Number(e.trainer_sight_or_berry_tree_id);
   if(e.graphics_id!=='OBJ_EVENT_GFX_APRICORN_TREE'||e.script!=='ApricornTreeScript'||!integer(id,1,cfg.colours.length))fail('Unreviewed existing native Apricorn tree.');
   counts[id]++;
  }
 }
 if(counts.slice(1).some(c=>c!==1))fail('Orphaned or duplicate native Apricorn tree ID.');
 const out=new Map(f);
 const maps=new Map();
 for(const t of q.trees){
  if(!maps.has(t.map)){
   const v=sourceMapView(f,t.map),path='data/maps/'+t.map+'/map.json',j=JSON.parse(read(f,path));
   if(v.owners.length!==1||j.shared_events_map||j.shared_scripts_map||j.object_events_no_include||!['MAP_TYPE_TOWN','MAP_TYPE_CITY','MAP_TYPE_ROUTE'].includes(j.map_type)||!['object_events','warp_events','coord_events','bg_events'].every(k=>Array.isArray(j[k])))fail('Choose an ordinary, unshared outdoor map.');
   maps.set(t.map,{v,path,j,cat:sourceMapWalkingCatalogue(f,t.map)});
  }
  const {v,j,cat}=maps.get(t.map);
  const safe=(x,y)=>{
   if(x<0||y<0||x>=v.width||y>=v.height)return false;
   const b=v.blocks[y*v.width+x],r=cat.get(blockMetatile(b));
   return blockElevation(b)===3&&blockCollision(b)===0&&r?.behavior===0&&!r.layer&&!r.encounter&&!['object_events','warp_events','coord_events','bg_events'].some(k=>j[k].some(o=>o.x===x&&o.y===y));
  };
  if(j.object_events.length>=64||!safe(t.x,t.y)||![[0,1],[0,-1],[1,0],[-1,0]].some(([dx,dy])=>safe(t.x+dx,t.y+dy)))fail('Choose an open, normal ground tile with a same-height approach.');
  // Never block an existing bounded roaming range.
  if(j.object_events.some(o=>/^MOVEMENT_TYPE_WANDER/.test(o.movement_type)&&Math.abs(o.x-t.x)<=Number(o.movement_range_x||0)&&Math.abs(o.y-t.y)<=Number(o.movement_range_y||0)))fail('An existing wandering event uses this tile.');
  cfg.colours.push(t.colour);
  j.object_events.push({type:'object',graphics_id:'OBJ_EVENT_GFX_APRICORN_TREE',x:t.x,y:t.y,elevation:3,movement_type:'MOVEMENT_TYPE_FACE_DOWN',movement_range_x:0,movement_range_y:0,trainer_type:'TRAINER_TYPE_NONE',trainer_sight_or_berry_tree_id:String(cfg.colours.length),script:'ApricornTreeScript',flag:'0'});
 }
 for(const {path,j} of maps.values())put(out,path,JSON.stringify(j,null,2)+'\n');
 put(out,H,repl(read(f,H),'#define APRICORN_TREE_COUNT '+(p.initial?0:p.cfg.colours.length+1),'#define APRICORN_TREE_COUNT '+(cfg.colours.length+1)));
 if(p.initial){
  put(out,GLOBAL,repl(p.g,p.s,p.s.replace(MID,'').replace(TAIL,ADD+TAIL)));
  put(out,API,repl(read(f,API),'void DailyResetApricornTrees(void);','void DailyResetApricornTrees(u16 daysSince);'));
  put(out,CLOCK,repl(read(f,CLOCK),'DailyResetApricornTrees();','DailyResetApricornTrees(daysSince);'));
 }
 put(out,DATA,renderData(cfg));put(out,C,renderApricornRuntime());
 return out;
}
