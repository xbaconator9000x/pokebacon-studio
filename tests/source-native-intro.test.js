import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {sourceBytes} from '../dist/source-archive.js';import {nativeIntroFromFiles,validateNativeIntro,applyNativeIntro,inspectNativeIntro,NATIVE_INTRO_MAX} from '../dist/source-native-intro.js';
const manifest={version:1,assets:[{id:'Dot',kind:'obj',width:8,height:8,tiles:'dot.4bpp',pal:'dot.gbapal'},{id:'Backdrop',kind:'bg',width:240,height:160,tiles:'bg.4bpp',pal:'bg.gbapal',map:'bg.map'}],frames:[{bars:true,ops:[['Backdrop',0,0,0],['Dot',-2,32,1]]},{bars:false,ops:[['Dot',239,159,0]]}]};
const fixture=(m=manifest)=>new Map([['storyboard.json',sourceBytes(JSON.stringify(m))],['dot.4bpp',new Uint8Array(32)],['dot.gbapal',new Uint8Array(32)],['bg.4bpp',new Uint8Array(32)],['bg.gbapal',new Uint8Array(32)],['bg.map',new Uint8Array(2048)]]);
test('generic native storyboard prefix validates and ignores unrelated package files',()=>{
 const raw=fixture(),p=nativeIntroFromFiles(raw,2,'Practice');assert.equal(p.frames.length,2);assert.equal(p.assets.length,2);assert.deepEqual(p.frames[0].ops[1],['Dot',-2,32,1]);assert.doesNotThrow(()=>validateNativeIntro({nativeIntro:p}));raw.set('track.wav',new Uint8Array([1]));raw.set('readme.js',new Uint8Array([1]));assert.deepEqual(nativeIntroFromFiles(raw,2,'Practice'),p);
});
test('explicit prefix refuses unsupported counts, malformed and unsafe operations',()=>{
 assert.equal(NATIVE_INTRO_MAX,180);
 assert.throws(()=>nativeIntroFromFiles(fixture(),3),/shorter/);
 assert.throws(()=>nativeIntroFromFiles(fixture(),181),/1–180/);
 const bad=structuredClone(manifest);bad.frames[0].ops[0][1]=1;assert.throws(()=>nativeIntroFromFiles(fixture(bad),1),/fixed background/);
 const unsafe=structuredClone(manifest);unsafe.assets[0].tiles='../external';assert.throws(()=>nativeIntroFromFiles(fixture(unsafe),1),/unsafe/);
 const missing=structuredClone(manifest);missing.frames[0].ops[1][0]='NoSuchAsset';assert.throws(()=>nativeIntroFromFiles(fixture(missing),1),/Unknown/);
});
test('4bpp BG/OBJ asset constraints checked and no mid-frame BG overlays',()=>{
 const raw=fixture();raw.get('bg.map')[0]=1;assert.throws(()=>nativeIntroFromFiles(raw,1),/unavailable tile/);
 const obj=fixture();obj.set('dot.4bpp',new Uint8Array(16));assert.throws(()=>nativeIntroFromFiles(obj,1),/hardware sprite/);
 const reversed=structuredClone(manifest);reversed.frames[0].ops.reverse();assert.throws(()=>nativeIntroFromFiles(fixture(reversed),1),/fixed background/);
 const many=structuredClone(manifest);many.assets[0].width=64;many.assets[0].height=64;many.frames[0].ops=Array.from({length:9},()=>['Dot',30,40,0]);const crowded=fixture(many);crowded.set('dot.4bpp',new Uint8Array(2048));assert.throws(()=>nativeIntroFromFiles(crowded,1),/scanline budget/);
});
test('unsupported source fails closed only when an explicit intro prefix is queued',()=>{
 const raw=fixture(),p=nativeIntroFromFiles(raw,1);assert.equal(inspectNativeIntro(raw,'pokeemerald'),null);assert.equal(applyNativeIntro(raw,raw,'pokeemerald',{}),raw);assert.throws(()=>applyNativeIntro(raw,raw,'pokeemerald',{nativeIntro:p}),/reviewed Heart & Soul/);
});
test('real source UI, validated export, and offline cache include native intro module',()=>{
 for(const [f,re] of [['source-ui.js',/sourceNativeIntroImport/],['source-ui.js',/sourceAttachmentScopeCurrent\(api,scope\)/],['gba-source-project.js',/validateNativeIntro\(s\)/],['gba-source-project.js',/applyNativeIntro\(original,files,engine,s\)/],['sw.js',/'\.\/source-native-intro\.js'/]])assert.match(readFileSync(new URL('../dist/'+f,import.meta.url),'utf8'),re);
});
