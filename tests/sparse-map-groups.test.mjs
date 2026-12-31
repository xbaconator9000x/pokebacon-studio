import test from 'node:test';
import assert from 'node:assert/strict';
import {GbaMaps} from '../dist/rom.js';
import {discoverNewMapSupport} from '../dist/rom-world.js';
import {syntheticROM} from '../scripts/synthetic-map-rom.mjs';
function sparse({badHole=false}={}){
 const b=syntheticROM(),v=new DataView(b.buffer);
 const ptr=(o,n)=>v.setUint32(o,0x08000000+n,true);
 b.fill(0,0x1800,0x1830);b.fill(0,0x1900,0x1930);
 // Two gaps: one wholly unused bank and one bank whose first slot is empty.
 const groups=[[0,1,2],[3,4,5],[6,7,8],[null,null,null],[null,9,null],[10,11]];
 const table=0x1b00;
 let bank=table-groups.reduce((s,g)=>s+g.length*4,0);
 groups.forEach((g,i)=>{ptr(table+i*4,bank);g.forEach((id,j)=>{if(id!==null)ptr(bank+j*4,0x1400+id*28);});if(i===3&&badHole)ptr(bank+4,0x5000);bank+=g.length*4;});
 return b;
}
test('preserve native map IDs past zeroed banks',async()=>{
 const r=new GbaMaps(sparse());await r.discover();
 assert.equal(r.bankCount,6);assert.equal(r.maps.length,12);assert.deepEqual(r.mapGroupProfile,{kind:'sparse-ordered',appendSafe:false,emptyBanks:1});
 assert.equal(discoverNewMapSupport(r),null);assert.equal(discoverNewMapSupport({bankCount:6,mapGroupProfile:{appendSafe:false},size:0x1000,ptr:()=>{throw Error('Do not scan an unreviewed sparse accessor');}}),null);
 assert.equal(r.byKey('3.0'),undefined);assert.equal(r.byKey('4.0'),undefined);assert.equal(r.byKey('4.1').address,0x1400+9*28);assert.equal(r.byKey('5.1').address,0x1400+11*28);
});
test('do not bridge arbitrary non-map data',async()=>{
 const r=new GbaMaps(sparse({badHole:true}));await assert.rejects(()=>r.discover(),/map table/);
});
test('existing contiguous map tables still work',async()=>{
 const r=new GbaMaps(syntheticROM());await r.discover();assert.equal(r.bankCount,4);assert.equal(r.maps.length,12);assert.equal(r.mapGroupProfile.appendSafe,true);
});
