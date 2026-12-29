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

test('8bpp storyboard reserves matte and refuses a mixed BG layer; existing cry cue is explicit and bounded',()=>{
 const m=structuredClone(manifest);m.version=2;m.assets[1].bpp=8;m.cue={frame:1,species:'SPECIES_EXAMPLE'};
 const build=()=>{const r=fixture(m);r.set('bg.4bpp',new Uint8Array(128));r.set('bg.gbapal',new Uint8Array(512));r.get('bg.4bpp')[64]=199;r.get('bg.map')[0]=1;return r;};
 const p=nativeIntroFromFiles(build(),2);assert.equal(p.assets[0].bpp,8);assert.deepEqual(p.cue,m.cue);
 assert.equal(nativeIntroFromFiles(build(),1).cue,undefined);
 const b=build();b.get('bg.4bpp')[64]=241;assert.throws(()=>nativeIntroFromFiles(b,2),/reserves index 241/);
 m.assets.push({...m.assets[1],id:'Foreground'});m.frames[0].ops.push(['Foreground',0,0,0]);assert.throws(()=>nativeIntroFromFiles(build(),2),/only BG layer/);
 m.frames[0].ops.pop();m.cue.species='SPECIES_X;system';assert.throws(()=>nativeIntroFromFiles(build(),2),/Invalid optional existing cry cue/);
});

test('explicit native opening/logo music cues preserve graphics-only compatibility and reject invalid slots',()=>{
 const m=structuredClone(manifest);m.musicCue={frame:1,slot:'MUS_HG_INTRO'};m.logoCue={frame:0,slot:'MUS_RG_GAME_FREAK'};
 const p=nativeIntroFromFiles(fixture(m),2);assert.deepEqual(p.musicCue,m.musicCue);assert.deepEqual(p.logoCue,m.logoCue);
 const prefix=nativeIntroFromFiles(fixture(m),1);assert.equal(prefix.musicCue,undefined);assert.deepEqual(prefix.logoCue,m.logoCue);
 m.logoCue.frame=1;assert.throws(()=>nativeIntroFromFiles(fixture(m),2),/Invalid logo music cue/);
 m.logoCue.frame=0;m.musicCue.slot='MUS_HG_TITLE';assert.throws(()=>nativeIntroFromFiles(fixture(m),2),/Invalid opening music cue/);
});
test('native timed song requires actual reviewed source/slot and export after music bindings',async()=>{
 const {validateNativeIntroMusic}=await import('../dist/source-native-intro.js');
 assert.doesNotThrow(()=>validateNativeIntroMusic(new Map(),'pokeemerald',{}));
 assert.throws(()=>validateNativeIntroMusic(new Map(),'pokeemerald',{nativeIntro:{musicCue:{frame:0,slot:'MUS_HG_INTRO'}}}),/reviewed H&S song constants/);
 const exportCode=readFileSync(new URL('../dist/gba-source-project.js',import.meta.url),'utf8');
 assert.match(exportCode,/validateNativeIntroMusic\(files,engine,s\)/);assert(exportCode.indexOf('installSourceMusic(files,engine')<exportCode.indexOf('validateNativeIntroMusic(files,engine,s)'));
});

test('native title descent cue and distinct declared WAV are bounded, no concurrent species cry',async()=>{
 const {validateNativeIntroMusic}=await import('../dist/source-native-intro.js');
 const {writeWAV}=await import('../dist/pcm-sample.js');const m=structuredClone(manifest);m.frames=Array.from({length:5},()=>structuredClone(manifest.frames[0]));m.musicCue={frame:0,slot:'MUS_HG_INTRO'};m.titleCue={frame:2,slot:'MUS_HG_TITLE'};m.voiceCue={frame:3,file:'voice.wav'};
 const f=fixture(m);const pcm=Uint8Array.from([0,5,254,8,0]);f.set('voice.wav',writeWAV({rate:10512,pcm}));const p=nativeIntroFromFiles(f,5);assert.equal(p.voiceCue.rate,10512);assert.equal(p.voiceCue.pcm,'0005fe0800');assert.deepEqual(p.titleCue,m.titleCue);
 const prefix=nativeIntroFromFiles(f,2);assert.equal(prefix.titleCue,undefined);assert.equal(prefix.voiceCue,undefined);
 const bad=(value)=>{const x=fixture(value);x.set('voice.wav',f.get('voice.wav'));return x};let x=structuredClone(m);x.voiceCue.file='../voice.wav';assert.throws(()=>nativeIntroFromFiles(bad(x),5),/safe WAV/);
 x=structuredClone(m);x.voiceCue.frame=2;assert.throws(()=>nativeIntroFromFiles(bad(x),5),/after title music/);
 x=structuredClone(m);x.cue={frame:3,species:'SPECIES_EXAMPLE'};assert.throws(()=>nativeIntroFromFiles(bad(x),5),/no concurrent species cry/);
 x=structuredClone(m);x.titleCue.slot='MUS_TITLE';assert.throws(()=>nativeIntroFromFiles(bad(x),5),/Invalid title music cue/);
 assert.throws(()=>validateNativeIntroMusic(new Map(),'pokeemerald',{nativeIntro:{titleCue:{frame:2,slot:'MUS_HG_TITLE'}}}),/compatible title graphics pack/);
});

test('pre-title voice/effects must finish before title music; older post-title cue still allowed',async()=>{
 const {writeWAV}=await import('../dist/pcm-sample.js');
 const m=structuredClone(manifest);m.frames=Array.from({length:20},()=>structuredClone(manifest.frames[0]));m.musicCue={frame:0,slot:'MUS_HG_INTRO'};m.titleCue={frame:15,slot:'MUS_HG_TITLE'};m.voiceCue={frame:3,file:'voice.wav'};
 const f=fixture(m);f.set('voice.wav',writeWAV({rate:10512,pcm:new Uint8Array(5000)}));assert.equal(nativeIntroFromFiles(f,20).voiceCue.frame,3);
 m.titleCue.frame=12;const bad=fixture(m);bad.set('voice.wav',f.get('voice.wav'));assert.throws(()=>nativeIntroFromFiles(bad,20),/non-overlap/);
});

test('orphan or altered seamless VBlank source marker fails closed at whole-project export validation',async()=>{
 const {validateNativeIntroMusic}=await import('../dist/source-native-intro.js');
 assert.throws(()=>validateNativeIntroMusic(new Map([['src/intro_hns.c',sourceBytes('extern void PBPrepareNativeTitleHandoff(void);')]]),'pokeemerald',{}),/both matching opening and title/);
 assert.throws(()=>validateNativeIntroMusic(new Map([['src/title_screen.c',sourceBytes('/* POKEBACON_TITLE_VBLANK_HANDOFF */')]]),'pokeemerald',{}),/both matching opening and title/);
});
