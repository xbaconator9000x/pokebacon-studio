import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {GbaMaps} from '../dist/rom.js';
import {readEngineTexts,engineTextBytes,STOCK_EMERALD_MENU_SHA} from '../dist/engine-text.js';
import {readGameRules,installGameRules} from '../dist/game-rules.js';
import {installTravel} from '../dist/travel-editor.js';
import {emeraldStockGeneralLoops,verifiedEmeraldStockTiles,EMERALD_GENERAL_LOOPS} from '../dist/hns206-tile-animation.js';
import {installTilesetAnimations} from '../dist/tileset-animation.js';
import {installTextEdits} from '../dist/rom-text.js';
import {RomOutput} from '../dist/rom-writer.js';
const hash=STOCK_EMERALD_MENU_SHA;
test('rules-only project skips unrelated native travel discovery but actual travel remains guarded',()=>{
 const project={travelEdits:{[hash]:{fly:{},grids:{},rules:{obedience:[10,30,50,70]}}}};
 assert.deepEqual(installTravel(project,{},hash,{}),[]);
 project.travelEdits[hash].spawn={mapKey:'0.9',x:1,y:1};
 assert.throws(()=>installTravel(project,{},hash,{}),/Emerald travel adapter/);
});
test('bad raw candidates and unsupported native layouts fail with contextual messages',async()=>{
 const reader=new GbaMaps(new Uint8Array(1024));reader.engine='rse';
 assert.throws(()=>readEngineTexts(reader,'a'.repeat(64)),/could not be verified/);
 assert.throws(()=>readEngineTexts(reader,hash),/failed verification/);
 assert.throws(()=>readGameRules(reader,hash),/failed verification/);
 assert.equal(await verifiedEmeraldStockTiles(reader,hash),false);
 const x=EMERALD_GENERAL_LOOPS[0],project={tilesetAnimations:{[hash]:{520:{mapKey:'0.9',keepNative:true,clips:[{name:x.name,tile:x.tile,tiles:x.tiles,ticks:x.ticks,frames:Array.from({length:x.count},()=>Array(x.length).fill(0))}]}}}};
 await assert.rejects(installTilesetAnimations(project,reader,hash,{int(){assert.fail('Unexpected write')},allocate(){assert.fail('Unexpected allocation')}}),/not verified/);
});
const file=process.env.PBS_STOCK_EMERALD_ROM;
test('exact user-supplied English Emerald: labels, rules, five native loops, bounded export and reimport',{skip:!file},async()=>{
 const raw=fs.readFileSync(file);assert.equal(createHash('sha256').update(raw).digest('hex'),hash);
 const reader=await new GbaMaps(raw).discover(),map=reader.byKey('0.9');
 const rows=readEngineTexts(reader,hash);assert.equal(rows.length,20);assert.equal(rows[3].text,'POKéNAV');assert.equal(rows[4].text,'{PLAYER}');
 assert.throws(()=>engineTextBytes(rows[4],'Wade'),/placeholder/);
 const rules=readGameRules(reader,hash);assert.deepEqual(rules.levels,[10,30,50,70]);assert.equal(rules.money,null);
 const loops=emeraldStockGeneralLoops(reader,map,await verifiedEmeraldStockTiles(reader,hash));
 assert.deepEqual(loops.map(l=>[l.tile,l.tiles,l.count]),[[508,4,4],[432,30,8],[464,10,8],[496,6,4],[480,10,4]]);
 const row=rows[2],l=loops[0],frames=structuredClone(l.frames);frames[0][0]^=1;
 const project={textEdits:{[hash]:{['engine:'+row.id]:{kind:'engine',slotId:row.id,original:row.text,text:'PACK',references:[row.reference]}}},travelEdits:{[hash]:{fly:{},grids:{},rules:{obedience:[20,40,60,80]}}},tilesetAnimations:{[hash]:{[map.layout.primary]:{mapKey:map.key,keepNative:true,clips:[{name:l.name,tile:l.tile,tiles:l.tiles,ticks:l.ticks,frames}]}}}};
 const output=new RomOutput(raw);
 assert.deepEqual(installTravel(project,reader,hash,output),[]);
 installGameRules(project,reader,hash,output);installTextEdits(project,reader,hash,output);await installTilesetAnimations(project,reader,hash,output);
 const expected=[[0x45d4a,1],[0x45d58,1],[0x45d66,1],[0x45d74,1],[row.reference,4],[l.table,4]];
 assert.deepEqual(output.writes.filter(w=>!output.allocations.some(a=>a.address===w.address)).map(w=>[w.address,w.length]),expected);
 const edited=output.bytes,again=new GbaMaps(edited);
 assert.equal(again.u32(map.layout.primary+20),reader.u32(map.layout.primary+20));
 assert.equal(again.u32(map.layout.secondary+20),reader.u32(map.layout.secondary+20));
 assert.equal(again.u32(0x5105a0),reader.u32(0x5105a0)); // other uses of BAG unchanged
 assert.equal(again.u32(l.table+8),reader.u32(l.table+8)); // repeated native flower pointer shared only initially
 assert.deepEqual(Array.from(edited.slice(again.ptr(l.table),again.ptr(l.table)+l.length)),frames[0]);
 assert.deepEqual([0x45d4a,0x45d58,0x45d66,0x45d74].map(a=>again.u8(a)),[20,40,60,80]);
 assert.deepEqual(Array.from(edited.slice(again.ptr(row.reference),again.ptr(row.reference)+5)),Array.from(engineTextBytes(row,'PACK')));
 const permitted=new Uint8Array(raw.length);for(const w of output.writes)permitted.fill(1,w.address,Math.min(raw.length,w.address+w.length));
 for(let i=0;i<raw.length;i++)if(!permitted[i]&&raw[i]!==edited[i])assert.fail('Unrelated native byte changed at '+i.toString(16));
 assert.equal(createHash('sha256').update(raw).digest('hex'),hash);
});
const expansion=process.env.PBS_TEST_EXPANSION_ROM;
test('Emerald Expansion-shaped START table keeps PokéNav and player name in their native positions',{skip:!expansion},async()=>{
 const raw=fs.readFileSync(expansion),reader=await new GbaMaps(raw).discover(),sha=createHash('sha256').update(raw).digest('hex');
 const rows=readEngineTexts(reader,sha).filter(r=>r.group==='START menu');assert.equal(rows.length,13);
 assert.deepEqual([rows[3].name,rows[3].text,rows[4].name,rows[4].text],['PokéNav','POKéNAV','Player','{PLAYER}']);
 assert.equal(rows[12].name,'Pyramid bag');assert.throws(()=>engineTextBytes(rows[4],'Wade'),/placeholder/);
});
