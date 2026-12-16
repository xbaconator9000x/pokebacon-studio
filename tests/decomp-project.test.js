import test from 'node:test';import assert from 'node:assert/strict';
import{detectDecomp,readDecompMaps,readDecompLayouts,readDecompSpecies,readLayoutBlocks,writeLayoutBlocks,blockMetatile,blockCollision,blockElevation,summariseDecomp}from'../dist/decomp-project.js';
const enc=s=>new TextEncoder().encode(s);
function project(extra={}){
 const f=new Map([
  ['Makefile',enc('TITLE := TEST\n# pokeemerald-expansion')],
  ['include/config/battle.h',enc('')],
  ['data/maps/map_groups.json',enc(JSON.stringify({group_order:['gMapGroup_A','gMapGroup_B'],gMapGroup_A:['Town','Route1'],gMapGroup_B:['Gone']}))],
  ['data/maps/Town/map.json',enc(JSON.stringify({id:'MAP_TOWN',name:'Town',layout:'LAYOUT_TOWN',music:'MUS_X',region_map_section:'MAPSEC_TOWN',map_type:'MAP_TYPE_TOWN',weather:'WEATHER_NONE',connections:[{map:'MAP_ROUTE1',offset:0,direction:'up'}],object_events:[{},{}],warp_events:[{}]}))],
  ['data/maps/Route1/map.json',enc('{ not json')],
  ['data/layouts/layouts.json',enc(JSON.stringify({layouts_table_label:'gMapLayouts',layouts:[{id:'LAYOUT_TOWN',name:'Town_Layout',width:2,height:2,primary_tileset:'gTileset_General',secondary_tileset:'gTileset_T',border_filepath:'data/layouts/Town/border.bin',blockdata_filepath:'data/layouts/Town/map.bin'},{}]}))],
  ['data/layouts/Town/map.bin',Uint8Array.from([0x14,0x04,0x15,0x08,0x00,0x30,0xff,0x03])],
  ['include/constants/species.h',enc('#define SPECIES_NONE 0\n#define SPECIES_BULBASAUR 1\n#define SPECIES_IVYSAUR (SPECIES_BULBASAUR + 1)\n#define SPECIES_LATER SPECIES_IVYSAUR+3 // x\n')],
  ['src/data/text/species_names.h',enc('const u8 gSpeciesNames[][11]={\n[SPECIES_NONE]=_("??????????"),\n[SPECIES_BULBASAUR] = _("BULBASAUR"),\n[SPECIES_IVYSAUR]=_("IVYSAUR"),\n[SPECIES_LATER]=_("LATE{PKMN}"),\n[SPECIES_UNKNOWN]=_("NODEF"),\n};')],
 ]);
 for(const[k,v]of Object.entries(extra))f.set(k,v);return f;
}
test('decomp project is detected and refuses unrelated folders',()=>{assert.equal(detectDecomp(project()).engine,'pokeemerald-expansion');assert.equal(detectDecomp(new Map([['README.md',enc('x')]])),null);const fr=project();fr.delete('include/config/battle.h');fr.set('Makefile',enc('# pokefirered'));assert.equal(detectDecomp(fr).engine,'pokefirered');const em=project();em.delete('include/config/battle.h');em.set('Makefile',enc('# pokeemerald'));assert.equal(detectDecomp(em).engine,'pokeemerald');});
test('maps come from map.json and bad or missing files are flagged, not fatal',()=>{const m=readDecompMaps(project());assert.equal(m.length,3);assert.deepEqual([m[0].id,m[0].group,m[0].index,m[0].connections,m[0].objects,m[0].warps],['MAP_TOWN',0,0,1,2,1]);assert.equal(m[1].missing,true);assert.equal(m[2].missing,true);});
test('layouts, blocks and a write-back round trip keep bytes identical',()=>{const f=project(),l=readDecompLayouts(f);assert.equal(l.length,1);const b=readLayoutBlocks(f,l[0]);assert.equal(b.length,4);assert.deepEqual([blockMetatile(b[0]),blockCollision(b[0]),blockElevation(b[0])],[0x14,1,0]);assert.equal(blockElevation(b[1]),0);assert.equal(blockElevation(b[2]),3);const w=writeLayoutBlocks(f,l[0],b);assert.deepEqual([...w.get(l[0].blockdata)],[...f.get(l[0].blockdata)]);b[0]=0x2001;assert.equal(writeLayoutBlocks(f,l[0],b).get(l[0].blockdata)[1],0x20);assert.throws(()=>writeLayoutBlocks(f,l[0],new Uint16Array(3)));assert.equal(f.get(l[0].blockdata)[1],0x04);});
test('species resolve ids through simple expressions and skip undefined constants',()=>{const s=readDecompSpecies(project());assert.deepEqual(s.map(x=>[x.id,x.name]),[[0,'??????????'],[1,'BULBASAUR'],[2,'IVYSAUR'],[5,'LATE{PKMN}']]);assert.equal(summariseDecomp(project()).speciesCount,3);});
test('decomp import keeps multiboot images in data/ but still drops built ROMs',async()=>{const{keepSource}=await import('../dist/source-archive.js');assert.deepEqual(['pokeemerald.gba','repo-main/pokeemerald.gba','data/mb_colosseum.gba','repo-main/data/mb_ereader.gba','build/x.o'].map(keepSource),[false,false,true,true,false]);});
