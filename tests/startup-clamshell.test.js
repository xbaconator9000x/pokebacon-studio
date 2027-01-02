import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import test from 'node:test';
import {normaliseIntroStyle, makeReleaseSamples, pickRandomIntroStyle, decodeGroudonCry, GROUDON_CRY_FRAMES, makeYawnSamples, SNORLAX_YAWN_FRAMES, INTRO_STYLES} from '../dist/startup-intro.js';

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

test('Android static PCM is exactly the original sample rendered at 48kHz and 90 percent gain',()=>{
 const data=makeReleaseSamples(48000),native=fs.readFileSync('dist/assets/startup-release.pcm');
 assert.equal(native.length,data.length*2);
 for(let i=0;i<data.length;i++)assert.equal(native.readInt16LE(i*2),Math.round(Math.max(-1,Math.min(1,data[i]*.9))*32767)||0);
 const apk=fs.readFileSync('android/src/dev/pokebacon/studio/StartupSound.java','utf8');
 assert.ok(apk.includes('FRAMES=18240')&&apk.includes('RATE=48000'));
});

test('random selects a real launcher skin without immediately repeating',()=>{
 const ids=Object.keys(INTRO_STYLES).filter(v=>v!=='off'&&v!=='random');
 assert.equal(ids.length,21);
 for(const last of ids)for(let i=0;i<40;i++){const chosen=pickRandomIntroStyle(last,()=>i/40);assert.ok(ids.includes(chosen));assert.notEqual(chosen,last);}
 assert.equal(normaliseIntroStyle('dusk'),'ultra');assert.equal(normaliseIntroStyle('dusk-ball'),'dusk-ball');assert.equal(normaliseIntroStyle('random'),'random');
});
test('Groudon uses the exact reviewed 48 kHz cry asset in web and Android',()=>{
 const pcm=fs.readFileSync('dist/assets/startup-groudon.pcm');
 assert.equal(GROUDON_CRY_FRAMES,83817);assert.equal(pcm.length,GROUDON_CRY_FRAMES*2);
 assert.equal(createHash('sha256').update(pcm).digest('hex'),'c59761080dd2666497250385b7218a5c9e6b66bf699797935bb710f1394897ec');
 const decoded=decodeGroudonCry(pcm.buffer.slice(pcm.byteOffset,pcm.byteOffset+pcm.byteLength));
 assert.ok(decoded);assert.ok(decoded.some(v=>Math.abs(v)>.3));assert.ok(decoded.every(Number.isFinite));
 for(let i=0;i<decoded.length;i++)assert.equal(decoded[i],pcm.readInt16LE(i*2)/32768);
 assert.equal(decodeGroudonCry(new ArrayBuffer(2)),null);
 assert.ok(fs.readFileSync('android/src/dev/pokebacon/studio/StartupSound.java','utf8').includes('groudon?83817:FRAMES'));
});

test('Snorlax original yawn is deterministic, safe and byte-identical to native PCM',()=>{
 assert.equal(normaliseIntroStyle('snorlax'),'snorlax');assert.equal(SNORLAX_YAWN_FRAMES,46080);
 const pcm=fs.readFileSync('dist/assets/startup-snorlax-yawn.pcm'),data=makeYawnSamples(48000);
 assert.equal(pcm.length,SNORLAX_YAWN_FRAMES*2);
 for(const rate of [44100,48000]){const x=makeYawnSamples(rate);assert.equal(x.length,Math.ceil(rate*.96));assert.deepEqual(x,makeYawnSamples(rate));assert.ok(x.every(Number.isFinite));assert.ok(x.reduce((m,v)=>Math.max(m,Math.abs(v)),0)>.2);assert.ok(x.reduce((m,v)=>Math.max(m,Math.abs(v)),0)<.99);assert.ok(Math.abs(x.at(-1))<.02);}
 for(let i=0;i<data.length;i++)assert.equal(pcm.readInt16LE(i*2),Math.round(Math.max(-1,Math.min(1,data[i]*.9))*32767)||0);
 const main=fs.readFileSync('android/src/dev/pokebacon/studio/MainActivity.java','utf8');assert.ok(main.includes('assets/startup-snorlax-yawn.pcm",46080,"PBStartupSnorlax"')&&main.includes('playStartupSnorlaxSound')&&main.includes('StartupSound snorlax=snorlaxSound;if(snorlax!=null)snorlax.stop()')&&main.includes('StartupSound snorlax=snorlaxSound;if(snorlax!=null)snorlax.release()'));
 assert.ok(main.includes('prepareStartupSnorlaxSound')&&main.includes('io.execute(()->{try{ensureSnorlaxSound();}'));assert.ok(!main.slice(main.indexOf('void onCreate'),main.indexOf('FrameLayout root =')).includes('snorlaxSound=new StartupSound'));
});
