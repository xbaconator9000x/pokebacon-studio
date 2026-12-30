import test from 'node:test';
import assert from 'node:assert/strict';
import {nativeScreenCompatibilityNotices,inspectNativeTitle,inspectNativeTitleSound,extractNativeTitleGraphics,nativeTitleFromFiles,renderNativeTitleBlock} from '../dist/source-native-title.js';
import {inspectNativeIntro} from '../dist/source-native-intro.js';
const enc=s=>new TextEncoder().encode(s);
const files=new Map([
 ['src/title_screen.c',enc('/* POKEBACON_NATIVE_TITLE_BEGIN */\ncustom code\n/* POKEBACON_NATIVE_TITLE_END */\n')],
 ['src/intro_hns.c',enc('/* POKEBACON_NATIVE_INTRO_V2_BEGIN */\ncustom code\n/* POKEBACON_NATIVE_INTRO_V2_END */\n')],
 ['include/constants/global.h',enc('#elif defined(POKEMON_HNS)\n#define GAME_VERSION (VERSION_EMERALD)\n#define IS_FRLG 0\n#define IS_HNS 1')],
 ['Makefile',enc('POKEMON_HNS')]
]);
test('custom unrecognised blocks are reported without permitting replacement',()=>{
 const opening=inspectNativeIntro(files,'pokeemerald'),title=inspectNativeTitle(files,'pokeemerald'),cry=inspectNativeTitleSound(files,'pokeemerald');
 assert.equal(opening,null);assert.equal(title,null);assert.equal(cry,null);
 const before=Array.from(files,([k,v])=>[k,Array.from(v)]);
 const notices=nativeScreenCompatibilityNotices(files,'pokeemerald',{opening,title,cry});
 assert.equal(notices.length,3);assert.match(notices[0],/opening is not recognised/);assert.match(notices[1],/title is not recognised/);assert.match(notices[2],/cry editing is locked/);
 assert.deepEqual(Array.from(files,([k,v])=>[k,Array.from(v)]),before);
});
test('no notices for recognised controls, unrelated engines or missing custom blocks',()=>{
 assert.deepEqual(nativeScreenCompatibilityNotices(files,'pokeemerald',{opening:{},title:{},cry:{}}),[]);
 assert.deepEqual(nativeScreenCompatibilityNotices(files,'pokefirered',{}),[]);
 assert.deepEqual(nativeScreenCompatibilityNotices(new Map(),'pokeemerald',{}),[]);
});

test('read-only graphics export round trips even with an unrecognised runtime',async()=>{
 const blank=n=>'00'.repeat(n);
 const pack={version:2,label:'Test',portraitY:50,bg:blank(64),map:blank(2048),bgPal:blank(512),objPal:blank(32),frames:Array.from({length:3},()=>[2048,2048,256,256,256,256].map(blank))};
 const title=renderNativeTitleBlock(pack).replace('static u16 sPBTitleTimer;','static u16 sPBTitleTimer;\n/* custom runtime */');
 const source=enc(title);
 const input=new Map([['src/title_screen.c',source]]);
 const before=Array.from(source),entries=extractNativeTitleGraphics(input,'pokeemerald');
 assert.equal(entries.size,23);
 assert.deepEqual(nativeTitleFromFiles(entries,'Test'),pack);
 assert.equal(inspectNativeTitle(input,'pokeemerald'),null);
 assert.deepEqual(Array.from(source),before);
 assert.equal(extractNativeTitleGraphics(files,'pokeemerald'),null);
});
