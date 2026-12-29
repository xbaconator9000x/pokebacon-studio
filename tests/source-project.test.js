import test from'node:test';import assert from'node:assert/strict';import{inflateRawSync,inflateSync}from'node:zlib';import{makeZip}from'../dist/zip.js';import{readSourceZip,sourceBytes as b,sourceText as t}from'../dist/source-archive.js';import{detectSourceEngine,scanFeatures,applyFeatures,featureProblems,runtimeSettings}from'../dist/source-features.js';import{importSourceEntries,prepareSourceExport,validateSourceSettings}from'../dist/source-project.js';import{spritePNG,sourceSpriteBytes,musicAssembly,installSourceMusic,sourceMusicOutputDirectory}from'../dist/source-assets.js';import{composeSong}from'../dist/music-song.js';import{compileMusic}from'../dist/music-compose.js';import{makeSpriteGroup}from'../dist/sprite-workbench.js';import{newProject,validateProject,snapshot,restore}from'../dist/model.js';import{captureEdit,finishEdit,applyEdit}from'../dist/edit-history.js';import{planSave}from'../dist/project-store.js';
const config='#pragma once\r\n#define MEGA_EVOLUTION_FEATURE // Mega\r\n//#define DEBUG_MEGA // Debug\r\n#define ENABLE_FOLLOWER_POKEMON // Follower\r\n#define TERASTAL_FEATURE // Tera\r\n#define BW_SUMMARY_SCREEN\r\n//#define NATURE_COLORS_ON_SUMMARY_SCREEN\r\n#define SAVE_BLOCK_EXPANSION\r\n#define MAX_POKEVIAL_USES 3 // Uses\r\n#define FLAG_NUZLOCKE 0xA06\r\n#define VAR_GAME_DIFFICULTY 0x5157\r\n/*\r\n#define NOT_A_FEATURE\r\n*/\r\n#if CONDITIONAL\r\n#define CONDITIONAL_FEATURE\r\n#endif\r\n';
const cfru=()=>new Map([['README.md',b('Shiny-Miner CFRU-expansion')],['src/config.h',b(config)],['scripts/make.py',b('ROM_NAME="BPRE0.gba"')],['hooks',b('original')],['BPRE.ld',b('original')],['songs',b('250 sand_footstep\n')],['include/constants/songs.h',b('#define BGM_WILD 0x12A\n#define BGM_TOO_HIGH 900\n')]]);
const decomp=()=>new Map([['Makefile',b('ROM_NAME = pokefirered')],['src/main.c',b('void main(void) {}')],['include/global.h',b('')],['data/layouts/layouts.json',b('{"layouts":[]}')],['include/config.h',b('#ifndef GUARD_CONFIG_H\n#define GUARD_CONFIG_H\n//#define FEATURE_ONE // Test\n#endif\n')],['sound/song_table.inc',b('\tsong mus_route1, MUSIC_PLAYER_BGM, 0\n')]]);
test('source ZIP import validates paths, CRC and binaries without mutating inputs',async()=>{const files=cfru(),zip=makeZip([...files].map(([p,v])=>['CFRU/'+p,v]).concat([['CFRU/BPRE0.gba',b('omit')]])),decoded=await readSourceZip(new Uint8Array(await zip.arrayBuffer()),{inflate:inflateRawSync});assert.equal(detectSourceEngine(decoded),'shiny');assert.equal(decoded.has('BPRE0.gba'),false);assert.equal(t(decoded.get('src/config.h')),config);for(const path of['../bad','/bad','a/../b','C:/bad','a\\bad'])await assert.rejects(readSourceZip(new Uint8Array(await makeZip([[path,b('x')]]).arrayBuffer())),/Unsafe/);const bad=new Uint8Array(await makeZip([['safe.txt',b('original')]]).arrayBuffer());bad[38]^=1;await assert.rejects(readSourceZip(bad),/Corrupt/);});
test('feature switches edit real directives, preserve CRLF and lock structural/conditional macros',()=>{const files=cfru(),rows=scanFeatures(files),get=n=>rows.find(r=>r.name===n);assert.equal(get('NOT_A_FEATURE'),undefined);assert.equal(get('FLAG_NUZLOCKE'),undefined);assert.ok(get('CONDITIONAL_FEATURE').locked);assert.ok(get('SAVE_BLOCK_EXPANSION').locked);assert.equal(runtimeSettings(files,'shiny')[0].address,0xA06);const edits={[get('ENABLE_FOLLOWER_POKEMON').id]:false,[get('MAX_POKEVIAL_USES').id]:7},out=applyFeatures(files,rows,edits);assert.equal(t(out.get('src/config.h')),config.replace('#define ENABLE_FOLLOWER_POKEMON','//#define ENABLE_FOLLOWER_POKEMON').replace('MAX_POKEVIAL_USES 3','MAX_POKEVIAL_USES 7'));assert.equal(t(files.get('src/config.h')),config);assert.throws(()=>applyFeatures(files,rows,{[get('SAVE_BLOCK_EXPANSION').id]:false}),/Requires/);assert.throws(()=>applyFeatures(files,rows,{'src/config.h::MISSING':false}),/missing/);assert.ok(featureProblems(rows,{[get('NATURE_COLORS_ON_SUMMARY_SCREEN').id]:true}).some(s=>s.includes('conflicts')));assert.ok(featureProblems(rows,{[get('MEGA_EVOLUTION_FEATURE').id]:false,[get('DEBUG_MEGA').id]:true}).some(s=>s.includes('requires')));});
test('source settings survive project validation, split saves, undo and redo',async()=>{const imported=await importSourceEntries(cfru(),'Source'),p=newProject();validateSourceSettings(imported.settings);const before=captureEdit(p);p.sourceEngine=imported.settings;const edit=finishEdit(p,before);applyEdit(p,edit);assert.equal(p.sourceEngine,undefined);applyEdit(p,edit,true);assert.deepEqual(p.sourceEngine,imported.settings);validateProject(p);assert.ok(planSave(p).parts.some(r=>r.id.includes('section:sourceEngine')));const saved=snapshot(p);delete p.sourceEngine;restore(p,saved);assert.equal(p.sourceEngine.engine,'shiny');assert.throws(()=>validateSourceSettings({...p.sourceEngine,archiveId:'bad'}),/Invalid/);});
test('FireRed and Emerald decomp detection respects include guards',()=>{const files=decomp();assert.equal(detectSourceEngine(files),'pokefirered');const rows=scanFeatures(files);assert.equal(rows.length,1);assert.equal(rows[0].locked,false);assert.match(t(applyFeatures(files,rows,{[rows[0].id]:true}).get('include/config.h')),/^#define FEATURE_ONE/m);files.set('Makefile',b('ROM_NAME = pokeemerald'));assert.equal(detectSourceEngine(files),'pokeemerald');assert.throws(()=>detectSourceEngine(new Map([['README.md',b('CFRU')]])),/Not a recognised/);});
test('source sprites export indexed PNGs and enforce dimensions and frame counts',()=>{const g=makeSpriteGroup('Edited');g.views.front.frames[0][0]=15;const png=spritePNG(g.views.front.frames[0],64,64,g.normal),v=new DataView(png.buffer);assert.equal(v.getUint32(16),64);assert.equal(png[25],3);let at=8,idat;while(at<png.length){const n=v.getUint32(at),tag=t(png.subarray(at+4,at+8));if(tag==='PLTE')assert.equal(n,48);if(tag==='IDAT')idat=png.subarray(at+8,at+8+n);at+=n+12;}assert.equal(inflateSync(idat)[1],15);assert.deepEqual(sourceSpriteBytes(g,'front','graphics/test/front.png',png),png);assert.throws(()=>sourceSpriteBytes(g,'icon','graphics/test/front.png',png),/Source expects/);const raw=sourceSpriteBytes(g,'front','graphics/test.4bpp',new Uint8Array(2048));assert.equal(raw.length,2048);assert.equal(raw[0]&15,15);});
test('source music retains all MP2K relocations and table metadata with verified CFRU slot bounds',()=>{const asset=compileMusic(composeSong({introBars:2,verseBars:4,bridgeBars:4,seed:120})),asm=musicAssembly(asset,'mus_test');assert.equal((asm.match(/\.4byte /g)||[]).length,asset.pointers.length);assert.match(asm,/\.global mus_test/);const files=decomp();files.set('Makefile',b('SONG_SUBDIR = sound/songs\nSONG_SRCS := $(wildcard $(SONG_SUBDIR)/*.s)\nSONG_OBJS := $(patsubst $(SONG_SUBDIR)/%.s,$(SONG_BUILDDIR)/%.o,$(SONG_SRCS))\nOBJS := $(SONG_OBJS)\n$(SONG_BUILDDIR)/%.o: $(SONG_SUBDIR)/%.s\n\t$(AS) $(ASFLAGS) -o $@ $<\n'));const out=installSourceMusic(files,'pokefirered',{asset},'sound/song_table.inc:0');assert.equal(out.path,'sound/songs/mus_studio_0.s');assert.match(t(out.files.get('sound/song_table.inc')),/song mus_studio_0, MUSIC_PLAYER_BGM, 0/);assert.equal(t(files.get('sound/song_table.inc')),'\tsong mus_route1, MUSIC_PLAYER_BGM, 0\n');assert.throws(()=>installSourceMusic(cfru(),'shiny',{asset},'298'),/Reopen/);assert.match(t(installSourceMusic(cfru(),'shiny',{asset},'298',0,{songLimit:347}).files.get('songs')),/298 mus_studio_0/);assert.throws(()=>installSourceMusic(cfru(),'shiny',{asset},'900',0,{songLimit:347}),/Reopen/);});
test('source export changes only requested files and keeps binary maps separate',async()=>{const{files,settings}=await importSourceEntries(cfru(),'Source'),p=newProject(),row=scanFeatures(files).find(r=>r.name==='ENABLE_FOLLOWER_POKEMON');settings.features[row.id]=false;const out=prepareSourceExport(files,settings,p);assert.equal(out.report.changes.length,1);assert.equal(out.report.changes[0].path,'src/config.h');assert.deepEqual(out.files.get('hooks'),files.get('hooks'));assert.equal(out.report.originalMapFilesPreserved,true);assert.equal(out.report.editorProjectIncluded,true);assert.deepEqual(JSON.parse(t(out.files.get('studio/editor-project.pokebacon.json'))),p);assert.ok(out.files.has('studio/source-report.json'));});

const nationalFixture=(eol='\n')=>{
 const files=decomp(),put=(p,s)=>files.set(p,b(s.replaceAll('\n',eol)));
 put('src/new_game.c',[
  '#include "event_data.h"','void NewGameInitData(void)','{','    ClearPokedexFlags();','    InitEventData();',
  '    EnableNationalPokedex_RSE();','    RunScriptImmediately(EventScript_ResetAllMapFlags);',
  '    StringCopy(gSaveBlock1Ptr->rivalName, rivalName);','    ResetTrainerTowerResults();','}','',
 ].join('\n'));
 put('src/event_data.c',[
  'void EnableNationalPokedex(void)','{','    u16 *nationalDexVar = GetVarPointer(VAR_NATIONAL_DEX);',
  '    gSaveBlock2Ptr->pokedex.nationalMagic = 0xB9;','    *nationalDexVar = 0x6258;',
  '    FlagSet(FLAG_SYS_NATIONAL_DEX);','}','',
 ].join('\n'));
 put('include/event_data.h','void EnableNationalPokedex(void);\n');
 return files;
};
const nationalId='src/new_game.c::POKEBACON_START_NATIONAL_DEX';
test('National Mode uses the verified FireRed new-game helper, remains opt-in, and round trips',async()=>{
 for(const eol of ['\n','\r\n']){
  const imported=await importSourceEntries(nationalFixture(eol),'FireRed source'),{files,settings}=imported,p=newProject();
  const row=imported.inventory.features.find(x=>x.id===nationalId);
  assert.equal(row?.value,false);assert.equal(row.category,'Starting options');
  const original=t(files.get('src/new_game.c'));
  assert.equal(t(prepareSourceExport(files,settings,p).files.get('src/new_game.c')),original);
  settings.features[nationalId]=true;
  const out=prepareSourceExport(files,JSON.parse(JSON.stringify(settings)),p);
  const result=t(out.files.get('src/new_game.c'));
  assert.equal(result,original.replace('    ResetTrainerTowerResults();'+eol,'    ResetTrainerTowerResults();'+eol+'    EnableNationalPokedex(); // PokeBacon: new games start in National Mode'+eol));
  assert.equal(t(files.get('src/new_game.c')),original);
  assert.deepEqual(out.report.changes.map(x=>x.path),['src/new_game.c']);
  const exported=scanFeatures(out.files);
  assert.equal(exported.find(x=>x.id===nationalId)?.value,true);
  assert.equal(t(applyFeatures(out.files,exported,{[nationalId]:false}).get('src/new_game.c')),original);
 }
});
test('National Mode rejects unproven start flows and does not apply to Emerald or a manual call',()=>{
 for(const [path,swap] of [
  ['Makefile',x=>x.replace('pokefirered','pokeemerald')],
  ['src/new_game.c',x=>x.replace('InitEventData();','OtherEventData();')],
  ['src/new_game.c',x=>x.replace('    InitEventData();','    InitEventData();\n    EnableNationalPokedex();')],
  ['src/event_data.c',x=>x.replace('0x6258','0x0000')],
  ['include/event_data.h',x=>x.replace('void EnableNationalPokedex','void OtherHelper')],
 ]){
  const files=nationalFixture();files.set(path,b(swap(t(files.get(path)))));
  const rows=scanFeatures(files);
  assert.equal(rows.some(x=>x.id===nationalId),false);
  assert.throws(()=>applyFeatures(files,rows,{[nationalId]:true}),/Saved feature missing/);
 }
});

const splitPath='include/config/battle.h',splitId=splitPath+'::B_PHYSICAL_SPECIAL_SPLIT';
const splitHeader='#ifndef GUARD_CONFIG_BATTLE_H\r\n#define GUARD_CONFIG_BATTLE_H\r\n#define B_CRIT_CHANCE GEN_LATEST\r\n#define B_PHYSICAL_SPECIAL_SPLIT    GEN_LATEST // Keep this comment\r\n#endif\r\n';
function splitFixture(header=splitHeader){
 const files=decomp();
 files.set('Makefile',b('GAME_VERSION ?= EMERALD\r\nBUILD_NAME   ?= emerald\r\nifeq (firered, $(BUILD))\r\n  BUILD_NAME := firered\r\nendif\r\n'));
 files.set(splitPath,b(header));
 return files;
}

test('Emerald split toggles its native generation token through an exported project',async()=>{
 const {files,settings,inventory}=await importSourceEntries(splitFixture(),'Emerald Expansion');
 assert.equal(inventory.features.find(r=>r.id===splitId)?.value,true);
 assert.equal(prepareSourceExport(files,settings,{}).report.changes.length,0);
 settings.features[splitId]=false;
 const off=prepareSourceExport(files,JSON.parse(JSON.stringify(settings)),{});
 assert.deepEqual(off.report.changes.map(c=>c.path),[splitPath]);
 assert.equal(t(off.files.get(splitPath)),splitHeader.replace('GEN_LATEST // Keep','GEN_3 // Keep'));
 assert.equal(t(files.get(splitPath)),splitHeader);
 const reopened=await importSourceEntries(off.files,'Classic Emerald Expansion');
 assert.equal(reopened.inventory.features.find(r=>r.id===splitId)?.value,false);
 reopened.settings.features[splitId]=true;
 assert.equal(t(prepareSourceExport(reopened.files,reopened.settings,{}).files.get(splitPath)),splitHeader);
});

test('Emerald split rejects other engines, stale values and unsafe directives',()=>{
 const fireRed=splitFixture();fireRed.set('Makefile',b('ROM_NAME = pokefirered'));
 assert.throws(()=>applyFeatures(fireRed,scanFeatures(fireRed),{[splitId]:false}),/Saved feature missing/);
 const noSplit=splitFixture();noSplit.delete(splitPath);noSplit.set('Makefile',b('ROM_NAME = pokeemerald'));
 assert.throws(()=>applyFeatures(noSplit,scanFeatures(noSplit),{[splitId]:false}),/Saved feature missing/);
 for(const unsafe of [
  x=>x.replace('GEN_LATEST // Keep','MY_SPLIT // Keep'),
  x=>x.replace('#define B_PHYSICAL', '//#define B_PHYSICAL'),
  x=>x.replace('#define B_PHYSICAL', '#if CUSTOM\r\n#define B_PHYSICAL').replace('#endif', '#endif\r\n#endif'),
  x=>x.replace('#endif', '#define B_PHYSICAL_SPECIAL_SPLIT GEN_3\r\n#endif'),
  x=>x.replace('#endif', '#undef B_PHYSICAL_SPECIAL_SPLIT\r\n#endif'),
 ]){
  const files=splitFixture(unsafe(splitHeader)),rows=scanFeatures(files);
  assert.ok(rows.some(r=>r.id===splitId&&r.locked));
  assert.throws(()=>applyFeatures(files,rows,{[splitId]:true}),/Physical\/Special split:/);
 }
 const files=splitFixture(),rows=scanFeatures(files);
 assert.throws(()=>applyFeatures(files,rows,{[splitId]:3}),/Invalid setting/);
 files.set(splitPath,b(splitHeader.replace('GEN_LATEST // Keep','CUSTOM // Keep')));
 assert.throws(()=>applyFeatures(files,rows,{[splitId]:false}),/directive changed/);
});

const familyPath='include/config/species_enabled.h',familyId=familyPath+'::P_FAMILY_LILLIPUP';
function dexFamilyFixture(generation='TRUE',family='P_GEN_5_POKEMON'){
 const files=splitFixture();
 files.set(familyPath,b([
  '#ifndef GUARD_CONFIG_SPECIES_ENABLED_H','#define GUARD_CONFIG_SPECIES_ENABLED_H',
  '#define P_GEN_5_POKEMON '+generation,'#define P_FAMILY_LILLIPUP   '+family+' // Preserve',
  '#define P_FAMILY_AUDINO P_GEN_5_POKEMON','#endif','',
 ].join('\r\n')));
 files.set('src/data/pokemon/species_info/gen_5_families.h',
  b('#if P_FAMILY_LILLIPUP\nNATIONAL_DEX_LILLIPUP, NATIONAL_DEX_HERDIER, NATIONAL_DEX_STOUTLAND\n#endif\n'));
 return files;
}
test('Emerald Family toggle preserves unrelated families and does not rewrite an inherited default',async()=>{
 for(const generation of ['TRUE','FALSE']){
  const i=await importSourceEntries(dexFamilyFixture(generation),'Emerald Expansion');
  const row=i.inventory.features.find(r=>r.id===familyId);
  assert.equal(row.category,'Pokédex families');
  assert.equal(row.value,generation==='TRUE');
  const changed=value=>prepareSourceExport(i.files,{...i.settings,features:{[familyId]:value}},{});
  assert.equal(changed(row.value).report.changes.length,0);
  const result=changed(!row.value),token=generation==='TRUE'?'FALSE':'TRUE';
  assert.deepEqual(result.report.changes.map(r=>r.path),[familyPath]);
  assert.equal(t(result.files.get(familyPath)),t(i.files.get(familyPath)).replace('P_GEN_5_POKEMON // Preserve',token+' // Preserve'));
  assert.equal(scanFeatures(result.files).find(r=>r.id===familyId).value,!row.value);
 }
});
test('Emerald Family toggle locks unresolved, custom, conditional and missing family definitions',()=>{
 for(const f of [
  ()=>dexFamilyFixture('CUSTOM'),()=>dexFamilyFixture('TRUE','CUSTOM'),
  ()=>{const m=dexFamilyFixture();m.delete('src/data/pokemon/species_info/gen_5_families.h');return m;},
  ()=>{const m=dexFamilyFixture();m.set(familyPath,b(t(m.get(familyPath)).replace('#define P_FAMILY_LILLIPUP','#else\r\n#define P_FAMILY_LILLIPUP')));return m;},
  ()=>{const m=dexFamilyFixture();m.set(familyPath,b(t(m.get(familyPath)).replace('#endif','#define P_FAMILY_LILLIPUP FALSE\r\n#endif')));return m;},
 ]){
  const m=f(),rows=scanFeatures(m);assert.ok(rows.some(r=>r.id===familyId&&r.locked));
  assert.throws(()=>applyFeatures(m,rows,{[familyId]:true}),/Lillipup/);
 }
});

test('source music selects reviewed native assembler wildcard and rejects unknown builds',()=>{const files=decomp(),asset=compileMusic({ppq:24,length:12,tempos:[{tick:0,bpm:120}],tracks:[{name:'Practice',program:0,notes:[{tick:0,duration:4,key:60,velocity:90}]}]},{loop:false});assert.throws(()=>installSourceMusic(files,'pokeemerald',{asset},'sound/song_table.inc:0'),/no reviewed song assembly build path/);const mk='ASM_SUBDIR = asm\nASM_SRCS := $(wildcard $(ASM_SUBDIR)/*.s)\nASM_OBJS := $(patsubst $(ASM_SUBDIR)/%.s,$(ASM_BUILDDIR)/%.o,$(ASM_SRCS))\nOBJS := $(C_OBJS) $(ASM_OBJS)\n$(ASM_BUILDDIR)/%.o: $(ASM_SUBDIR)/%.s\n\t$(AS) $(ASFLAGS) -o $@ $<\n';files.set('Makefile',b(mk));assert.equal(sourceMusicOutputDirectory(files,'pokeemerald'),'asm/');const out=installSourceMusic(files,'pokeemerald',{asset},'sound/song_table.inc:0');assert.equal(out.path,'asm/mus_studio_0.s');assert.equal(out.files.has('sound/songs/mus_studio_0.s'),false);assert.match(t(out.files.get('asm/mus_studio_0.s')),/\.global mus_studio_0/);assert.equal(t(files.get('sound/song_table.inc')),'\tsong mus_route1, MUSIC_PLAYER_BGM, 0\n');files.set('sound/songs/mus_studio_0.mid',b('existing'));assert.equal(installSourceMusic(files,'pokeemerald',{asset},'sound/song_table.inc:0').path,'asm/mus_studio_1.s');files.set('Makefile',b(mk.replace('$(C_OBJS) $(ASM_OBJS)','$(C_OBJS)')));assert.throws(()=>sourceMusicOutputDirectory(files,'pokeemerald'),/no reviewed/);files.set('Makefile',b(mk+'ASM_SUBDIR = other\n'));assert.throws(()=>sourceMusicOutputDirectory(files,'pokeemerald'),/no reviewed/);});
