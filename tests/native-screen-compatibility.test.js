import test from 'node:test';
import assert from 'node:assert/strict';
import {nativeScreenCompatibilityNotices,inspectNativeTitle,inspectNativeTitleSound,extractNativeTitleGraphics,replaceNativeTitleBackgroundRGBA,nativeTitleFromFiles,renderNativeTitleBlock} from '../dist/source-native-title.js';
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

test('8bpp background conversion preserves portrait data, tiles and hardware limits',()=>{
 const blank=n=>'00'.repeat(n);
 const pack={version:2,label:'Test',portraitY:50,bg:blank(64),map:blank(2048),bgPal:blank(512),objPal:blank(32),frames:Array.from({length:3},()=>[2048,2048,256,256,256,256].map(blank))};
 const entries=extractNativeTitleGraphics(new Map([['src/title_screen.c',enc(renderNativeTitleBlock(pack))]]),'pokeemerald');
 const rgba=new Uint8ClampedArray(240*160*4).fill(255);
 rgba.set([0,0,0,255],0);rgba.set([0,0,0,255],15*4); // two tiles related by horizontal flip
 const out=replaceNativeTitleBackgroundRGBA(entries,rgba,240,160);
 const checked=nativeTitleFromFiles(out,'Test');
 assert.equal(out.get('Title.8bpp').length,128);
 assert.equal(new DataView(out.get('Title.map').buffer).getUint16(2,true),1025);
 assert.deepEqual(checked.frames,pack.frames);assert.equal(checked.objPal,pack.objPal);
 assert.equal(checked.portraitY,50);assert.equal(entries.get('Title.8bpp').length,64);
 assert.throws(()=>replaceNativeTitleBackgroundRGBA(entries,rgba,239,160),/240/);
 rgba[3]=50;assert.throws(()=>replaceNativeTitleBackgroundRGBA(entries,rgba,240,160),/transparency/);
 rgba.fill(255);for(let i=0;i<256;i++)rgba.set([(i&31)*8,(i>>5)*8,0,255],i*4);
 assert.throws(()=>replaceNativeTitleBackgroundRGBA(entries,rgba,240,160),/256 BGR555/);
});

