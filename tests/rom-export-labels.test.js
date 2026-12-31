import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {studioRomExportLabels} from '../dist/rom-archive.js';
import {makeBPS,applyBPS} from '../dist/bps.js';

test('ROM filename and BPS metadata are generated from the running build identity',()=>{
 const version=JSON.parse(fs.readFileSync(new URL('../package.json',import.meta.url),'utf8')).version;
 const labels=studioRomExportLabels('My_Hack','My Hack',version);
 assert.equal(labels.filename,`My_Hack_Studio_v${version}.gba`);
 assert.equal(labels.bpsMetadata,`PokéBacon Studio ${version} · My Hack`);
 assert.equal(studioRomExportLabels('My_Hack','My Hack','5.0.0').filename,'My_Hack_Studio_v5.0.0.gba');
 assert.throws(()=>studioRomExportLabels('My_Hack','My Hack','../wrong'),/Invalid Studio build version/);
 const source=Uint8Array.of(1,2,3),target=Uint8Array.of(1,7,3),patch=makeBPS(source,target,labels.bpsMetadata);
 assert.deepEqual(applyBPS(source,patch).bytes,target);
 assert.ok(new TextDecoder().decode(patch).includes(labels.bpsMetadata));
});
test('full ROM export obtains both labels from the same diagnostic build version',()=>{
 const app=fs.readFileSync(new URL('../dist/app.js',import.meta.url),'utf8');
 assert.match(app,/labels=studioRomExportLabels\([^;]+window\.mapStudioHealth\(\)\.version\),filename=labels\.filename/);
 assert.match(app,/makeBPS\(romSession\.reader\.bytes,result\.bytes,labels\.bpsMetadata\)/);
 assert.doesNotMatch(app,/_Studio_v4\.70\.7\.gba|PokéBacon Studio 4\.70\.7 ·/);
});
