import test from 'node:test';import assert from 'node:assert/strict';import {menuPlacement} from '../dist/viewport-menu.js';
const phone={left:0,top:0,width:412,height:915};
test('left-wrapped footer trigger opens fully onscreen above',()=>{const p=menuPlacement({left:12,right:74,top:752,bottom:792},phone,260,350,true);assert.equal(p.left,8);assert.equal(p.top,396);assert.equal(p.width,260);assert.ok(p.maxHeight>=350);});
test('right-aligned top trigger preserves natural alignment',()=>{const p=menuPlacement({left:330,right:402,top:100,bottom:140},phone,260,300);assert.equal(p.left,142);assert.equal(p.top,146);});
test('landscape chooses more room and caps scrolling height',()=>{const p=menuPlacement({left:18,right:80,top:170,bottom:210},{left:0,top:0,width:915,height:412},280,650,true);assert.equal(p.left,8);assert.equal(p.top,216);assert.equal(p.maxHeight,188);});
test('visual viewport offsets and narrow width are respected',()=>{const p=menuPlacement({left:25,right:90,top:210,bottom:250},{left:20,top:30,width:180,height:300},300,200,true);assert.equal(p.width,164);assert.equal(p.left,28);assert.equal(p.top,38);assert.equal(p.maxHeight,166);});
