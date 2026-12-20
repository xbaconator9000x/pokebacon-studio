import test from 'node:test';
import assert from 'node:assert/strict';
import {emeraldMovePreviewROM,fireRedMovePreviewROM,supportsNativeMovePreview} from '../dist/move-animation-reuse.js';
import {moveAnimationSelector} from '../dist/move-animation-selector.js';
import {hasEmeraldMoveDemoMenu,hasFireRedMoveDemoMenu} from '../dist/move-animation-preview.js';
import {emeraldMoveDemoRoute,fireRedMoveDemoRoute} from '../dist/move-animation-demo-route.js';
import {GBA_KEYS} from '../dist/playtest-core.js';

const emerald='a9dec84dfe7f62ab2220bafaef7479da0929d066ece16a6885f6226db19085af';
const fireRed='3d0c79f1627022e18765766f6cb5ea067f6b5bf7dca115552189ad65a5c3a8ac';
test('Native demo only appears for the exact Emerald and FireRed sources and exercised move slots',()=>{
 for(const id of [10,33]){
  assert.equal(supportsNativeMovePreview(emerald,id),true);
  assert.match(moveAnimationSelector(emerald,id,85),/type="button" data-preview-play/);
  assert.match(moveAnimationSelector(emerald,id,85),/role="status"/);
  assert.match(moveAnimationSelector(fireRed,id,85),/data-game="FireRed".*data-preview-play/);
  assert.equal(supportsNativeMovePreview('78d310d557ceebc593bd393acc52d1b19a8f023fec40bc200e6063880d8531fc',id),false);
 }
 assert.equal(moveAnimationSelector(emerald,99), '');
});
test('Native preview does not modify an unverified input or guess unsupported slots', async()=>{
 const input=new Uint8Array(0x1000000);
 await assert.rejects(emeraldMovePreviewROM(input,999,{}),/No native preview/);
 await assert.rejects(emeraldMovePreviewROM(input,10,{animationDonor:85}),/verified original/);
 await assert.rejects(fireRedMovePreviewROM(input,10,{animationDonor:85}),/verified original/);
 assert.equal(input.some(Boolean),false);
});
test('The offline demo contains only bounded GBA input and validates the target screen',()=>{
 for(const [route,total,menu] of [[emeraldMoveDemoRoute,28533,hasEmeraldMoveDemoMenu],
                               [fireRedMoveDemoRoute,23876,hasFireRedMoveDemoMenu]]){
 let frames=0;
 for(const [key,hold,wait,reps] of route){
  assert.ok(key in GBA_KEYS||key==='');
  assert.ok([hold,wait,reps].every(Number.isSafeInteger));
  assert.ok(hold>=0&&wait>=0&&reps>0);
  frames+=(hold+wait)*reps;
 }
 assert.equal(frames,total);
 assert.equal(menu({width:240,height:160,pixels:new Uint8Array(240*160*4)}),false);
 assert.equal(menu({width:0,height:0}),false);
 }
});
