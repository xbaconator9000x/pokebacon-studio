import test from 'node:test';
import assert from 'node:assert/strict';
import {renderBerryMaturity,sourceBerryGrowthOptions,applySourceBerryGrowthOptions} from '../dist/source-berry-growth.js';
test('native Berry growth branch uses a global value with per-type overrides',()=>{
 const original=renderBerryMaturity({});
 const output=renderBerryMaturity({ALL:10,CHERI:1,LUM:4095});
 assert.match(output,/case ITEM_TO_BERRY\(ITEM_CHERI_BERRY\): return 1;/);
 assert.match(output,/case ITEM_TO_BERRY\(ITEM_LUM_BERRY\): return 4095;/);
 assert.match(output,/return 10;/);
 assert.equal(output.split('#else')[1],original.split('#else')[1]);
 assert.equal(renderBerryMaturity({ALL:0,CHERI:0}),original);
});
test('per-berry override retains native default for other species',()=>{
 const output=renderBerryMaturity({CHESTO:12});
 assert.match(output,/case ITEM_TO_BERRY\(ITEM_CHESTO_BERRY\): return 12;/);
 assert.match(output,/return 12 \* 2;/);
 assert.match(output,/return 3 \* 2;/);
});
test('reject bad values, unknown names, unsupported native source',()=>{
 for(const v of [-1,4096,1.5,'6',NaN])assert.throws(()=>renderBerryMaturity({ALL:v}));
 assert.throws(()=>renderBerryMaturity({MISSING:10}));
 const f=new Map(); assert.deepEqual(sourceBerryGrowthOptions(f,'pokeemerald'),[]);
 assert.throws(()=>applySourceBerryGrowthOptions(f,'pokeemerald',{'src/berry.c::POKEBACON_BERRY_MATURITY_ALL':12}));
});
