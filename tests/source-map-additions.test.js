import test from 'node:test';
import assert from 'node:assert/strict';
import {sourceArtworkFixture} from '../scripts/synthetic-source-metatile-banks.mjs';
import {sourceMapAdditionsSupported,sourceMapAdditionsSpecies,validateSourceMapAdditions,applySourceMapAdditions} from '../dist/source-map-additions.js';
import {validateSourceSettings,prepareSourceExport,importSourceEntries} from '../dist/gba-source-project.js';
import {sourceMapWalkingCatalogue,sourceMapView} from '../dist/decomp-project.js';
import {makeZip} from '../dist/zip.js';
import {readSourceZip} from '../dist/source-archive.js';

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
const staged=()=>({version:1,pairs:[{a:{map:A,x:1,y:0},b:{map:B,x:1,y:0}}],objects:[{map:A,species:'TESTMON',x:4,y:4,mode:'MOVEMENT_TYPE_WANDER_LEFT_AND_RIGHT',rx:1,ry:0}],roaming:[{map:B,index:0,mode:'MOVEMENT_TYPE_WANDER_UP_AND_DOWN',rx:0,ry:1}]});
const apply=(f,a=staged())=>applySourceMapAdditions(f,'pokeemerald',{sourceMapAdditions:a});
test('map event additions require the actual follower, cry, Pokédex and movement declarations',()=>{
 const f=fixture();assert.equal(sourceMapAdditionsSupported(f,'pokeemerald'),true);assert.equal(sourceMapAdditionsSupported(f,'firered'),false);assert.deepEqual(sourceMapAdditionsSpecies(f),['TESTMON']);
 for(const k of ['include/constants/event_objects.h','include/config/overworld.h','include/constants/sound.h','asm/macros/event.inc','data/specials.inc','src/field_specials.c','include/constants/flags.h','include/constants/event_object_movement.h']){
  const changed=new Map(f);changed.delete(k);assert.equal(sourceMapAdditionsSupported(changed,'pokeemerald'),false,k);assert.throws(()=>apply(changed),/reviewed seen-only/);}
 for(const [k,old,next] of [['include/config/overworld.h','TRUE','FALSE'],['asm/macros/event.inc','SCR_OP_WAITMONCRY','SCR_OP_END'],['src/field_specials.c',', 2)',', 3)']]){
  const changed=new Map(f);changed.set(k,b(t(f.get(k)).replace(old,next)));assert.equal(sourceMapAdditionsSupported(changed,'pokeemerald'),false,k);}
});
test('paired warps append without renumbering, roaming species uses a guarded seen-only cry and existing NPC movement preserves all other metadata',()=>{
 const f=fixture(),out=apply(f),a=read(out,mp(A)),c=read(out,mp(B)),origA=read(f,mp(A)),origB=read(f,mp(B));
 assert.deepEqual([...out].filter(([k,v])=>v!==f.get(k)).map(([k])=>k).sort(),[mp(A),mp(B),sp(A)].sort());
 assert.deepEqual(a.warp_events[0],origA.warp_events[0]);assert.deepEqual(c.warp_events[0],origB.warp_events[0]);assert.deepEqual(a.warp_events[1],{x:1,y:0,elevation:3,dest_map:origB.id,dest_warp_id:'1'});assert.deepEqual(c.warp_events[1],{x:1,y:0,elevation:3,dest_map:origA.id,dest_warp_id:'1'});
 assert.deepEqual(a.custom,origA.custom);assert.equal(a.object_events[0].graphics_id,'OBJ_EVENT_GFX_SPECIES(TESTMON)');assert.deepEqual(c.object_events[0],{...origB.object_events[0],movement_type:'MOVEMENT_TYPE_WANDER_UP_AND_DOWN',movement_range_y:1});
 const script=t(out.get(sp(A)));assert.ok(script.startsWith(t(f.get(sp(A)))));assert.match(script,/playmoncry SPECIES_TESTMON, CRY_MODE_NORMAL\n\tgoto_if_unset FLAG_SYS_POKEDEX_GET, PBMapMon_EarlyTown_0_Done\n\tsetvar VAR_0x8004, SPECIES_TESTMON\n\tspecial SetSeenMon\nPBMapMon_EarlyTown_0_Done::\n\twaitmoncry\n\trelease\n\tend/);assert.doesNotMatch(script,/givepokemon|wildbattle|setflag|trainerbattle/);assert.equal(sourceMapWalkingCatalogue(f,A).get(2).label,'MB_FRLG_WARP_DOOR');
});
test('event additions reject invalid, occupied, non-door, blocked or shared geometry, missing scripts and duplicate movement while preserving original bytes',()=>{
 const f=fixture(),bad=(fn)=>{const a=staged();fn(a);return a;};
 const unchanged=[...f].map(([k,v])=>[k,v.slice()]);
 assert.throws(()=>apply(f,bad(a=>a.pairs[0].a.x=2)),/native door/);
 assert.throws(()=>apply(f,bad(a=>a.objects[0].x=0)),/outside map/);
 assert.throws(()=>apply(f,bad(a=>a.objects[0].species='MISSING')),/artwork/);
 assert.throws(()=>apply(f,bad(a=>a.objects[0].ry=1)),/movement direction/);
 assert.throws(()=>apply(f,bad(a=>a.roaming.push({...a.roaming[0]}))),/one queued/);
 const blocked=new Map(f),grid=f.get(gp(A)).slice();new DataView(grid.buffer,grid.byteOffset,grid.byteLength).setUint16((4*8+5)*2,0x3401,true);blocked.set(gp(A),grid);assert.throws(()=>apply(blocked),/blocked/);
 const shared=new Map(f),j=read(f,mp(A));j.shared_scripts_map='MAP_ALIAS';json(shared,mp(A),j);assert.throws(()=>apply(shared),/Shared map/);
 const missing=new Map(f);missing.set('data/event_scripts.s',b('@ "'+sp(A)+'"'));assert.throws(()=>apply(missing),/include could not be verified/);
 for(const a of [null,{}, {version:1,pairs:[null],objects:[],roaming:[]}])assert.throws(()=>validateSourceMapAdditions({sourceMapAdditions:a}),/Invalid map addition/);
 assert.deepEqual([...f],unchanged);assert.equal(applySourceMapAdditions(f,'pokeemerald',{}),f);
});
test('saved settings and complete source export report the additions; ZIP reimport preserves authored event bytes',async()=>{
 const {files:f,settings:s}=await importSourceEntries(fixture(),'Synthetic additions');s.sourceMapAdditions=staged();validateSourceSettings(s);
 const project={sourceEngine:s,spriteStudio:{groups:[]}},out=prepareSourceExport(f,s,project);assert.deepEqual(out.report.sourceMapAdditions,{pairs:1,objects:1,roaming:1});assert.equal(out.report.originalMapFilesPreserved,false);
 const expected=apply(f);for(const p of [mp(A),mp(B),sp(A)])assert.deepEqual(out.files.get(p),expected.get(p));
 const zipped=await makeZip([...out.files]).arrayBuffer(),reopened=await readSourceZip(new Uint8Array(zipped));assert.equal(sourceMapView(reopened,A).events.filter(e=>e.list==='warp_events').length,2);for(const p of [mp(A),mp(B),sp(A)])assert.deepEqual(reopened.get(p),expected.get(p));
});
test('the grouped source chooser offers map event additions only when the source capability is present',async()=>{
 const {sourceToolGroups}=await import('../dist/source-tool-navigation.js'),tabs=[['maps','Source maps'],['mapAdditions','Map event additions']];
 assert.deepEqual(sourceToolGroups(tabs,[],'paired doors').flatMap(g=>g.items.map(r=>r.id)),['mapAdditions']);
 assert.deepEqual(sourceToolGroups([tabs[0]],[],'paired doors'),[]);
});
test('event-only roaming may share visual layout but not event owners or warp geometry',()=>{
 const f=fixture(),other=read(f,mp(B)),original=read(f,mp(A));other.layout=original.layout;json(f,mp(B),other);
 const only={version:1,pairs:[],roaming:[],objects:[{map:A,species:'TESTMON',x:4,y:4,mode:'MOVEMENT_TYPE_WANDER_LEFT_AND_RIGHT',rx:1,ry:0}]};
 const out=apply(f,only);assert.equal(read(out,mp(A)).object_events.length,1);assert.deepEqual(out.get(mp(B)),f.get(mp(B)));assert.deepEqual(out.get(gp(A)),f.get(gp(A)));assert.deepEqual(out.get(gp(B)),f.get(gp(B)));
 assert.throws(()=>apply(f,staged()),/Shared map/);
 original.shared_events_map='MAP_ALIAS';json(f,mp(A),original);assert.throws(()=>apply(f,only),/Shared map/);
});
