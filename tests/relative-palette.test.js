import test from 'node:test';
import assert from 'node:assert/strict';
import {relativePalette,rgbHSV,colourRGB} from '../dist/colour-picker.js';
import {DEFAULT_PALETTE,quantColour} from '../dist/sprite-workbench.js';
const base=DEFAULT_PALETTE.map(quantColour);
const hsv=c=>rgbHSV(colourRGB(c));
test('relative brightness and hue use each original selected value; unselected and transparency unchanged',()=>{
 const copy=[...base], result=relativePalette(base,[0,2,5],{hue:20,brightness:10});
 assert.deepEqual(base,copy);
 for(const i of [2,5]){
  const old=hsv(base[i]),now=hsv(result[i]);
  assert.ok(Math.abs((now[0]-old[0]+360)%360-20)<8);
  assert.ok(Math.abs(now[2]-old[2]-10)<3.3);
  assert.equal(result[i],quantColour(result[i]));
 }
 assert.notEqual(result[2],result[5]);
 for(let i=0;i<16;i++)if(![2,5].includes(i))assert.equal(result[i],base[i]);
});
test('contrast is global and maintains dark/light distinction without changing palette size or index 0',()=>{
 const result=relativePalette(base,[],{contrast:35});
 assert.equal(result.length,16);assert.equal(result[0],base[0]);
 assert.ok(hsv(result[1])[2]<hsv(base[1])[2]);assert.ok(hsv(result[3])[2]>hsv(base[3])[2]);
 assert.ok(hsv(result[1])[2]<hsv(result[3])[2]);
 assert.deepEqual(relativePalette(base,[1,2,3],{}),base);
 assert.deepEqual(relativePalette(base,[],{brightness:99}),base);
});
test('hue wraps, extreme shifts clamp, and repeated previews from baseline never compound',()=>{
 const palette=base.slice();palette[1]=quantColour('#ff0030');
 const changed=relativePalette(palette,[1],{hue:40,brightness:-15});
 assert.ok(hsv(changed[1])[0]<90);
 assert.deepEqual(relativePalette(palette,[1],{hue:40,brightness:-15}),changed);
 const bright=relativePalette(base,[...Array(15)].map((_,i)=>i+1),{brightness:100});
 assert.ok(bright.slice(1).every(c=>hsv(c)[2]===100));assert.equal(bright[0],base[0]);
 assert.throws(()=>relativePalette(base,[1],{brightness:Infinity}));
});
