import test from 'node:test';
import assert from 'node:assert/strict';
import {renderCry,encodeCryRecipe,decodeCryRecipe,validateCryRecipe,CRY_DEFAULTS} from '../dist/cry-workshop-dsp.js';
import {writeWAV,readWAV} from '../dist/pcm-sample.js';
import {validateCryEdits} from '../dist/cry-editor.js';
const rate=10512,source={rate,pcm:Uint8Array.from({length:rate},(_,i)=>Math.round(95*Math.sin(i*.23))&255)},hash='a'.repeat(64);
test('cry DSP neutral, reversible, source-preserving, native compatible',()=>{
 const before=source.pcm.slice(),neutral=renderCry(source,{}),reverse=renderCry(source,{reverse:true});
 assert.deepEqual(neutral.pcm,before);assert.deepEqual(reverse.pcm,before.slice().reverse());assert.deepEqual(source.pcm,before);
 const fast=renderCry(source,{speed:200}),high=renderCry(source,{pitch:12}),slow=renderCry(source,{speed:50});
 assert.equal(fast.pcm.length,rate/2);assert.deepEqual(fast.pcm,high.pcm);assert.equal(slow.pcm.length,rate*2);
 for(const r of [neutral,reverse,fast,slow])validateCryEdits({[hash]:{0:{rate:r.rate,pcm:[...r.pcm]}}});
 assert.deepEqual(readWAV(writeWAV(neutral)).pcm,before);
});
test('pitch bend, vibrato, filtering, envelope, drive, crush and echo alter actual PCM deterministically',()=>{
 const baseline=renderCry(source,{});
 const recipes=[{bend:7},{vibratoDepth:3,vibratoRate:8},{lowpass:6},{highpass:60},{attack:70,release:70},{drive:55},{crush:3},{echoMix:40,echoDelay:200,echoFeedback:30}];
 for(const recipe of recipes){const r=renderCry(source,recipe);assert.notDeepEqual(r.pcm,baseline.pcm);assert.deepEqual(r,renderCry(source,recipe));}
 const env=renderCry(source,{attack:70,release:70});assert.equal(env.pcm[0],0);assert.equal(env.pcm.at(-1),0);
 const echo=renderCry(source,{echoMix:40,echoDelay:200,echoFeedback:40});assert.equal(echo.pcm.length,rate+2*Math.round(rate*.2));
 assert(renderCry(source,{gain:200}).clipped>0);assert.equal(renderCry(source,{gain:100,normalize:true}).clipped,0);
});
test('reject unsupported inputs, oversized rate/length and strict preset formats',()=>{
 assert.throws(()=>renderCry(source,{speed:50,pitch:-12}),/native/);
 assert.throws(()=>renderCry({rate:32000,pcm:new Uint8Array(65536)},{echoMix:70,echoFeedback:70,echoDelay:400}),/native/);
 assert.throws(()=>renderCry(source,{pitch:99}),/range/);
 assert.throws(()=>renderCry({rate:0,pcm:source.pcm},{}),/source/);
 assert.throws(()=>validateCryRecipe({unrecognized:1}),/Invalid/);
 assert.throws(()=>decodeCryRecipe('{"format":"other","version":1}'),/Unsupported/);
 const p={...CRY_DEFAULTS,pitch:-3,vibratoDepth:2.5,reverse:true};
 assert.deepEqual(decodeCryRecipe(encodeCryRecipe(p)),p);
});
test('optional independent tempo changes pitch while preserving duration and tempo while approximately retaining pitch',()=>{
 const hz=200,tone={rate,pcm:Uint8Array.from({length:rate},(_,i)=>Math.round(80*Math.sin(2*Math.PI*hz*i/rate))&255)};
 const crosses=r=>{let count=0;for(let i=1;i<r.pcm.length;i++)if((r.pcm[i-1]<<24>>24)<=0&&(r.pcm[i]<<24>>24)>0)count++;return count/r.seconds;};
 const lifted=renderCry(tone,{independentTempo:true,pitch:12}),faster=renderCry(tone,{independentTempo:true,speed:160});
 assert.equal(lifted.pcm.length,rate);assert.equal(faster.pcm.length,Math.round(rate/1.6));assert(Math.abs(crosses(lifted)-400)<35,crosses(lifted));assert(Math.abs(crosses(faster)-200)<25,crosses(faster));
 assert.throws(()=>renderCry({rate,pcm:new Uint8Array(32)},{independentTempo:true,pitch:12}),/24 ms/);
 assert.deepEqual(renderCry(tone,{independentTempo:true}).pcm,tone.pcm);
});
