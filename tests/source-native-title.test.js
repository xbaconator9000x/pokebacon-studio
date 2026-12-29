import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeTitleFromFiles,validateNativeTitle,inspectNativeTitle,applyNativeTitle} from '../dist/source-native-title.js';
const files=()=>new Map([['Title.4bpp',new Uint8Array(32)],['Title.map',new Uint8Array(2048)],['Title.gbapal',new Uint8Array(32)],['Portrait.gbapal',new Uint8Array(32)],...Array.from({length:3},(_,f)=>Array.from({length:6},(_,i)=>['Frame'+f+'-'+i+'.4bpp',new Uint8Array(i<2?2048:256)])).flat()]);
test('native title generic graphics pack has exactly the expected binary layout',()=>{
 const p=nativeTitleFromFiles(files(),'Any title');assert.equal(p.label,'Any title');assert.equal(p.frames.length,3);assert.equal(p.frames[0].length,6);assert.equal(p.frames[0][0].length,4096);assert.equal(p.frames[0][2].length,512);assert.doesNotThrow(()=>validateNativeTitle({nativeTitle:p}));
});
test('invalid tile references, nonblank tile zero and invalid palettes refuse import',()=>{
 const bad=files();bad.get('Title.map')[0]=1;assert.throws(()=>nativeTitleFromFiles(bad),/references/);
 const nonblank=files();nonblank.get('Title.4bpp')[0]=1;assert.throws(()=>nativeTitleFromFiles(nonblank),/blank first tile/);
 const palette=files();palette.get('Portrait.gbapal')[1]=128;assert.throws(()=>nativeTitleFromFiles(palette),/BGR555/);
 const missing=files();missing.delete('Frame2-5.4bpp');assert.throws(()=>nativeTitleFromFiles(missing),/Missing title pack file/);
 const wrong=files();wrong.set('Frame0-0.4bpp',new Uint8Array(32));assert.throws(()=>nativeTitleFromFiles(wrong),/Invalid title pack bytes/);
});
test('unrelated archive content ignored, no script, audio or extra file persisted',()=>{
 const raw=files();const expected=nativeTitleFromFiles(raw);raw.set('intro.js',new Uint8Array([1]));raw.set('track.wav',new Uint8Array([1]));assert.deepEqual(nativeTitleFromFiles(raw),expected);
});
test('invalid source profile is rejected only if explicit title queued',()=>{
 const raw=files(),p=nativeTitleFromFiles(raw);
 assert.equal(inspectNativeTitle(raw,'pokeemerald'),null);
 assert.equal(applyNativeTitle(raw,raw,'pokeemerald',{}),raw);
 assert.throws(()=>applyNativeTitle(raw,raw,'pokeemerald',{nativeTitle:p}),/reviewed Heart & Soul/);
});
test('native title included in real UI, source export, validation and offline cache',()=>{
 for(const [file,pattern] of [['source-ui.js',/sourceNativeTitleImport/],['source-ui.js',/sourceAttachmentScopeCurrent\(api,scope\)/],['gba-source-project.js',/validateNativeTitle\(s\)/],['gba-source-project.js',/applyNativeTitle\(original,files,engine,s\)/],['sw.js',/'\.\/source-native-title\.js'/]])assert.match(readFileSync(new URL('../dist/'+file,import.meta.url),'utf8'),pattern);
});

test('title cry layer touches only native accepted A/Start confirmation and waits for fade plus cry',async()=>{
 const {titleSoundLayerBlock,transformTitleSound,stripTitleSound}=await import('../dist/source-native-title.js');
 const a='static void UpdateLegendaryMarkingColor(u8);\n';
 const start='    if (JOY_NEW(A_BUTTON) || JOY_NEW(START_BUTTON))\n    {\n        FadeOutBGM(4);\n        BeginNormalPaletteFade(PALETTES_ALL, 0, 0, 16, RGB_WHITEALPHA);\n        SetMainCallback2(CB2_GoToMainMenu);\n    }';
 const finish='static void CB2_GoToMainMenu(void)\n{\n    if (!UpdatePaletteFade())\n        SetMainCallback2(CB2_InitMainMenu);\n}';
 for(const n of [1,2]){
  const input=a+Array(n).fill(start).join('\n')+'\n'+finish,changed=transformTitleSound(input,'SPECIES_EXAMPLE');
  assert.equal(changed.split('PBStartTitleCry();').length-1,n);
  assert.equal(changed.split('PlayCry_NormalNoDucking(SPECIES_EXAMPLE, 0, CRY_VOLUME, CRY_PRIORITY_NORMAL);').length-1,1);
  assert.match(changed,/bool8 fading = UpdatePaletteFade\(\);\n    bool8 waitingForCry = PBTitleCryWait\(\);\n    if \(!fading && !waitingForCry\)/);
  assert.deepEqual(stripTitleSound(changed),{code:input,species:'SPECIES_EXAMPLE'});
  assert.equal(stripTitleSound(changed.replace('sPBTitleCryTicks >= 240','sPBTitleCryTicks >= 241')),null);
  assert.throws(()=>transformTitleSound(changed,'SPECIES_EXAMPLE'),/anchors changed/);
 }
 assert.match(titleSoundLayerBlock('SPECIES_EXAMPLE'),/GetCryIdBySpecies\(SPECIES_EXAMPLE\) == CRY_NONE/);
 assert.match(titleSoundLayerBlock('SPECIES_EXAMPLE'),/sPBTitleCryPending/);
 assert.throws(()=>titleSoundLayerBlock('SPECIES_X;evil'),/Invalid/);
});
test('title cry selection is optional, invalid or unreviewed source fails closed',async()=>{
 const {validateNativeTitleSound,applyNativeTitleSound,inspectNativeTitleSound}=await import('../dist/source-native-title.js');
 const raw=files();assert.doesNotThrow(()=>validateNativeTitleSound({}));assert.doesNotThrow(()=>validateNativeTitleSound({nativeTitleSound:null}));
 assert.throws(()=>validateNativeTitleSound({nativeTitleSound:'Pikachu'}),/Invalid/);
 assert.equal(inspectNativeTitleSound(raw,'pokeemerald'),null);
 assert.equal(applyNativeTitleSound(raw,raw,'pokeemerald',{}),raw);
 assert.throws(()=>applyNativeTitleSound(raw,raw,'pokeemerald',{nativeTitleSound:'SPECIES_EXAMPLE'}),/reviewed Heart & Soul/);
});
test('title cry UI and source export reuse existing WAV after cry edits',()=>{
 const source=readFileSync(new URL('../dist/gba-source-project.js',import.meta.url),'utf8');
 assert.match(source,/validateNativeTitleSound\(s\)/);
 assert.match(source,/files=applySourceCryEdits\(original,files,s\);files=applyNativeTitleSound\(original,files,engine,s\)/);
 const ui=readFileSync(new URL('../dist/source-ui.js',import.meta.url),'utf8');
 assert.match(ui,/sourceNativeTitleSoundQueue/);assert.match(ui,/sourceNativeTitleSoundReset/);
});

test('8bpp title keeps 256-color background separate from four-bit portrait and bounds placement',()=>{
 const r=files();r.delete('Title.4bpp');r.set('Title.8bpp',new Uint8Array(128));r.set('Title.gbapal',new Uint8Array(512));r.set('Title.json',new TextEncoder().encode(JSON.stringify({version:2,portraitY:90})));
 r.get('Title.8bpp')[64]=199;r.get('Title.map')[0]=1;
 const p=nativeTitleFromFiles(r);assert.equal(p.version,2);assert.equal(p.portraitY,90);assert.equal(p.bgPal.length,1024);
 r.set('Title.json',new TextEncoder().encode(JSON.stringify({version:2,portraitY:97})));assert.throws(()=>nativeTitleFromFiles(r),/portrait Y/);
 r.set('Title.json',new TextEncoder().encode(JSON.stringify({version:2,portraitY:90})));r.get('Title.gbapal')[399]=128;assert.throws(()=>nativeTitleFromFiles(r),/BGR555/);
 r.get('Title.gbapal')[399]=0;r.set('Title.4bpp',new Uint8Array(32));assert.throws(()=>nativeTitleFromFiles(r),/one title BG/);
});

test('8bpp title pack can explicitly select reviewed native PCM title slot without changing v1 packs',()=>{
 const r=files();r.delete('Title.4bpp');r.set('Title.8bpp',new Uint8Array(64));r.set('Title.gbapal',new Uint8Array(512));r.set('Title.json',new TextEncoder().encode(JSON.stringify({version:2,portraitY:90,musicPCM:true})));
 const p=nativeTitleFromFiles(r);assert.equal(p.musicPCM,true);assert.doesNotThrow(()=>validateNativeTitle({nativeTitle:p}));
 r.set('Title.json',new TextEncoder().encode(JSON.stringify({version:2,portraitY:90,musicPCM:false})));assert.throws(()=>nativeTitleFromFiles(r),/explicitly true/);
});

test('8bpp title blink schedule is optional, bounded and preserves exact portrait bytes',()=>{
 const f=files();f.delete('Title.4bpp');f.set('Title.8bpp',new Uint8Array(64));f.set('Title.gbapal',new Uint8Array(512));const blink={cycle:1374,starts:[179,597,717,956,1195]};f.set('Title.json',new TextEncoder().encode(JSON.stringify({version:2,portraitY:82,blink})));const p=nativeTitleFromFiles(f);assert.deepEqual(p.blink,blink);assert.equal(p.frames.length,3);
 for(const bad of [{cycle:0,starts:[1]},{cycle:120,starts:[30,35]},{cycle:100,starts:[99]},{cycle:300,starts:[40,30]},{cycle:300,starts:[30.5]}])assert.throws(()=>validateNativeTitle({nativeTitle:{...p,blink:bad}}),/blink timing/);
});
test('native title cry layer reads older exports without forcibly changing them, new transform adds local BGM duck',async()=>{
 const {transformTitleSound,stripTitleSound}=await import('../dist/source-native-title.js');
 const a='static void UpdateLegendaryMarkingColor(u8);\n',start='    if (JOY_NEW(A_BUTTON) || JOY_NEW(START_BUTTON))\n    {\n        FadeOutBGM(4);\n        BeginNormalPaletteFade(PALETTES_ALL, 0, 0, 16, RGB_WHITEALPHA);\n        SetMainCallback2(CB2_GoToMainMenu);\n    }',finish='static void CB2_GoToMainMenu(void)\n{\n    if (!UpdatePaletteFade())\n        SetMainCallback2(CB2_InitMainMenu);\n}';const input=a+start+'\n'+finish;
 const old=transformTitleSound(input,'SPECIES_EXAMPLE',false),current=transformTitleSound(input,'SPECIES_EXAMPLE');assert(!old.includes('m4aMPlayVolumeControl'));assert.equal(current.split('m4aMPlayVolumeControl').length-1,2);assert.deepEqual(stripTitleSound(old),{code:input,species:'SPECIES_EXAMPLE'});assert.deepEqual(stripTitleSound(current),{code:input,species:'SPECIES_EXAMPLE'});
});

test('explicit title confirmation duck flag is separate from graphics timing and UI reports it',()=>{
 const f=files();f.delete('Title.4bpp');f.set('Title.8bpp',new Uint8Array(64));f.set('Title.gbapal',new Uint8Array(512));f.set('Title.json',new TextEncoder().encode(JSON.stringify({version:2,portraitY:80,confirmDuck:true})));const p=nativeTitleFromFiles(f);assert.equal(p.confirmDuck,true);assert.equal(p.blink,undefined);assert.throws(()=>validateNativeTitle({nativeTitle:{...p,confirmDuck:'true'}}),/boolean/);
 const ui=readFileSync(new URL('../dist/source-ui.js',import.meta.url),'utf8');assert.match(ui,/Blink times:/);assert.match(ui,/Music ducks during title confirmation cry/);assert.match(ui,/confirmDuck:true/);
});


test('explicit PCM slot and blink/duck controls compose without stopping music before duck',async()=>{
 const {renderNativeTitleBlock}=await import('../dist/source-native-title.js');
 const f=files();f.delete('Title.4bpp');f.set('Title.8bpp',new Uint8Array(64));f.set('Title.gbapal',new Uint8Array(512));
 const blink={cycle:1380,starts:[180,600]};f.set('Title.json',new TextEncoder().encode(JSON.stringify({version:2,portraitY:80,musicPCM:true,confirmDuck:true,blink})));
 const p=nativeTitleFromFiles(f);assert.deepEqual(p.blink,blink);assert.equal(p.musicPCM,true);assert.equal(p.confirmDuck,true);const duck=renderNativeTitleBlock(p),plain=renderNativeTitleBlock({...p,confirmDuck:false});
 for(const code of [duck,plain]){assert.match(code,/m4aSongNumStart\(MUS_HG_TITLE, FALSE\)/);assert.match(code,/PBTitleBlinkFrame\(sPBTitleTimer\)/);}
 assert.doesNotMatch(duck,/m4aSongNumStop\(MUS_HG_TITLE, FALSE\)/);assert.match(plain,/m4aSongNumStop\(MUS_HG_TITLE, FALSE\)/);
});

test('title song continuation requires explicit v2 carry flag',()=>{
 const f=files();f.delete('Title.4bpp');f.set('Title.8bpp',new Uint8Array(64));f.set('Title.gbapal',new Uint8Array(512));f.set('Title.json',new TextEncoder().encode(JSON.stringify({version:2,portraitY:82,carryTitleMusic:true})));const p=nativeTitleFromFiles(f);assert.equal(p.carryTitleMusic,true);assert.throws(()=>validateNativeTitle({nativeTitle:{...p,carryTitleMusic:'yes'}}),/explicitly true/);
});

test('earlier separate native title PCM start remains accepted and never silently combines with carry',()=>{
 const f=files();f.delete('Title.4bpp');f.set('Title.8bpp',new Uint8Array(64));f.set('Title.gbapal',new Uint8Array(512));f.set('Title.json',new TextEncoder().encode(JSON.stringify({version:2,portraitY:82,musicPCM:true})));const p=nativeTitleFromFiles(f);assert.equal(p.musicPCM,true);assert.throws(()=>validateNativeTitle({nativeTitle:{...p,carryTitleMusic:true}}),/cannot combine/);
});

test('seamless native title is explicit and requires reviewed title music carry',()=>{
 const f=files();f.delete('Title.4bpp');f.set('Title.8bpp',new Uint8Array(64));f.set('Title.gbapal',new Uint8Array(512));f.set('Title.json',new TextEncoder().encode(JSON.stringify({version:2,portraitY:82,carryTitleMusic:true,seamless:true})));const p=nativeTitleFromFiles(f);assert.equal(p.seamless,true);assert.throws(()=>validateNativeTitle({nativeTitle:{...p,carryTitleMusic:undefined}}),/Seamless title/);assert.throws(()=>validateNativeTitle({nativeTitle:{...p,seamless:false}}),/Seamless title/);assert.match(readFileSync(new URL('../dist/source-ui.js',import.meta.url),'utf8'),/s.nativeTitle\?s.nativeTitle.seamless:nativeTitle.titleSeamless/);
});

test('paired seamless title requires exact final BG, ordered open portrait and palette; stages only inactive video memory',async()=>{
 const {reviewNativeTitleHandoff,renderNativeTitleBlock}=await import('../dist/source-native-title.js');
 const f=files();f.delete('Title.4bpp');f.set('Title.8bpp',new Uint8Array(64));f.set('Title.gbapal',new Uint8Array(512));f.set('Title.json',new TextEncoder().encode(JSON.stringify({version:2,portraitY:90,carryTitleMusic:true,seamless:true})));
 const t=nativeTitleFromFiles(f),assets=[{id:'Bg',kind:'bg',width:240,height:160,bpp:8,tiles:t.bg,map:t.map,pal:t.bgPal}],ops=[['Bg',0,0,0]];
 for(let i=0;i<6;i++){const id='Obj'+i;assets.push({id,kind:'obj',width:i<2?64:32,height:i<2?64:16,tiles:t.frames[0][i],pal:t.objPal});ops.push([id,[56,120,56,88,120,152][i],i<2?90:154,0]);}
 const intro={version:2,titleCue:{frame:0,slot:'MUS_HG_TITLE'},frames:[{bars:false,matte:32767,outside:32767,ops:[]},{bars:false,matte:32767,outside:32767,ops}],assets};
 assert(reviewNativeTitleHandoff(intro,t));
 for(const mutate of [x=>x.frames[1].ops[1][1]++,x=>x.assets[0].tiles+='00',x=>x.assets[2].pal='00',x=>x.frames[1].ops.reverse(),x=>x.frames[1].ops[3][0]='Obj1',x=>x.frames[1].bars=true]){
  const bad=structuredClone(intro);mutate(bad);assert.throws(()=>reviewNativeTitleHandoff(bad,t),/matching final storyboard/);
 }
 const old=renderNativeTitleBlock(t),newCode=renderNativeTitleBlock({...t,handoffVBlank:true});
 assert(!old.includes('PBPrepareNativeTitleHandoff'));const handoff=newCode.split('void PBPrepareNativeTitleHandoff(void)')[1].split('static void PBInitNativeTitle')[0];
 assert.match(handoff,/BG_SCREEN_ADDR\(31\)/);assert.match(handoff,/sPBTitleFrame1/);assert.match(handoff,/sPBTitleFrame2/);assert(!handoff.includes('FORCED_BLANK'));assert(!handoff.includes('DmaFill'));assert(!handoff.includes('sPBTitleFrame0, (void *)OBJ_VRAM0'));
 assert.throws(()=>validateNativeTitle({nativeTitle:{...t,seamless:undefined,handoffVBlank:true}}),/VBlank handoff/);
});
