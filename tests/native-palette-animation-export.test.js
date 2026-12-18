import {test} from 'node:test';
import assert from 'node:assert/strict';
import {nativePaletteAnimationBlockers} from '../dist/native-artwork-pack.js';

for(const [engine,offset] of [['rse',20],['frlg',16]])test(engine+' checks only the export cohort and both native animation slots',()=>{
 const map=(key,sourceId='source',extra={})=>({name:key,rom:{key,sourceId,...extra}});
 const slots={animated:{primary:100,secondary:200},quiet:{primary:300,secondary:400},other:{primary:500,secondary:600}};
 const reader={engine,byKey:key=>slots[key]&&{layout:slots[key]},u32:at=>[200+offset,500+offset].includes(at)?0x08000001:0};
 const selected=map('animated');
 const maps=[map('quiet'),selected,map('other','different'),map('other','source',{isCopy:true}),map('other','source',{generated:true}),map('missing')];
 assert.deepEqual(nativePaletteAnimationBlockers(maps,reader,'source'),[selected]);
 assert.deepEqual(nativePaletteAnimationBlockers([maps[0]],reader,'source'),[]);
});
