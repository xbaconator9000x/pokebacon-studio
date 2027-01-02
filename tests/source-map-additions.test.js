import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from '../scripts/source-map-additions-fixture.mjs';
import {sourceMapAdditionsSupported,sourceMapAdditionsSpecies,validateSourceMapAdditions,applySourceMapAdditions} from '../dist/source-map-additions.js';
import {validateSourceSettings,prepareSourceExport,importSourceEntries} from '../dist/gba-source-project.js';
import {sourceMapWalkingCatalogue,sourceMapView} from '../dist/decomp-project.js';
import {makeZip} from '../dist/zip.js';
import {readSourceZip} from '../dist/source-archive.js';

const b=s=>new TextEncoder().encode(s),t=bs=>new TextDecoder().decode(bs);
const A='EarlyTown',B='EmeraldTown',mp=n=>'data/maps/'+n+'/map.json',sp=n=>'data/maps/'+n+'/scripts.inc',gp=n=>'data/layouts/'+n+'/map.bin';
const read=(f,p)=>JSON.parse(t(f.get(p))),json=(f,p,o)=>f.set(p,b(JSON.stringify(o)));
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
