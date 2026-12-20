import test from 'node:test';
import assert from 'node:assert/strict';
import {emeraldMovePreviewROM,fireRedMovePreviewROM,leafGreenMovePreviewROM,rubyMovePreviewROM,supportsNativeMovePreview} from '../dist/move-animation-reuse.js';
import {moveAnimationSelector} from '../dist/move-animation-selector.js';
import {hasEmeraldMoveDemoMenu,hasFireRedMoveDemoMenu,hasRubyMoveDemoMenu} from '../dist/move-animation-preview.js';
import {emeraldMoveDemoRoute,fireRedMoveDemoRoute,rubyMoveDemoRoute} from '../dist/move-animation-demo-route.js';
import {GBA_KEYS} from '../dist/playtest-core.js';

const emerald='a9dec84dfe7f62ab2220bafaef7479da0929d066ece16a6885f6226db19085af';
const fireRed='3d0c79f1627022e18765766f6cb5ea067f6b5bf7dca115552189ad65a5c3a8ac';
const leafGreen='78d310d557ceebc593bd393acc52d1b19a8f023fec40bc200e6063880d8531fc';
const ruby='53d591215de2cab847d14fbcf8c516f0128cfa8556f1236065e0535aa5936d4e';
test('Native demo only appears for the exact verified sources and exercised move slots',()=>{
 for(const id of [10,33]){
  assert.equal(supportsNativeMovePreview(emerald,id),true);
  assert.match(moveAnimationSelector(emerald,id,85),/type="button" data-preview-play/);
  assert.match(moveAnimationSelector(emerald,id,85),/role="status"/);
  assert.match(moveAnimationSelector(fireRed,id,85),/data-game="FireRed".*data-preview-play/);
  assert.equal(supportsNativeMovePreview(leafGreen,id),id===10);
  assert.equal(supportsNativeMovePreview(ruby,id),id===10);
 }
 assert.equal(moveAnimationSelector(emerald,99), '');
 assert.match(moveAnimationSelector(leafGreen,10,85),/data-game="LeafGreen".*data-preview-play/);
 assert.equal(moveAnimationSelector(leafGreen,33),'');
 assert.match(moveAnimationSelector(ruby,10,85),/data-game="Ruby".*data-preview-play/);
 assert.equal(moveAnimationSelector(ruby,33),'');
});
test('Native preview does not modify an unverified input or guess unsupported slots', async()=>{
 const input=new Uint8Array(0x1000000);
 await assert.rejects(emeraldMovePreviewROM(input,999,{}),/No native preview/);
 await assert.rejects(emeraldMovePreviewROM(input,10,{animationDonor:85}),/verified original/);
 await assert.rejects(fireRedMovePreviewROM(input,10,{animationDonor:85}),/verified original/);
 await assert.rejects(leafGreenMovePreviewROM(input,10,{}),/verified original/);
 await assert.rejects(rubyMovePreviewROM(input,10,{}),/verified original/);
 assert.equal(input.some(Boolean),false);
});
test('The offline demo contains only bounded GBA input and validates the target screen',()=>{
 for(const [route,total,menu] of [[emeraldMoveDemoRoute,28533,hasEmeraldMoveDemoMenu],
                               [fireRedMoveDemoRoute,23876,hasFireRedMoveDemoMenu],
                               [rubyMoveDemoRoute,30992,hasRubyMoveDemoMenu]]){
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

test('move editors explain unavailable previews without offering unsupported controls',async()=>{
 const {moveAnimationAvailability}=await import('../dist/move-animation-selector.js');
 const split=[
  ['Sapphire','c36c1b899503e8823ee7eb607eea583adcef7ea92ff804838b193c227f2c6657']
 ];
 for(const [game,digest] of split){
  assert.match(moveAnimationAvailability(digest,10),new RegExp(game+'.*exported ROM'));
  assert.match(moveAnimationSelector(digest,10),/Battle animation/);
  assert.doesNotMatch(moveAnimationSelector(digest,10),/data-preview-play/);
  assert.match(moveAnimationAvailability(digest,33),/existing animation stays unchanged/);
  assert.equal(moveAnimationSelector(digest,33),'');
 }
 assert.equal(moveAnimationAvailability(ruby,10),'');
 assert.match(moveAnimationAvailability(ruby,33),/existing animation stays unchanged/);
 for(const digest of [emerald,fireRed])
  for(const id of [10,33])assert.equal(moveAnimationAvailability(digest,id),'');
 assert.match(moveAnimationAvailability('<img src=x>',10),/no verified animation editor or preview/);
 assert.doesNotMatch(moveAnimationAvailability('<img src=x>',10),/<img/);
 assert.equal(moveAnimationAvailability('unknown',99),'');
});
