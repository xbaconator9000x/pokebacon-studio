import test from 'node:test';import assert from 'node:assert/strict';
import {blackoutLoss,blackoutExamples,describeBlackout,parseBlackoutPercent,BADGE_MULTIPLIERS} from '../dist/economy-rules.js';
test('native, none and fixed rules match the verified native test values',()=>{
 assert.equal(3001-blackoutLoss(50,{wallet:3001,level:1,badges:0}),1501-1);
 assert.equal(3001-blackoutLoss(17,{wallet:3001,level:1,badges:0}),2490);
 assert.equal(blackoutLoss(0,{wallet:3001,level:9,badges:3}),0);
});
test('FireRed-style rule counts level, four times, badge amount, capped at the wallet',()=>{
 assert.deepEqual(BADGE_MULTIPLIERS,[2,4,6,9,12,16,20,25,30]);
 assert.equal(blackoutLoss(101,{wallet:3001,level:5,badges:0}),40);
 assert.equal(12345-blackoutLoss(101,{wallet:12345,level:60,badges:8}),5145);
 assert.equal(blackoutLoss(101,{wallet:10,level:100,badges:8}),10);
});
test('examples include zero-penalty and descriptions are plain',()=>{
 assert.ok(blackoutExamples(0).every(e=>e.loss===0&&e.left===e.wallet));
 assert.equal(blackoutExamples(101).length,3);
 assert.match(describeBlackout(25),/25%/);
});
test('invalid input explains what to fix',()=>{
 assert.equal(parseBlackoutPercent('25').value,25);
 for(const bad of['','abc','12.5','-3','101','1e2'])assert.equal(parseBlackoutPercent(bad).ok,false,bad);
 assert.match(parseBlackoutPercent('150').message,/more than 100/);
 assert.throws(()=>blackoutLoss(102,{wallet:1,level:1,badges:0}),/Choose/);
});
