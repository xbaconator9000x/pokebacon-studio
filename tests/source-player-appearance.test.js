import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {prepareSourceExport,importSourceEntries} from '../dist/source-project.js';
import {newProject,validateProject,snapshot,restore} from '../dist/model.js';
import {inspectPlayerAppearance,applyPlayerAppearance,validatePlayerAppearance} from '../dist/source-player-appearance.js';
const bytes=s=>new TextEncoder().encode(s);
test('player appearance refuses an unknown ROM, partial sources and arbitrary values',()=>{
 const empty=new Map(),fake=new Map([['Makefile',bytes('BUILD_NAME := pikayellow\n')],['include/constants/pikayellow_campaign.h',bytes('')],['include/constants/event_objects.h',bytes('#define PLAYER_AVATAR_GFX_MALE_NORMAL OBJ_EVENT_GFX_GOLD_NORMAL_HNS')]]);
 assert.equal(inspectPlayerAppearance(empty,'pokeemerald'),null);
 assert.equal(inspectPlayerAppearance(fake,'pokeemerald'),null);
 assert.equal(applyPlayerAppearance(fake,fake,'pokeemerald',{}),fake);
 assert.throws(()=>applyPlayerAppearance(fake,fake,'pokeemerald',{playerAppearance:'kanto'}),/not supported/);
 for(const choice of [null,{},['kanto'],'Kanto','red','native\n#include "x"'])assert.throws(()=>validatePlayerAppearance({playerAppearance:choice}),/Invalid/);
});
const root=process.env.PB_YELLOW_SOURCE;
test('actual reviewed source: exact forward/reverse, export, cold project recovery, reimport, selective changes and fail-closed drift',{skip:!root},async()=>{
 const paths=['Makefile','include/constants/pikayellow_campaign.h','src/main.c','include/config/battle.h','include/global.h','data/layouts/layouts.json',
 ...[...fs.readFileSync(new URL('../dist/source-player-appearance.js',import.meta.url),'utf8').matchAll(/['"]((?:src|include|graphics)\/[^'"]+)['"]/g)].map(x=>x[1])];
 const files=new Map(paths.map(path=>[path,fs.readFileSync(root+'/'+path)]));
 assert.equal(inspectPlayerAppearance(files,'pokeemerald').current,'native');
 const result=applyPlayerAppearance(files,files,'pokeemerald',{playerAppearance:'kanto'});
 assert.equal(inspectPlayerAppearance(result,'pokeemerald').current,'kanto');
 const changed=[...files].filter(([path,v])=>!v.equals(Buffer.from(result.get(path)))).map(([path])=>path).sort();
 assert.deepEqual(changed,['include/constants/event_objects.h','include/constants/trainers.h','src/pokemon.c','src/region_map.c','src/trainer_card.c','src/trainer_pokemon_sprites.c']);
 const returned=applyPlayerAppearance(result,result,'pokeemerald',{playerAppearance:'native'});
 for(const [path,v] of files)assert.deepEqual(Buffer.from(returned.get(path)),v);
 const drift=new Map(files);drift.set('src/pokemon.c',bytes('edited unrelated code'));
 assert.throws(()=>applyPlayerAppearance(files,drift,'pokeemerald',{playerAppearance:'kanto'}),/not supported/);
 assert.equal(inspectPlayerAppearance(result,'pokefirered'),null);
 const imported=await importSourceEntries(files,'Reviewed campaign profile');
 const project=newProject();project.sourceEngine={...imported.settings,playerAppearance:'kanto'};
 validateProject(project);const snap=snapshot(project);delete project.sourceEngine;restore(project,snap);
 assert.equal(project.sourceEngine.playerAppearance,'kanto');
 const exported=prepareSourceExport(imported.files,project.sourceEngine,project);
 assert.equal(exported.report.playerAppearance,'kanto');
 assert.equal(inspectPlayerAppearance(exported.files,'pokeemerald').current,'kanto');
 assert.deepEqual(exported.report.changes.map(c=>c.path).sort(),changed);
 const reimported=await importSourceEntries(exported.files,'Reimported campaign profile');
 assert.equal(inspectPlayerAppearance(reimported.files,'pokeemerald').current,'kanto');

});
