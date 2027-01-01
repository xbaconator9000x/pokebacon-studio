import assert from 'node:assert/strict';
import test from 'node:test';
import {normaliseIntroStyle, makeReleaseSamples} from '../dist/startup-intro.js';

test('clamshell preserves disabled preference and migrates legacy themes',()=>{
  assert.equal(normaliseIntroStyle('off'),'off');
  assert.equal(normaliseIntroStyle('classic'),'classic');
  assert.equal(normaliseIntroStyle('emerald'),'great');
  assert.equal(normaliseIntroStyle('dusk'),'ultra');
  assert.equal(normaliseIntroStyle('great'),'great');
  assert.equal(normaliseIntroStyle('ultra'),'ultra');
  for(const v of [null,undefined,'unknown','constructor','__proto__']) assert.equal(normaliseIntroStyle(v),'off');
});
test('release sample has deterministic non-silent sound at 44.1/48 kHz and safe envelope',()=>{
  for(const rate of [44100,48000]){
    const data=makeReleaseSamples(rate);
    assert.equal(data.length,Math.ceil(rate*.38));
    assert.deepEqual(data,makeReleaseSamples(rate));
    let peak=0, energy=0, tail=0;
    for(let i=0;i<data.length;i++){
      assert.ok(Number.isFinite(data[i]));peak=Math.max(peak,Math.abs(data[i]));energy+=data[i]**2;
      if(i>rate*.34)tail=Math.max(tail,Math.abs(data[i]));
    }
    assert.ok(peak>.12&&peak<.99);
    assert.ok(Math.sqrt(energy/data.length)>.015);
    assert.ok(tail<.02);
  }
});
