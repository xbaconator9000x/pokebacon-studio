import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {sourceBytes} from '../dist/source-archive.js';import {nativeIntroFromFiles,validateNativeIntro,applyNativeIntro,inspectNativeIntro,NATIVE_INTRO_MAX} from '../dist/source-native-intro.js';
import {nativeIntroFromFiles as legacyPack,NATIVE_INTRO_MAX as LEGACY_MAX} from '../dist/source-native-intro-prefix.js';
const manifest={version:1,assets:[{id:'Dot',kind:'obj',width:8,height:8,tiles:'dot.4bpp',pal:'dot.gbapal'},{id:'Backdrop',kind:'bg',width:240,height:160,tiles:'bg.4bpp',pal:'bg.gbapal',map:'bg.map'}],frames:[{bars:true,ops:[['Backdrop',0,0,0],['Dot',-2,32,1]]},{bars:false,ops:[['Dot',239,159,0]]}]};
const fixture=(m=manifest)=>new Map([['storyboard.json',sourceBytes(JSON.stringify(m))],['dot.4bpp',new Uint8Array(32)],['dot.gbapal',new Uint8Array(32)],['bg.4bpp',new Uint8Array(32)],['bg.gbapal',new Uint8Array(32)],['bg.map',new Uint8Array(2048)]]);
test('generic native storyboard validates and ignores unrelated package files',()=>{
 const raw=fixture(),p=nativeIntroFromFiles(raw,2,'Practice');assert.equal(p.version,2);assert.equal(p.frames.length,2);assert.equal(p.assets.length,2);assert.deepEqual(p.frames[0].ops[1],['Dot',-2,32,1]);assert.doesNotThrow(()=>validateNativeIntro({nativeIntro:p}));raw.set('track.wav',new Uint8Array([1]));raw.set('readme.js',new Uint8Array([1]));assert.deepEqual(nativeIntroFromFiles(raw,2,'Practice'),p);
});
test('explicit frame count refuses overflow, malformed and unsafe operations',()=>{
 assert.equal(NATIVE_INTRO_MAX,540);
 assert.throws(()=>nativeIntroFromFiles(fixture(),3),/shorter/);
 assert.throws(()=>nativeIntroFromFiles(fixture(),541),/1–540/);
 const bad=structuredClone(manifest);bad.frames[0].ops[0][3]=1;assert.throws(()=>nativeIntroFromFiles(fixture(bad),1),/position or flip/);
 const unsafe=structuredClone(manifest);unsafe.assets[0].tiles='../external';assert.throws(()=>nativeIntroFromFiles(fixture(unsafe),1),/unsafe/);
 const missing=structuredClone(manifest);missing.frames[0].ops[1][0]='NoSuchAsset';assert.throws(()=>nativeIntroFromFiles(fixture(missing),1),/Unknown/);
});
test('4bpp hardware asset and per-frame resource constraints are checked',()=>{
 const raw=fixture();raw.get('bg.map')[0]=1;assert.throws(()=>nativeIntroFromFiles(raw,1),/unavailable tile/);
 const obj=fixture();obj.set('dot.4bpp',new Uint8Array(16));assert.throws(()=>nativeIntroFromFiles(obj,1),/hardware sprite/);
 const interleaved=structuredClone(manifest);interleaved.frames[0].ops=[['Dot',30,32,0],['Backdrop',0,0,0],['Dot',40,32,0]];assert.throws(()=>nativeIntroFromFiles(fixture(interleaved),1),/foreground background/);
 const many=structuredClone(manifest);many.assets[0].width=64;many.assets[0].height=64;many.frames[0].ops=Array.from({length:9},()=>['Dot',30,40,0]);const crowded=fixture(many);crowded.set('dot.4bpp',new Uint8Array(2048));assert.throws(()=>nativeIntroFromFiles(crowded,1),/scanline budget/);
});
test('v2 supports clipped foreground, repeated scrolling BG and authored matte colors',()=>{
 const m=structuredClone(manifest);m.version=2;m.assets[1].width=256;m.assets[1].height=256;m.assets.push({...m.assets[1],id:'Cloud'});m.frames[0]={bars:true,matte:123,outside:456,ops:[['Backdrop',-123,0,0],['Backdrop',133,0,0],['Dot',0,32,0],['Cloud',-12,4,0]]};
 const p=nativeIntroFromFiles(fixture(m),1);assert.equal(p.frames[0].matte,123);assert.equal(p.frames[0].outside,456);assert.equal(p.frames[0].ops.length,4);
 const bad=structuredClone(m);bad.frames[0].ops[1][1]=132;assert.throws(()=>nativeIntroFromFiles(fixture(bad),1),/foreground background/);
 const overflow=structuredClone(m);overflow.frames[0].outside=65535;assert.throws(()=>nativeIntroFromFiles(fixture(overflow),1),/Invalid intro frame/);
});
test('existing R178 prefix setting remains valid without silently upgrading',()=>{
 const old=legacyPack(fixture(),1,'Legacy prefix');assert.equal(LEGACY_MAX,180);assert.equal(old.version,1);assert.doesNotThrow(()=>validateNativeIntro({nativeIntro:old}));
});
test('unsupported source fails closed only when explicit intro queued',()=>{
 const raw=fixture(),p=nativeIntroFromFiles(raw,1);assert.equal(inspectNativeIntro(raw,'pokeemerald'),null);assert.equal(applyNativeIntro(raw,raw,'pokeemerald',{}),raw);assert.throws(()=>applyNativeIntro(raw,raw,'pokeemerald',{nativeIntro:p}),/reviewed Heart & Soul/);
});
test('real source UI, validated export, and offline cache include both native intro generation versions',()=>{
 for(const [f,re] of [['source-ui.js',/sourceNativeIntroImport/],['source-ui.js',/Storyboard frames \(1–540\)/],['source-ui.js',/sourceAttachmentScopeCurrent\(api,scope\)/],['gba-source-project.js',/validateNativeIntro\(s\)/],['gba-source-project.js',/applyNativeIntro\(original,files,engine,s\)/],['sw.js',/'\.\/source-native-intro\.js'/],['sw.js',/'\.\/source-native-intro-prefix\.js'/]])assert.match(readFileSync(new URL('../dist/'+f,import.meta.url),'utf8'),re);
});
