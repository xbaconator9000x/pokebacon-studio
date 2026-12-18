import {test} from 'node:test';
import assert from 'node:assert/strict';
import {HNS206_ANIMATION_SOURCE} from '../dist/hns206-tile-animation.js';
import {HNS_FLOWERS,hns206FlowerFrames,protectedHns206TileSlots,verifiedHns206Tiles} from '../dist/hns206-tile-animation.js';
import {installTilesetAnimations} from '../dist/tileset-animation.js';

test('Johto General reserves the original animation range only for the authorised callback pair',()=>{
 const native={layout:{primary:520,secondary:544}};
 const slots={540:0x082239b5,564:0};
 const reader={u32:at=>slots[at]||0};
 const chosen=protectedHns206TileSlots(reader,native,true);
 assert.equal(chosen.size,96);assert.ok(chosen.has(508)&&chosen.has(416)&&chosen.has(450));
 assert.equal(protectedHns206TileSlots(reader,native,false),null);
 slots[564]=0x08220001;
 assert.equal(protectedHns206TileSlots(reader,native,true),null);
});
test('An exact-profile claim alone cannot write retail frame pointers', async()=>{
 const {tile,tiles,ticks,count,length}=HNS_FLOWERS;
 const reader={engine:'rse',bytes:new Uint8Array(1024),u32:()=>0,byKey:()=>null};
 assert.equal(await verifiedHns206Tiles(reader,HNS206_ANIMATION_SOURCE),false);
 assert.equal(hns206FlowerFrames(reader,null,false),null);
 const project={tilesetAnimations:{[HNS206_ANIMATION_SOURCE]:{520:{mapKey:'0.21',keepNative:true,clips:[{name:'Johto flowers',tile,tiles,ticks,frames:Array.from({length:count},()=>Array(length).fill(0))}]}}}};
 const output={int(){assert.fail('Unexpected frame pointer write');},allocate(){assert.fail('Unexpected graphics write');}};
 await assert.rejects(installTilesetAnimations(project,reader,HNS206_ANIMATION_SOURCE,output),/not verified/);
 await assert.rejects(installTilesetAnimations(project,reader,HNS206_ANIMATION_SOURCE,output,{staticArtwork:true}),/Turn off static tiles/);
});
test('The exact descriptor slices a waterfall window without dropping the shared sheet',async()=>{
 const {hns206JohtoLoops,HNS_JOHTO_LOOPS}=await import('../dist/hns206-tile-animation.js');
 const native={layout:{primary:520,secondary:544}},source=new Uint8Array(3*8*2048),memory={540:0x082239b5,564:0,0x2239cc:0x08223119,0x2231e4:0x08f63b3c},ptrs={};
 for(const [k,loop] of HNS_JOHTO_LOOPS.entries()){
  memory[loop.destinationAt]=0x06000000+loop.tile*32;
  for(let i=0;i<loop.count;i++){const at=(k*8+i)*2048;ptrs[loop.table+4*i]=at;
   source.fill(0xa0+i,at,at+loop.storage);
   source.fill(0x40+i,at+loop.offset,at+loop.offset+loop.length);
  }
 }
 const reader={bytes:source,u32:at=>memory[at]||0,ptr:at=>ptrs[at],valid:(at,n)=>Number.isInteger(at)&&at>=0&&at+n<=source.length};
 const [flower,shore,waterfall]=hns206JohtoLoops(reader,native,true);
 assert.deepEqual([flower.count,shore.count,waterfall.count],[5,8,8]);
 assert.equal(waterfall.storage,1536);assert.equal(waterfall.offset,1088);
 assert.deepEqual(waterfall.frames[7],Array(384).fill(0x47));
 assert.equal(source[waterfall.sources[7]+waterfall.offset-1],0xa7);
 assert.equal(source[waterfall.sources[7]+waterfall.offset+384],0xa7);
 memory[waterfall.destinationAt]++;
 assert.equal(hns206JohtoLoops(reader,native,true),null);
});
